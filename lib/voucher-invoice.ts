import Voucher from "@/models/Voucher";
import VoucherCounter from "@/models/VoucherCounter";

export function invoicePeriod(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric" }).formatToParts(now);
  const year = Number(parts.find(part => part.type === "year")!.value);
  const month = Number(parts.find(part => part.type === "month")!.value);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

// One shared sequence per Indian financial year, allocated on first save.
// Atomic increments prevent concurrent requests from receiving the same number.
// Failed saves may leave gaps; issued numbers are never recycled.
export async function nextVoucherInvoice(now = new Date()) {
  const period = invoicePeriod(now);
  const prefix = `GV/${period}/`;
  if (!await VoucherCounter.exists({ _id: period })) {
    const [existing] = await Voucher.aggregate<{ maximum: number }>([
      { $match: { invoiceNo: { $regex: `^${prefix}[0-9]+$` } } },
      { $project: { sequence: { $convert: { input: { $arrayElemAt: [{ $split: ["$invoiceNo", "/"] }, 2] }, to: "double", onError: 0, onNull: 0 } } } },
      { $group: { _id: null, maximum: { $max: "$sequence" } } },
    ]);
    try {
      await VoucherCounter.updateOne({ _id: period }, { $max: { sequence: existing?.maximum || 0 } }, { upsert: true });
    } catch (error) {
      // Another request may have initialized this year's counter first.
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  const counter = await VoucherCounter.findOneAndUpdate({ _id: period }, { $inc: { sequence: 1 } }, { new: true });
  if (!counter) throw new Error("Unable to allocate invoice number");
  return `${prefix}${String(counter.sequence).padStart(4, "0")}`;
}
