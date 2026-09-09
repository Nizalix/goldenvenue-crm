"use client";

import { useEffect, useRef, useState } from "react";
import type { VoucherForm } from "./VoucherWorkspace";

// Shared by the live preview and the isolated PDF clone. Keep colors in hex/RGB:
// html2canvas 1.x cannot parse the lab/oklch colors in the application stylesheet.
export const voucherStyles = `
.gv-voucher, .gv-voucher * { box-sizing: border-box; }
.gv-voucher { width:760px; margin:0; padding:0; background:#fff; color:#1c1c1c; font:14px/1.5 Arial,sans-serif; overflow-wrap:anywhere; }
.gv-voucher p, .gv-voucher h1, .gv-voucher h2 { margin:0; }
.gv-voucher .letterhead { padding:20px 34px 6px; border-bottom:2px solid #c9a227; }
.gv-voucher .letterhead img { display:block; width:100%; height:auto; }
.gv-voucher .brand { color:#8b6914; font-size:28px; font-weight:800; letter-spacing:5px; }
.gv-voucher .tagline { margin-top:6px; color:#6e6a5f; font-size:10px; letter-spacing:2px; text-transform:uppercase; }
.gv-voucher h1 { padding:24px 36px 10px; text-align:center; font:700 26px/1.3 Georgia,serif; letter-spacing:3px; }
.gv-voucher .body { padding:16px 36px 32px; }
.gv-voucher .guest { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:12px 20px; }
.gv-voucher .right { text-align:right; }
.gv-voucher .property { margin:24px 0; padding:18px; border-top:1px solid #e4dcc5; border-bottom:1px solid #e4dcc5; text-align:center; }
.gv-voucher .eyebrow { color:#8b6914; font-size:11px; font-weight:700; letter-spacing:2px; text-transform:uppercase; }
.gv-voucher .property-name { margin-top:6px; font-size:22px; font-weight:700; }
.gv-voucher table { width:100%; border-collapse:collapse; table-layout:fixed; font:inherit; }
.gv-voucher td { padding:12px 8px; border:1px solid #e4dcc5; text-align:center; font-size:13px; }
.gv-voucher td.label { background:#faf6eb; font-weight:700; }
.gv-voucher .addons { margin-top:24px; }
.gv-voucher h2 { margin-bottom:10px; font-size:14px; font-weight:700; }
.gv-voucher .addon { display:flex; justify-content:space-between; gap:16px; padding:8px 0; border-bottom:1px solid #eeeeee; }
.gv-voucher .addon > span { min-width:0; }
.gv-voucher .addon b { flex-shrink:0; }
.gv-voucher small { display:block; color:#6e6a5f; font-size:12px; white-space:pre-wrap; }
.gv-voucher .terms { margin-top:24px; color:#625e54; font-size:12px; line-height:2; }
.gv-voucher .rules { margin-top:18px; }
.gv-voucher ol { list-style:decimal; margin:0 0 18px; padding-left:18px; font-size:11.5px; color:#555; line-height:1.6; }
.gv-voucher li { margin-bottom:2px; }
.gv-voucher .note { margin-top:18px; padding:12px 14px; background:#faf6eb; font-size:12px; }
.gv-voucher .note p { white-space:pre-wrap; }
.gv-voucher .footer-row { display:flex; justify-content:space-between; gap:16px; align-items:center; margin:18px 0 0; }
.gv-voucher .thanks { font-weight:700; color:#8b6914; font-size:14px; }
.gv-voucher .staff { font-style:italic; font-size:12px; color:#6e6a5f; }
.gv-voucher .footer { background:#1c1c1c; color:#f5ebd7; text-align:center; padding:13px; font-weight:700; font-size:12px; letter-spacing:0.02em; }
`;

function display(value: string, fallback = "—") { return value || fallback; }
function date(value: string, withTime = false) {
  if (!value) return "—";
  const parsed = new Date(withTime ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } as const : {}) });
}

