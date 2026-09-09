import { NextRequest } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { UserRole } from "@/lib/constants";
import Voucher from "@/models/Voucher";
import { voucherSchema } from "@/lib/validations";

import { nextVoucherInvoice } from "@/lib/voucher-invoice";

function getVoucherId(req: NextRequest) {
  return new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
}

export const GET = requireAuth(async (req: NextRequest, user) => {
  const id = getVoucherId(req);
  if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid voucher ID" }, { status: 400 });
  await connectDB();
  const query = user.role === UserRole.ADMIN ? { _id: id } : { _id: id, createdBy: user._id };
  const voucher = await Voucher.findOne(query).populate("createdBy", "name email").lean();
  if (!voucher) return Response.json({ error: "Voucher not found" }, { status: 404 });
  return Response.json({ voucher });
});

export const PATCH = requireAuth(async (req: NextRequest, user) => {
  const id = getVoucherId(req);
  if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid voucher ID" }, { status: 400 });
  try {
    const data = voucherSchema.partial().parse(await req.json());
    await connectDB();
    const query = user.role === UserRole.ADMIN ? { _id: id } : { _id: id, createdBy: user._id };
    const existing = await Voucher.findOne(query).select("invoiceNo").lean();
    if (!existing) return Response.json({ error: "Voucher not found" }, { status: 404 });
    if (!existing.invoiceNo) {
      const invoiceNo = await nextVoucherInvoice();
      // Preserve the first allocation if two edits of a legacy voucher race.
      await Voucher.updateOne({ ...query, invoiceNo: { $in: [null, ""] } }, { $set: { invoiceNo } });
    }
    const voucher = await Voucher.findOneAndUpdate(query, {
      ...data,
      ...(data.bookingDate !== undefined && { bookingDate: data.bookingDate ? new Date(data.bookingDate) : null }),
      ...(data.checkIn !== undefined && { checkIn: data.checkIn ? new Date(data.checkIn) : null }),
      ...(data.checkOut !== undefined && { checkOut: data.checkOut ? new Date(data.checkOut) : null }),
    }, { new: true, runValidators: true }).lean();
    if (!voucher) return Response.json({ error: "Voucher not found" }, { status: 404 });
    return Response.json({ voucher });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid voucher data" }, { status: 400 });
  }
});