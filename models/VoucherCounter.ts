import mongoose, { Model, Schema } from "mongoose";

interface IVoucherCounter { _id: string; sequence: number }
const schema = new Schema<IVoucherCounter>({
  _id: { type: String, required: true },
  sequence: { type: Number, required: true, default: 0 },
});

const VoucherCounter: Model<IVoucherCounter> = mongoose.models.VoucherCounter || mongoose.model<IVoucherCounter>("VoucherCounter", schema);
export default VoucherCounter;
