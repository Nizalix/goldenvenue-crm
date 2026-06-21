import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Lead from "@/models/Lead";
import Integration from "@/models/Integration";
import User from "@/models/User";
import WebhookLog from "@/models/WebhookLog";
import { LeadStatus, LeadSource, UserRole } from "@/lib/constants";

export interface WebhookLeadData {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  source: LeadSource;
  externalId?: string;
  rawData?: Record<string, any>;
}

// Round-robin: track last assigned user per integration type in memory
// For production with multiple servers, use Redis or a DB counter
const lastAssignedIndex: Record<string, number> = {
  "google-ads": -1,
  "facebook-ads": -1,
  "instagram-ads": -1,
};

async function getNextEmployee(integrationType: string): Promise<any> {
  await connectDB();

  // Get all active employees, sorted by createdAt for consistent ordering
  const employees = await User.find({
    role: UserRole.EMPLOYEE,
    isActive: true,
    isDeleted: false,
  }).sort({ createdAt: 1 }).lean();

  if (employees.length === 0) {
    throw new Error("No active employees found for lead distribution");
  }

  // Get next index
  const currentIndex = lastAssignedIndex[integrationType];
  const nextIndex = (currentIndex + 1) % employees.length;
  lastAssignedIndex[integrationType] = nextIndex;

  return employees[nextIndex];
}

export async function createWebhookLog(
  source: string,
  payload: Record<string, any>,
  headers: Record<string, any>,
  ipAddress?: string,
  eventType?: string
) {
  await connectDB();
  
  const webhookLog = await WebhookLog.create({
    source,
    rawPayload: payload,
    headers,
    ipAddress,
    eventType,
    processed: false,
    processingAttempts: 0,
  });
  
  return webhookLog;
}

export async function updateWebhookLogStatus(
  logId: mongoose.Types.ObjectId,
  processed: boolean,
  error?: string,
  leadId?: mongoose.Types.ObjectId
) {
  await connectDB();
  
  const updateData: any = {
    processed,
    processingAttempts: { $inc: 1 },
  };
  
  if (error) {
    updateData.processingError = error;
  }
  
  if (leadId) {
    updateData.leadCreated = leadId;
  }
  
  await WebhookLog.findByIdAndUpdate(logId, updateData);
}

export async function createLeadFromWebhook(
  integrationType: "google-ads" | "facebook-ads" | "instagram-ads",
  leadData: WebhookLeadData,
  webhookLogId?: mongoose.Types.ObjectId
) {
  await connectDB();

  // Find integration config
  const integration = await Integration.findOne({
    type: integrationType,
    isActive: true,
  });

  if (!integration) {
    throw new Error(`No active integration found for ${integrationType}`);
  }

  // Determine assigned user
  let assignedUser: any;
  let assignedUserId: mongoose.Types.ObjectId;
  let distributionNote = "";

  if (integration.assignedUser && !integration.distributeToAll) {
    // Specific user assigned
    assignedUser = await User.findOne({
      _id: integration.assignedUser,
      isDeleted: false,
      isActive: true,
    });

    if (!assignedUser) {
      throw new Error(`Assigned user for ${integrationType} is invalid or inactive`);
    }

    assignedUserId = assignedUser._id;
    distributionNote = `assigned to ${assignedUser.name}`;
  } else {
    // Distribute round-robin to all active employees
    assignedUser = await getNextEmployee(integrationType);
    assignedUserId = assignedUser._id;
    distributionNote = `distributed round-robin to ${assignedUser.name}`;
  }

  // Check for duplicate by externalId
  if (leadData.externalId) {
    const existing = await Lead.findOne({
      "rawData.externalId": leadData.externalId,
      isDeleted: false,
    });
    if (existing) {
      return { lead: existing, isDuplicate: true };
    }
  }

  // Check for duplicate by email
  if (leadData.email) {
    const existing = await Lead.findOne({
      email: leadData.email,
      isDeleted: false,
    });
    if (existing) {
      return { lead: existing, isDuplicate: true };
    }
  }

  // Check for duplicate by phone
  if (leadData.phone) {
    const existing = await Lead.findOne({
      phone: leadData.phone,
      isDeleted: false,
    });
    if (existing) {
      return { lead: existing, isDuplicate: true };
    }
  }

  const lead = await Lead.create({
    name: leadData.name,
    email: leadData.email || undefined,
    phone: leadData.phone || undefined,
    address: leadData.address || "Not provided",
    source: leadData.source,
    status: LeadStatus.NEW,
    assignedUser: assignedUserId,
    createdBy: assignedUserId,
    isDeleted: false,
    rawData: {
      ...leadData.rawData,
      externalId: leadData.externalId,
      integrationType,
    },
  });

  lead.activityLogs.push({
    action: "created",
    description: `Lead created from ${integrationType} integration (${distributionNote})`,
    performedBy: assignedUserId,
    performedByName: assignedUser.name,
    createdAt: new Date(),
    metadata: {
      source: leadData.source,
      integrationType,
      externalId: leadData.externalId,
      distributed: integration.distributeToAll || !integration.assignedUser,
    },
  });

  await lead.save();

  const populatedLead = await Lead.findById(lead._id)
    .populate("assignedUser", "name email")
    .populate("createdBy", "name email");

  // Update webhook log if provided
  if (webhookLogId) {
    await updateWebhookLogStatus(webhookLogId, true, undefined, lead._id);
  }
  
  return { lead: populatedLead, isDuplicate: false, logId: webhookLogId };
}

export async function logWebhookError(
  webhookLogId: mongoose.Types.ObjectId,
  error: string
) {
  await updateWebhookLogStatus(webhookLogId, false, error);
}
