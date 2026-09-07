"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Download, FilePlus2, Loader2, Save, Sparkles } from "lucide-react";

const serviceNames = ["Food & Catering", "DJ & Music", "Decoration", "Photography", "Bonfire", "Cake"];

type VoucherForm = {
  guestName: string; contactNumber: string; invoiceNo: string; bookingDate: string;
  propertyName: string; totalPrice: string; maxPeople: string; checkIn: string; checkOut: string;
  advance: string; remaining: string; security: string; extraGuestCharge: string;
  mattressCharge: string; lateCheckoutCharge: string; cleaningCharge: string; poolTime: string;
  managerName: string; managerContact: string; staffName: string;
};

type Voucher = VoucherForm & {
  _id: string; status: "draft" | "generated" | "cancelled"; addons: { name: string; price?: string; note?: string }[]; createdAt: string;
};

const emptyForm: VoucherForm = {
  guestName: "", contactNumber: "", invoiceNo: "", bookingDate: "", propertyName: "", totalPrice: "", maxPeople: "",
  checkIn: "", checkOut: "", advance: "", remaining: "", security: "", extraGuestCharge: "", mattressCharge: "",
  lateCheckoutCharge: "", cleaningCharge: "", poolTime: "", managerName: "", managerContact: "", staffName: "",
};

const labelMap: Record<keyof VoucherForm, string> = {
  guestName: "Guest name", contactNumber: "Contact number", invoiceNo: "Invoice no.", bookingDate: "Booking date",
  propertyName: "Property / farmhouse", totalPrice: "Total price", maxPeople: "Max people", checkIn: "Check-in",
  checkOut: "Check-out", advance: "Advance collected", remaining: "Remaining amount", security: "Refundable security",
  extraGuestCharge: "Extra guest / head", mattressCharge: "Extra mattress", lateCheckoutCharge: "Late checkout / hr",
  cleaningCharge: "Cleaning / mess", poolTime: "Pool timings until", managerName: "Manager name", managerContact: "Manager contact", staffName: "Reserved by",
};

function display(value: string, fallback: string) {
  return value || fallback;
}

