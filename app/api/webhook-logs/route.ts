import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/db";
import WebhookLog from "@/models/WebhookLog";
import { requireAuth, requireRole } from "@/lib/auth";
import { IUser } from "@/models/User";
import { UserRole } from "@/lib/constants";
import { createLeadFromWebhook } from "@/lib/integrations/webhook-utils";

async function handleGet(req: NextRequest, user: IUser) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const source = searchParams.get("source");
    const processed = searchParams.get("processed");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    // Build query
    const query: any = {};
    
    if (source) {
      query.source = source;
    }
    
    if (processed !== null && processed !== undefined) {
      query.processed = processed === "true";
    }
    
    // Add date range filter
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        // Set endDate to end of day
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const skip = (page - 1) * limit;
    
    const logs = await WebhookLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("leadCreated", "name email phone status");
    
    const total = await WebhookLog.countDocuments(query);
    const unprocessedCount = await WebhookLog.countDocuments({ processed: false });

    return NextResponse.json({
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      unprocessedCount,
    });
  } catch (error: any) {
    console.error("Error fetching webhook logs:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch webhook logs" },
      { status: 500 }
    );
  }
}

async function handlePost(req: NextRequest, user: IUser) {
  try {
    await connectDB();

    const { logId } = await req.json();
    
    if (!logId) {
      return NextResponse.json({ error: "Log ID is required" }, { status: 400 });
    }

    const log = await WebhookLog.findById(logId);
    if (!log) {
      return NextResponse.json({ error: "Webhook log not found" }, { status: 404 });
    }

    // Reprocess the webhook based on source
    if (log.source === "google-ads" || log.source === "facebook-ads" || log.source === "instagram-ads") {
      // Extract lead data from raw payload based on source
      let leadData;
      
      if (log.source === "google-ads") {
        const data = log.rawPayload;
        leadData = {
          name: data.userColumnData?.find((f: any) => f.columnName === "FULL_NAME")?.stringValue
            || data.userColumnData?.find((f: any) => f.columnName === "FIRST_NAME")?.stringValue
            || "Unknown",
          email: data.userColumnData?.find((f: any) => f.columnName === "EMAIL")?.stringValue,
          phone: data.userColumnData?.find((f: any) => f.columnName === "PHONE_NUMBER")?.stringValue,
          address: data.userColumnData?.find((f: any) => f.columnName === "STREET_ADDRESS")?.stringValue
            || data.userColumnData?.find((f: any) => f.columnName === "CITY")?.stringValue
            || "Not provided",
          source: "google-ads" as any,
          externalId: data.gclId || data.leadId,
          rawData: data,
        };
      } else if (log.source === "facebook-ads" || log.source === "instagram-ads") {
        const data = log.rawPayload;
        const entry = data.entry?.[0];
        const changes = entry?.changes?.[0];
        const leadValue = changes?.value;
        
        const sourceType = log.source === "facebook-ads" ? "facebook-ads" : "instagram-ads";
        const leadSource = log.source === "facebook-ads" ? "facebook" : "instagram";
        
        leadData = {
          name: leadValue?.field_data?.find((f: any) => f.name === "full_name")?.values?.[0]
            || leadValue?.field_data?.find((f: any) => f.name === "first_name")?.values?.[0]
            || "Unknown",
          email: leadValue?.field_data?.find((f: any) => f.name === "email")?.values?.[0],
          phone: leadValue?.field_data?.find((f: any) => f.name === "phone_number")?.values?.[0],
          address: leadValue?.field_data?.find((f: any) => f.name === "city")?.values?.[0]
            || leadValue?.field_data?.find((f: any) => f.name === "street_address")?.values?.[0]
            || "Not provided",
          source: leadSource as any,
          externalId: leadValue?.leadgen_id || leadValue?.ad_id,
          rawData: leadValue,
        };
      }

      if (leadData) {
        const result = await createLeadFromWebhook(log.source as any, leadData, log._id);
        return NextResponse.json({
          success: true,
          message: "Webhook reprocessed successfully",
          result,
        });
      } else {
        return NextResponse.json({ error: "Could not extract lead data from log" }, { status: 400 });
      }
    }

    return NextResponse.json({ error: "Unsupported webhook source for reprocessing" }, { status: 400 });
  } catch (error: any) {
    console.error("Error reprocessing webhook:", error);
    return NextResponse.json(
      { error: error.message || "Failed to reprocess webhook" },
      { status: 500 }
    );
  }
}

export const GET = requireRole([UserRole.ADMIN], handleGet);
export const POST = requireRole([UserRole.ADMIN], handlePost);