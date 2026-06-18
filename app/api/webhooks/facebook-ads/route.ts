import { NextRequest } from "next/server";
import crypto from "crypto";
import { createLeadFromWebhook } from "@/lib/integrations/webhook-utils";
import { LeadSource } from "@/lib/constants";

// Facebook webhook verification
function verifyFacebookWebhook(
  payload: string,
  signature: string,
  appSecret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", appSecret)
    .update(payload)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(signature.replace("sha256=", "")),
    Buffer.from(expected)
  );
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.text();
    const signature = req.headers.get("x-hub-signature-256") || "";

    const appSecret = process.env.FACEBOOK_APP_SECRET || "";

    // Skip verification in dev if no secret
    if (appSecret && signature) {
      const isValid = verifyFacebookWebhook(payload, signature, appSecret);
      if (!isValid) {
        return Response.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

    const data = JSON.parse(payload);

    // Facebook sends lead data in changes array
    // https://developers.facebook.com/docs/marketing-api/guides/lead-ads/webhooks/
    const entry = data.entry?.[0];
    const changes = entry?.changes?.[0];

    if (!changes || changes.field !== "leadgen") {
      return Response.json({ status: "No lead data" });
    }

    const leadValue = changes.value;

    // Facebook lead data structure
    const leadData = {
      name: leadValue.field_data?.find((f: any) => f.name === "full_name")?.values?.[0]
        || leadValue.field_data?.find((f: any) => f.name === "first_name")?.values?.[0]
        || "Unknown",
      email: leadValue.field_data?.find((f: any) => f.name === "email")?.values?.[0],
      phone: leadValue.field_data?.find((f: any) => f.name === "phone_number")?.values?.[0],
      address: leadValue.field_data?.find((f: any) => f.name === "city")?.values?.[0]
        || leadValue.field_data?.find((f: any) => f.name === "street_address")?.values?.[0]
        || "Not provided",
      source: LeadSource.FACEBOOK,
      externalId: leadValue.leadgen_id || leadValue.ad_id,
      rawData: leadValue,
    };

    const result = await createLeadFromWebhook("facebook-ads", leadData);

    return Response.json({
      success: true,
      leadId: result.lead?._id,
      isDuplicate: result.isDuplicate,
    });
  } catch (error: any) {
    console.error("Facebook Ads webhook error:", error);
    return Response.json(
      { error: error.message || "Failed to process lead" },
      { status: 500 }
    );
  }
}

// Facebook webhook verification challenge
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const verifyToken = process.env.FACEBOOK_VERIFY_TOKEN || "";

  if (mode === "subscribe" && token === verifyToken) {
    console.log("Facebook webhook verified");
    return new Response(challenge, { status: 200 });
  }

  return Response.json({ status: "Facebook webhook endpoint active" });
}