function formatDate(value: string) {
  if (!value) return "[Booking Date]";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(value: string, fallback: string) {
  if (!value) return fallback;
  return new Date(value).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function VoucherWorkspace() {
  const [form, setForm] = useState<VoucherForm>(emptyForm);
  const [selectedServices, setSelectedServices] = useState<Record<string, string>>({});
  const [foodItems, setFoodItems] = useState("");
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const addons = useMemo(() => Object.entries(selectedServices).filter(([, price]) => price.trim()).map(([name, price]) => ({ name, price, note: name === "Food & Catering" ? foodItems : undefined })), [selectedServices, foodItems]);

  async function loadVouchers() {
    const response = await fetch("/api/vouchers");
    if (response.ok) setVouchers((await response.json()).vouchers);
  }

  useEffect(() => { loadVouchers(); }, []);

  function update(key: keyof VoucherForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function reset() {
    setForm(emptyForm); setSelectedServices({}); setFoodItems(""); setActiveId(null); setMessage("");
  }

  function loadVoucher(voucher: Voucher) {
    const next = { ...emptyForm };
    (Object.keys(next) as (keyof VoucherForm)[]).forEach((key) => { next[key] = String(voucher[key] || "").replace(".000Z", ""); });
    next.bookingDate = voucher.bookingDate ? String(voucher.bookingDate).slice(0, 10) : "";
    next.checkIn = voucher.checkIn ? String(voucher.checkIn).slice(0, 16) : "";
    next.checkOut = voucher.checkOut ? String(voucher.checkOut).slice(0, 16) : "";
    setForm(next); setSelectedServices(Object.fromEntries(voucher.addons.map((addon) => [addon.name, addon.price || ""]))); setActiveId(voucher._id); setMessage(`Loaded ${voucher.invoiceNo || "voucher"}`);
  }

  async function save(status: "draft" | "generated", event?: FormEvent) {
    event?.preventDefault(); setSaving(true); setMessage("");
    const response = await fetch(activeId ? `/api/vouchers/${activeId}` : "/api/vouchers", {
      method: activeId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, addons, status }),
    });
    if (response.ok) {
      const result = await response.json(); setActiveId(result.voucher._id); setMessage(status === "generated" ? "Voucher marked generated" : "Draft saved"); await loadVouchers();
      if (status === "generated") await downloadPdf(result.voucher._id);
    } else setMessage((await response.json()).error || "Unable to save voucher");
    setSaving(false);
  }

  async function downloadPdf(id = activeId) {
    if (!id) { setMessage("Save the voucher before downloading"); return; }
    setSaving(true);
    const { default: html2canvas } = await import("html2canvas");
    const { jsPDF } = await import("jspdf");
    const canvas = await html2canvas(document.getElementById("voucher-preview")!, { scale: 2, backgroundColor: "#ffffff" });
    const pdf = new jsPDF("p", "pt", "a4"); const width = pdf.internal.pageSize.getWidth(); const height = (canvas.height * width) / canvas.width;
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, width, height); pdf.save(`Golden_Venue_Voucher_${form.guestName.replace(/\s+/g, "_") || "voucher"}.pdf`);
    setMessage("PDF downloaded"); setSaving(false);
  }

  const inputClass = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-gray-700 dark:bg-gray-900 dark:focus:ring-amber-900";
  const section = (title: string, keys: (keyof VoucherForm)[]) => <section className="space-y-3"><h3 className="border-b border-gray-100 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:border-gray-800 dark:text-amber-400">{title}</h3><div className="grid gap-3 sm:grid-cols-2">{keys.map((key) => <label key={key} className="space-y-1 text-xs font-semibold text-gray-500 dark:text-gray-400"><span>{labelMap[key]}</span><input className={inputClass} type={key === "bookingDate" ? "date" : key === "checkIn" || key === "checkOut" ? "datetime-local" : "text"} value={form[key]} onChange={(e) => update(key, e.target.value)} /></label>)}</div></section>;

  return <div className="grid gap-6 xl:grid-cols-[minmax(360px,460px)_minmax(480px,1fr)_280px]">
    <form onSubmit={(e) => save("draft", e)} className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      {section("Guest & booking", ["guestName", "contactNumber", "invoiceNo", "bookingDate", "propertyName", "totalPrice", "maxPeople", "checkIn", "checkOut", "advance", "remaining", "security"])}
      <section className="space-y-3"><h3 className="border-b border-gray-100 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:border-gray-800 dark:text-amber-400">Add-ons</h3>{serviceNames.map((name) => <div key={name} className="grid grid-cols-[1fr_130px] items-center gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={name in selectedServices} onChange={(e) => setSelectedServices((current) => { const next = { ...current }; if (e.target.checked) next[name] = ""; else delete next[name]; return next; })} className="accent-amber-600" />{name}</label>{name in selectedServices && <input className={inputClass} placeholder="Amount" value={selectedServices[name]} onChange={(e) => setSelectedServices((current) => ({ ...current, [name]: e.target.value }))} />}</div>)}{ "Food & Catering" in selectedServices && <textarea className={inputClass} rows={2} placeholder="Menu items" value={foodItems} onChange={(e) => setFoodItems(e.target.value)} />}</section>
      {section("Terms & team", ["extraGuestCharge", "mattressCharge", "lateCheckoutCharge", "cleaningCharge", "poolTime", "managerName", "managerContact", "staffName"])}
      <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-gray-100 bg-white px-5 pt-4 dark:border-gray-800 dark:bg-gray-900"><button type="submit" disabled={saving} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gray-900 px-3 py-2.5 text-sm font-bold text-white hover:bg-gray-700 disabled:opacity-50 dark:bg-amber-500 dark:text-gray-950"><Save className="h-4 w-4" />Save draft</button><button type="button" disabled={saving} onClick={() => save("generated")} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2.5 text-sm font-bold text-gray-950 hover:bg-amber-400 disabled:opacity-50"><Sparkles className="h-4 w-4" />Generate PDF</button><button type="button" onClick={reset} className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-semibold dark:border-gray-700">New</button></div>{message && <p className="text-center text-xs font-semibold text-amber-700 dark:text-amber-400">{message}</p>}
    </form>

    <div className="min-w-0 overflow-x-auto rounded-2xl bg-gray-200 p-4 shadow-inner dark:bg-gray-800"><article id="voucher-preview" className="mx-auto min-w-[620px] max-w-[760px] bg-white text-gray-900 shadow-xl"><div className="border-b-2 border-amber-500 px-8 pb-3 pt-7"><div className="text-center text-2xl font-black tracking-[0.18em] text-amber-700">GOLDEN VENUE</div><div className="mt-1 text-center text-[10px] uppercase tracking-[0.3em] text-gray-500">Private celebrations, thoughtfully hosted</div></div><h1 className="px-8 pb-2 pt-5 text-center font-serif text-2xl font-bold tracking-widest">BOOKING VOUCHER</h1><div className="space-y-5 px-8 pb-8 pt-3 text-sm"><div className="grid grid-cols-2 gap-3"><p><b>Guest:</b> {display(form.guestName, "[Guest Name]")}</p><p className="text-right"><b>Invoice:</b> {display(form.invoiceNo, "[Invoice No.]")}</p><p><b>Contact:</b> {display(form.contactNumber, "[Contact Number]")}</p><p className="text-right"><b>Booking date:</b> {formatDate(form.bookingDate)}</p></div><div className="border-y border-amber-200 py-4 text-center"><p className="text-xs font-bold uppercase tracking-widest text-amber-700">Confirmed property</p><p className="mt-1 text-xl font-bold">{display(form.propertyName, "[Property / Farmhouse Name]")}</p></div><table className="w-full border-collapse text-sm"><tbody>{([["Total price", form.totalPrice, "Max people", form.maxPeople], ["Check-in", formatDateTime(form.checkIn, "[Check-in]"), "Check-out", formatDateTime(form.checkOut, "[Check-out]")], ["Advance", form.advance, "Remaining", form.remaining], ["Refundable security", form.security, "Pool until", form.poolTime]] as string[][]).map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className={`border border-amber-200 p-2 ${index % 2 === 0 ? "bg-amber-50 text-center font-bold" : "text-center"}`}>{display(cell, `[${cell || "Amount"}]`)}</td>)}</tr>)}</tbody></table>{addons.length > 0 && <div><h2 className="mb-2 font-bold">Add-ons & services</h2><ul className="space-y-1">{addons.map((addon) => <li key={addon.name} className="flex justify-between border-b border-gray-100 pb-1"><span>{addon.name}{addon.note && <small className="ml-2 text-gray-500">({addon.note})</small>}</span><b>{addon.price}</b></li>)}</ul></div>}<div className="text-xs leading-6 text-gray-600"><p><b>Manager:</b> {display(form.managerName, "[Manager Name]")} · {display(form.managerContact, "[Manager Contact Number]")}</p><p><b>Reserved by:</b> {display(form.staffName, "[Staff Name]")}</p><p>Extra guest: {display(form.extraGuestCharge, "[Amount]")} · Mattress: {display(form.mattressCharge, "[Amount]")} · Late checkout: {display(form.lateCheckoutCharge, "[Amount]")}</p><p>Cleaning / mess charge: {display(form.cleaningCharge, "[Amount]")}</p></div><div className="border-t-4 border-gray-900 pt-3 text-center text-xs font-bold tracking-widest text-amber-700">THANK YOU · 92899 90013 · goldenvenue.in</div></div></article></div>

    <aside className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"><div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-gray-400">History</p><h2 className="text-lg font-bold">Your vouchers</h2></div><FilePlus2 className="h-5 w-5 text-amber-500" /></div><div className="space-y-2">{vouchers.length === 0 && <p className="text-sm text-gray-500">No vouchers yet.</p>}{vouchers.map((voucher) => <button type="button" key={voucher._id} onClick={() => loadVoucher(voucher)} className="w-full rounded-lg border border-gray-100 p-3 text-left hover:border-amber-400 dark:border-gray-800"><div className="flex items-start justify-between gap-2"><span className="truncate text-sm font-bold">{voucher.guestName}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${voucher.status === "generated" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>{voucher.status}</span></div><p className="mt-1 truncate text-xs text-gray-500">{voucher.propertyName} · {voucher.invoiceNo || "No invoice"}</p></button>)}</div>{activeId && <button type="button" onClick={() => downloadPdf()} disabled={saving} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold hover:border-amber-400 dark:border-gray-700"><Download className="h-4 w-4" />Download current</button>}</aside>
  </div>;
}
