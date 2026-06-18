import { NextRequest } from "next/server";
import crypto from "crypto";
import { createLeadFromWebhook } from "@/lib/integrations/webhook-utils";
import { LeadSource } from "@/lib/constants";

// Google Ads webhook verification
function verifyGoogleAdsWebhook(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.text();
    const signature = req.headers.get("x-google-signature") || "";

    // Get secret from env (or you can store per-integration in DB)
    const secret = process.env.GOOGLE_ADS_WEBHOOK_SECRET || "";

    // Skip verification if no secret configured (dev mode)
    if (secret && signature) {
      const isValid = verifyGoogleAdsWebhook(payload, signature, secret);
      if (!isValid) {
        return Response.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

    const data = JSON.parse(payload);

    // Google Ads lead form data structure
    // https://developers.google.com/google-ads/api/docs/webhooks/lead-form-extensions
    const leadData = {
      name: data.userColumnData?.find((f: any) => f.columnName === "FULL_NAME")?.stringValue
        || data.userColumnData?.find((f: any) => f.columnName === "FIRST_NAME")?.stringValue
        || "Unknown",
      email: data.userColumnData?.find((f: any) => f.columnName === "EMAIL")?.stringValue,
      phone: data.userColumnData?.find((f: any) => f.columnName === "PHONE_NUMBER")?.stringValue,
      address: data.userColumnData?.find((f: any) => f.columnName === "STREET_ADDRESS")?.stringValue
        || data.userColumnData?.find((f: any) => f.columnName === "CITY")?.stringValue
        || "Not provided",
      source: LeadSource.GOOGLE_ADS,
      externalId: data.gclId || data.leadId,
      rawData: data,
    };

    const result = await createLeadFromWebhook("google-ads", leadData);

    return Response.json({
      success: true,
      leadId: result.lead?._id,
      isDuplicate: result.isDuplicate,
    });
  } catch (error: any) {
    console.error("Google Ads webhook error:", error);
    return Response.json(
      { error: error.message || "Failed to process lead" },
      { status: 500 }
    );
  }
}

// Google Ads sends a verification challenge during webhook setup
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const challenge = searchParams.get("hub.challenge");
  
  if (challenge) {
    return new Response(challenge, { status: 200 });
  }

  return Response.json({ status: "Google Ads webhook endpoint active" });
}