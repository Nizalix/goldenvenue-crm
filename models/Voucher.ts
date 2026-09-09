import mongoose, { Document, Model, Schema } from "mongoose";

export const VOUCHER_STATUSES = ["draft", "generated", "cancelled"] as const;
export type VoucherStatus = (typeof VOUCHER_STATUSES)[number];

export interface IVoucherAddon {
  name: string;
  price?: string;
  note?: string;
}

export interface IVoucher extends Document {
  guestName: string;
  contactNumber?: string;
  invoiceNo?: string;
  note?: string;
  customTerms?: string;
  bookingDate?: Date;
  propertyName: string;
  totalPrice?: string;
  maxPeople?: string;
  checkIn?: Date;
  checkOut?: Date;
  advance?: string;
  remaining?: string;
  security?: string;
  addons: IVoucherAddon[];
  extraGuestCharge?: string;
  mattressCharge?: string;
  lateCheckoutCharge?: string;
  cleaningCharge?: string;
  poolTime?: string;
  managerName?: string;
  managerContact?: string;
  staffName?: string;
  status: VoucherStatus;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const VoucherAddonSchema = new Schema<IVoucherAddon>(
  {
    name: { type: String, required: true, trim: true },
    price: { type: String, trim: true },
    note: { type: String, trim: true },
  },
  { _id: false }
);

const VoucherSchema = new Schema<IVoucher>(
  {
    guestName: { type: String, required: true, trim: true },
    contactNumber: { type: String, trim: true },
    invoiceNo: { type: String, trim: true },
    note: { type: String, trim: true },
    customTerms: { type: String, trim: true },
    bookingDate: Date,
    propertyName: { type: String, required: true, trim: true },
    totalPrice: { type: String, trim: true },
    maxPeople: { type: String, trim: true },
    checkIn: Date,
    checkOut: Date,
    advance: { type: String, trim: true },
    remaining: { type: String, trim: true },
    security: { type: String, trim: true },
    addons: { type: [VoucherAddonSchema], default: [] },
    extraGuestCharge: { type: String, trim: true },
    mattressCharge: { type: String, trim: true },
    lateCheckoutCharge: { type: String, trim: true },
    cleaningCharge: { type: String, trim: true },
    poolTime: { type: String, trim: true },
    managerName: { type: String, trim: true },
    managerContact: { type: String, trim: true },
    staffName: { type: String, trim: true },
    status: { type: String, enum: VOUCHER_STATUSES, default: "draft" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

VoucherSchema.index({ createdBy: 1, status: 1, createdAt: -1 });

const Voucher: Model<IVoucher> =
  mongoose.models.Voucher || mongoose.model<IVoucher>("Voucher", VoucherSchema);

export default Voucher;