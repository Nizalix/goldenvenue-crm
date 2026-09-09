import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { invoicePeriod } from "../lib/voucher-invoice";
import { voucherSchema } from "../lib/validations";
import Voucher from "../models/Voucher";
import { VoucherDocument } from "../components/vouchers/VoucherDocument";
import type { VoucherForm } from "../components/vouchers/VoucherWorkspace";

test("invoice financial year changes at midnight in India on April 1", () => {
  assert.equal(invoicePeriod(new Date("2026-03-31T18:29:59Z")), "2025-26");
  assert.equal(invoicePeriod(new Date("2026-03-31T18:30:00Z")), "2026-27");
  assert.equal(invoicePeriod(new Date("2027-01-01T00:00:00Z")), "2026-27");
});

test("create and update payloads cannot override server invoice numbers", () => {
  const data = { guestName: "Guest", propertyName: "Villa", invoiceNo: "FORGED", note: "Gate 2", customTerms: "No pets\nNo fireworks" };
  assert.equal("invoiceNo" in voucherSchema.parse(data), false);
  assert.equal("invoiceNo" in voucherSchema.partial().parse({ invoiceNo: "FORGED" }), false);
  const voucher = new Voucher({ ...voucherSchema.parse(data), createdBy: "507f1f77bcf86cd799439011", invoiceNo: "GV/2026-27/0001" });
  assert.equal(voucher.validateSync(), undefined);
  assert.equal(voucher.note, "Gate 2");
  assert.equal(voucher.customTerms, "No pets\nNo fireworks");
});

test("voucher includes the original letterhead, complete rules, dynamic charges and escaped notes", () => {
  const form: VoucherForm = {
    guestName: "Guest", contactNumber: "", invoiceNo: "GV/2026-27/0001", bookingDate: "",
    propertyName: "Villa", totalPrice: "", maxPeople: "", checkIn: "", checkOut: "",
    advance: "", remaining: "", security: "5000", extraGuestCharge: "1000", mattressCharge: "500",
    lateCheckoutCharge: "750", cleaningCharge: "1500", poolTime: "9 PM", managerName: "", managerContact: "", staffName: "Team",
    note: "Use <gate 2>", customTerms: "No pets\nNo fireworks",
  };
  const html = renderToStaticMarkup(createElement(VoucherDocument, { form, addons: [] }));
  assert.match(html, /golden-venue-letterhead\.png/);
  assert.match(html, /GV\/2026-27\/0001/);
  assert.match(html, /charged 1000 per head/);
  assert.match(html, /Additional mattress charge - 500/);
  assert.match(html, /charged 750 per hour/);
  assert.match(html, /Refundable security of 5000/);
  assert.match(html, /cleaning charge of 1500/);
  assert.match(html, /Pool timings till 9 PM/);
  assert.match(html, /Use &lt;gate 2&gt;/);
  assert.equal((html.match(/<li>/g) || []).length, 15);
  assert.match(html, /Thank you for your booking!/);
  assert.match(html, /Delhi │ Gurgaon │ Noida/);
});
