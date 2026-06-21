import { NextRequest } from "next/server";
import crypto from "crypto";
import { createLeadFromWebhook, createWebhookLog, logWebhookError } from "@/lib/integrations/webhook-utils";
import { LeadSource } from "@/lib/constants";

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
  let webhookLogId;
  try {
    const payload = await req.text();
    const signature = req.headers.get("x-google-signature") || "";
    const secret = process.env.GOOGLE_ADS_WEBHOOK_SECRET || "";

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
    
    const webhookLog = await createWebhookLog(
      "google-ads",
      data,
      headersObj,
      ipAddress,
      data.eventType || "lead_submission"
    );
    webhookLogId = webhookLog._id;

    if (secret && signature) {
      const isValid = verifyGoogleAdsWebhook(payload, signature, secret);
      if (!isValid) {
        await logWebhookError(webhookLogId, "Invalid webhook signature");
        return Response.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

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

    const result = await createLeadFromWebhook("google-ads", leadData, webhookLogId);

    return Response.json({
      success: true,
      leadId: result.lead?._id,
      isDuplicate: result.isDuplicate,
      logId: webhookLogId,
    });
  } catch (error: any) {
    console.error("Google Ads webhook error:", error);
    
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
  const challenge = searchParams.get("hub.challenge");
  
  if (challenge) {
    return new Response(challenge, { status: 200 });
  }

  return Response.json({ status: "Google Ads webhook endpoint active" });
}