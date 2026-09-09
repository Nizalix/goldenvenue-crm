import { NextRequest } from "next/server";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { UserRole } from "@/lib/constants";
import Voucher from "@/models/Voucher";
import { voucherSchema } from "@/lib/validations";

import { nextVoucherInvoice } from "@/lib/voucher-invoice";

export const GET = requireAuth(async (_req: NextRequest, user) => {
  await connectDB();
  const query = user.role === UserRole.ADMIN ? {} : { createdBy: user._id };
  const vouchers = await Voucher.find(query)
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
  return Response.json({ vouchers });
});

export const POST = requireAuth(async (req: NextRequest, user) => {
  try {
    const data = voucherSchema.parse(await req.json());
    await connectDB();
    const voucher = await Voucher.create({
      ...data,
      invoiceNo: await nextVoucherInvoice(),
      bookingDate: data.bookingDate ? new Date(data.bookingDate) : undefined,
      checkIn: data.checkIn ? new Date(data.checkIn) : undefined,
      checkOut: data.checkOut ? new Date(data.checkOut) : undefined,
      createdBy: user._id,
      status: data.status || "draft",
    });
    return Response.json({ voucher }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid voucher data" }, { status: 400 });
  }
});