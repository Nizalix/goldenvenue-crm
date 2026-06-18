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
    assignedUser: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID"),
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

    // Upsert integration (only one per type)
    const integration = await Integration.findOneAndUpdate(
        { type: data.type },
        {
            ...data,
            assignedUser: new mongoose.Types.ObjectId(data.assignedUser),
            createdBy: user._id,
            updatedBy: user._id,
        },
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

    const updateData: any = { ...updates, updatedBy: user._id };
    if (updates.assignedUser) {
        updateData.assignedUser = new mongoose.Types.ObjectId(updates.assignedUser);
    }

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