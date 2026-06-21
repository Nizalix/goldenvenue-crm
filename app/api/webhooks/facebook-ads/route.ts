import { NextRequest } from "next/server";
import crypto from "crypto";
import { createLeadFromWebhook, createWebhookLog, logWebhookError, updateWebhookLogStatus } from "@/lib/integrations/webhook-utils";
import { LeadSource } from "@/lib/constants";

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
  let webhookLogId;
  try {
    const payload = await req.text();
    const signature = req.headers.get("x-hub-signature-256") || "";
    const appSecret = process.env.FACEBOOK_APP_SECRET || "";

    // Parse data for logging
    const data = JSON.parse(payload);
    
    // Log the incoming webhook first
    const headersObj: Record<string, any> = {};
    req.headers.forEach((value, key) => {
      headersObj[key] = value;
    });
    
    const ipAddress = 
      req.headers.get("x-forwarded-for") || 
      req.headers.get("x-real-ip") ||
      "unknown";
    
    const entry = data.entry?.[0];
    const changes = entry?.changes?.[0];
    
    const webhookLog = await createWebhookLog(
      "facebook-ads",
      data,
      headersObj,
      ipAddress,
      changes?.field || "unknown"
    );
    webhookLogId = webhookLog._id;

    if (appSecret && signature) {
      const isValid = verifyFacebookWebhook(payload, signature, appSecret);
      if (!isValid) {
        await logWebhookError(webhookLogId, "Invalid webhook signature");
        return Response.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

    if (!changes || changes.field !== "leadgen") {
      await updateWebhookLogStatus(webhookLogId, true, "No lead data to process");
      return Response.json({ status: "No lead data", logId: webhookLogId });
    }

    const leadValue = changes.value;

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

    const result = await createLeadFromWebhook("facebook-ads", leadData, webhookLogId);

    return Response.json({
      success: true,
      leadId: result.lead?._id,
      isDuplicate: result.isDuplicate,
      logId: webhookLogId,
    });
  } catch (error: any) {
    console.error("Facebook Ads webhook error:", error);
    
    // Log the error if we have a webhook log ID
    if (webhookLogId) {
      await logWebhookError(webhookLogId, error.message || "Unknown error occurred");
    }
    
    return Response.json(
      { error: error.message || "Failed to process lead" },
      { status: 500 }
    );
  }
}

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