export function VoucherDocument({ form, addons }: { form: VoucherForm; addons: { name: string; price?: string; note?: string }[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ scale: 1, height: 800 });

  useEffect(() => {
    const container = containerRef.current;
    const voucher = documentRef.current;
    if (!container || !voucher) return;
    const observer = new ResizeObserver(() => {
      setSize({ scale: Math.min(container.clientWidth / 760, 1), height: voucher.offsetHeight });
    });
    observer.observe(container);
    observer.observe(voucher);
    return () => observer.disconnect();
  }, []);

  const rows = [
    ["Total price", form.totalPrice, "Max people", form.maxPeople],
    ["Check-in", date(form.checkIn, true), "Check-out", date(form.checkOut, true)],
    ["Advance", form.advance, "Remaining", form.remaining],
    ["Refundable security", form.security, "Pool until", form.poolTime],
  ];

  return <div ref={containerRef} className="mx-auto w-full max-w-[760px] overflow-hidden" style={{ height: size.height * size.scale }}>
    <style>{voucherStyles}</style>
    <article ref={documentRef} id="voucher-preview" className="gv-voucher" aria-label="Booking voucher preview" style={{ transform: `scale(${size.scale})`, transformOrigin: "top left" }}>
      <header className="letterhead"><img src="/images/golden-venue-letterhead.png" width={2000} height={600} alt="Golden Venue" /></header>
      <h1>BOOKING VOUCHER</h1>
      <div className="body">
        <div className="guest">
          <p><b>Guest:</b> {display(form.guestName, "[Guest Name]")}</p><p className="right"><b>Invoice:</b> {display(form.invoiceNo, "Assigned on save")}</p>
          <p><b>Contact:</b> {display(form.contactNumber)}</p><p className="right"><b>Booking date:</b> {date(form.bookingDate)}</p>
        </div>
        <div className="property"><p className="eyebrow">Your booking has been confirmed at Golden Venue</p><p className="property-name">{display(form.propertyName, "[Property / Farmhouse Name]")}</p></div>
        <table><tbody>{rows.map(row => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className={index % 2 === 0 ? "label" : undefined}>{display(cell)}</td>)}</tr>)}</tbody></table>
        {addons.length > 0 && <section className="addons"><h2>Add-ons & services</h2>{addons.map(addon => <div className="addon" key={addon.name}><span>{addon.name}{addon.note && <small>{addon.note}</small>}</span><b>{display(addon.price || "")}</b></div>)}</section>}
        <div className="terms">
          <p><b>Manager:</b> {display(form.managerName, "[Manager Name]")} · {display(form.managerContact, "[Manager Contact]")}</p>
        </div>
        <section className="rules"><h2>Terms and Conditions:</h2><ol>
          <li>Every guest must carry Govt ID proof.</li>
          <li>Every additional guest entering the property would be charged {display(form.extraGuestCharge, "[Amount]")} per head.</li>
          <li>Additional mattress charge - {display(form.mattressCharge, "[Amount]")}.</li>
          <li>Late checkout to be charged {display(form.lateCheckoutCharge, "[Amount]")} per hour.</li>
          <li>Refundable security of {display(form.security, "[Security Amount]")} would be charged additionally at the time of check-in.</li>
          <li>Advance is non-refundable.</li>
        </ol></section>
        <section className="rules"><h2>House Rules:</h2><ol>
          <li>Music and noise to be kept low after 10 PM.</li>
          <li>No furniture or fixtures will be shifted without our consent.</li>
          <li>Payment payable as cash at the time of check-in. ATM/Credit Card machines are not available at the property.</li>
          <li>In case any mess is found inside the villa, kindly clean it or a cleaning charge of {display(form.cleaningCharge, "[Amount]")} will apply.</li>
          <li>In case of cancellation, please note that the advance will not be refunded.</li>
          <li>Drugs / Illegal Substances / Ammunition / Prostitution not allowed.</li>
          <li>Pool timings till {display(form.poolTime, "[Time]")}.</li>
        </ol></section>
        {form.customTerms.trim() && <section className="rules"><h2>Additional Terms and Conditions:</h2><ol>{form.customTerms.split(/\r?\n/).filter(line => line.trim()).map((line, index) => <li key={index}>{line}</li>)}</ol></section>}
        {form.note.trim() && <section className="note"><h2>NOTE:</h2><p>{form.note}</p></section>}
        <div className="footer-row"><p className="thanks">Thank you for your booking!</p><p className="staff">Reservation by {display(form.staffName, "[Staff Name]")}</p></div>
      </div>
      <footer className="footer">92899 90013　│　goldenvenue.in　│　Delhi │ Gurgaon │ Noida</footer>
    </article>
  </div>;
}

export async function exportVoucherPdf(guestName: string) {
  const voucher = document.getElementById("voucher-preview");
  if (!voucher) throw new Error("Voucher preview is not ready. Please try again.");
  await Promise.all(Array.from(voucher.querySelectorAll("img")).map(image => image.decode()));
  const pageBreaks: number[] = [];
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const canvas = await html2canvas(voucher, {
    scale: 2, backgroundColor: "#ffffff", windowWidth: 800,
    onclone(clonedDocument, clonedVoucher) {
      // Capture only the document: no Tailwind colors, dark theme, or preview scaling.
      clonedDocument.querySelectorAll('style, link[rel="stylesheet"]').forEach(node => node.remove());
      clonedDocument.documentElement.removeAttribute("class");
      clonedDocument.documentElement.removeAttribute("style");
      clonedDocument.body.removeAttribute("class");
      clonedDocument.body.style.cssText = "margin:0;background:#fff;color:#1c1c1c;";
      clonedVoucher.style.cssText = "transform:none;width:760px;margin:0;";
      clonedDocument.body.replaceChildren(clonedVoucher);
      const style = clonedDocument.createElement("style");
      style.textContent = voucherStyles;
      clonedDocument.head.appendChild(style);
      const top = clonedVoucher.getBoundingClientRect().top;
      clonedVoucher.querySelectorAll("li, p, tr, .addon, .letterhead, .footer").forEach(element => {
        pageBreaks.push(element.getBoundingClientRect().bottom - top);
      });
    },
  });
  const pdf = new jsPDF("p", "pt", "a4");
  const margin = 24;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const availableHeight = pdf.internal.pageSize.getHeight() - margin * 2;
  // Keep text readable on longer vouchers; continue on A4 pages at block boundaries.
  const pixelsPerPoint = canvas.width / width;
  const pagePixels = Math.floor(availableHeight * pixelsPerPoint);
  const breaks = pageBreaks.map(y => Math.ceil(y * 2)).sort((a, b) => a - b);
  let offset = 0;
  while (offset < canvas.height) {
    const limit = Math.min(offset + pagePixels, canvas.height);
    const candidates = breaks.filter(y => y > offset + pagePixels / 2 && y <= limit);
    const end = limit === canvas.height ? limit : (candidates.at(-1) || limit);
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = end - offset;
    const context = slice.getContext("2d");
    if (!context) throw new Error("Unable to prepare PDF page");
    context.drawImage(canvas, 0, offset, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
    if (offset > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/png"), "PNG", margin, margin, width, slice.height / pixelsPerPoint);
    offset = end;
  }
  pdf.save(`Golden_Venue_Voucher_${guestName.replace(/[^a-zA-Z0-9_-]+/g, "_") || "voucher"}.pdf`);
}
