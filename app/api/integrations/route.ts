import { NextRequest } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Integration from "@/models/Integration";
import { requireAuth, requireRole } from "@/lib/auth";
import { UserRole } from "@/lib/constants";
import { z } from "zod";

const integrationSchema = z.object({
  type: z.enum(["google-ads", "facebook-ads", "instagram-ads"]),
  isActive: z.boolean().optional(),
  assignedUser: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID")
    .optional()
    .nullable(),
  distributeToAll: z.boolean().optional(),
  webhookSecret: z.string().optional(),
  accessToken: z.string().optional(),
  refreshToken: z.string().optional(),
  config: z.record(z.string(), z.any()).optional(),
});

async function handleGet(req: NextRequest, user: any) {
  await connectDB();

  const integrations = await Integration.find()
    .populate("assignedUser", "name email role")
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .lean();

  return Response.json({ integrations });
}

async function handlePost(req: NextRequest, user: any) {
  const body = await req.json();
  const data = integrationSchema.parse(body);

  await connectDB();

  const updateData: any = {
    type: data.type,
    isActive: data.isActive ?? true,
    createdBy: user._id,
    updatedBy: user._id,
  };

  // Handle assignedUser vs distributeToAll
  if (data.assignedUser) {
    updateData.assignedUser = new mongoose.Types.ObjectId(data.assignedUser);
    updateData.distributeToAll = false;
  } else {
    updateData.assignedUser = null;
    updateData.distributeToAll = true;
  }

  if (data.distributeToAll !== undefined && !data.assignedUser) {
    updateData.distributeToAll = data.distributeToAll;
  }

  if (data.webhookSecret) updateData.webhookSecret = data.webhookSecret;
  if (data.accessToken) updateData.accessToken = data.accessToken;
  if (data.refreshToken) updateData.refreshToken = data.refreshToken;
  if (data.config) updateData.config = data.config;

  const integration = await Integration.findOneAndUpdate(
    { type: data.type },
    updateData,
    { upsert: true, new: true }
  );

  return Response.json({ success: true, integration });
}

async function handlePatch(req: NextRequest, user: any) {
  const body = await req.json();
  const { type, ...updates } = body;

  if (!type) {
    return Response.json({ error: "Integration type is required" }, { status: 400 });
  }

  await connectDB();

  const updateData: any = { updatedBy: user._id };

  if (updates.isActive !== undefined) updateData.isActive = updates.isActive;

  if (updates.assignedUser) {
    updateData.assignedUser = new mongoose.Types.ObjectId(updates.assignedUser);
    updateData.distributeToAll = false;
  } else if (updates.assignedUser === null || updates.assignedUser === "") {
    updateData.assignedUser = null;
    updateData.distributeToAll = true;
  }

  if (updates.distributeToAll !== undefined) updateData.distributeToAll = updates.distributeToAll;

  if (updates.webhookSecret !== undefined) updateData.webhookSecret = updates.webhookSecret;
  if (updates.accessToken !== undefined) updateData.accessToken = updates.accessToken;
  if (updates.refreshToken !== undefined) updateData.refreshToken = updates.refreshToken;
  if (updates.config !== undefined) updateData.config = updates.config;

  const integration = await Integration.findOneAndUpdate(
    { type },
    updateData,
    { new: true }
  );

  if (!integration) {
    return Response.json({ error: "Integration not found" }, { status: 404 });
  }

  return Response.json({ success: true, integration });
}

export const GET = requireRole([UserRole.ADMIN], handleGet);
export const POST = requireRole([UserRole.ADMIN], handlePost);
export const PATCH = requireRole([UserRole.ADMIN], handlePatch);