import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Lead from "@/models/Lead";
import Integration from "@/models/Integration";
import User from "@/models/User";
import { LeadStatus, LeadSource } from "@/lib/constants";

export interface WebhookLeadData {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  source: LeadSource;
  externalId?: string;
  rawData?: Record<string, any>;
}

export async function createLeadFromWebhook(
  integrationType: "google-ads" | "facebook-ads" | "instagram-ads",
  leadData: WebhookLeadData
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

  // Verify assigned user exists and is active
  const assignedUser = await User.findOne({
    _id: integration.assignedUser,
    isDeleted: false,
    isActive: true,
  });

  if (!assignedUser) {
    throw new Error(`Assigned user for ${integrationType} integration is invalid or inactive`);
  }

  // Check for duplicate by externalId if provided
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
    assignedUser: integration.assignedUser,
    createdBy: integration.assignedUser, // System-created, but use assigned user
    isDeleted: false,
    rawData: {
      ...leadData.rawData,
      externalId: leadData.externalId,
      integrationType,
    },
  });

  lead.activityLogs.push({
    action: "created",
    description: `Lead created from ${integrationType} integration`,
    performedBy: integration.assignedUser,
    performedByName: assignedUser.name,
    createdAt: new Date(),
    metadata: {
      source: leadData.source,
      integrationType,
      externalId: leadData.externalId,
    },
  });

  await lead.save();

  const populatedLead = await Lead.findById(lead._id)
    .populate("assignedUser", "name email")
    .populate("createdBy", "name email");

  return { lead: populatedLead, isDuplicate: false };
}