"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Download, FilePlus2, Loader2, Save, Search, History, Eye } from "lucide-react";

import * as Tabs from "@radix-ui/react-tabs";
import { VoucherDocument, exportVoucherPdf } from "./VoucherDocument";

const serviceNames = ["Food & Catering", "DJ & Music", "Decoration", "Photography", "Bonfire", "Cake"];

export type VoucherForm = {
  guestName: string; contactNumber: string; invoiceNo: string; bookingDate: string;
  propertyName: string; totalPrice: string; maxPeople: string; checkIn: string; checkOut: string;
  advance: string; remaining: string; security: string; extraGuestCharge: string;
  mattressCharge: string; lateCheckoutCharge: string; cleaningCharge: string; poolTime: string;
  managerName: string; managerContact: string; staffName: string; note: string; customTerms: string;
};

type Voucher = VoucherForm & {
  _id: string; status: "draft" | "generated" | "cancelled"; addons: { name: string; price?: string; note?: string }[]; createdAt: string;
};

const emptyForm: VoucherForm = {
  guestName: "", contactNumber: "", invoiceNo: "", bookingDate: "", propertyName: "", totalPrice: "", maxPeople: "",
  checkIn: "", checkOut: "", advance: "", remaining: "", security: "", extraGuestCharge: "", mattressCharge: "",
  lateCheckoutCharge: "", cleaningCharge: "", poolTime: "", managerName: "", managerContact: "", staffName: "", note: "", customTerms: "",
};

const labelMap: Record<keyof VoucherForm, string> = {
  note: "Note", customTerms: "Additional terms and conditions",
  guestName: "Guest name", contactNumber: "Contact number", invoiceNo: "Invoice no.", bookingDate: "Booking date",
  propertyName: "Property / farmhouse", totalPrice: "Total price", maxPeople: "Max people", checkIn: "Check-in",
  checkOut: "Check-out", advance: "Advance collected", remaining: "Remaining amount", security: "Refundable security",
  extraGuestCharge: "Extra guest / head", mattressCharge: "Extra mattress", lateCheckoutCharge: "Late checkout / hr",
  cleaningCharge: "Cleaning / mess", poolTime: "Pool timings until", managerName: "Manager name", managerContact: "Manager contact", staffName: "Reserved by",
};

export function VoucherWorkspace() {
  const [form, setForm] = useState<VoucherForm>(emptyForm);
  const [selectedServices, setSelectedServices] = useState<Record<string, string>>({});
  const [foodItems, setFoodItems] = useState("");
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [tab, setTab] = useState("new");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const addons = useMemo(() => Object.entries(selectedServices).map(([name, price]) => ({ name, price, note: name === "Food & Catering" ? foodItems : undefined })), [selectedServices, foodItems]);

  async function loadVouchers() {
    const response = await fetch("/api/vouchers");
    if (!response.ok) throw new Error("Unable to load saved vouchers. Please try again.");
    setVouchers((await response.json()).vouchers);
  }

  useEffect(() => {
    loadVouchers().catch(error => setMessage(error.message)).finally(() => setLoading(false));
  }, []);

  function update(key: keyof VoucherForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function reset() {
    setForm(emptyForm); setSelectedServices({}); setFoodItems(""); setActiveId(null); setMessage(""); setTab("new");
  }

  function loadVoucher(voucher: Voucher) {
    const next = { ...emptyForm };
    (Object.keys(next) as (keyof VoucherForm)[]).forEach((key) => { next[key] = String(voucher[key] || "").replace(".000Z", ""); });
    next.bookingDate = voucher.bookingDate ? String(voucher.bookingDate).slice(0, 10) : "";
    next.checkIn = voucher.checkIn ? String(voucher.checkIn).slice(0, 16) : "";
    next.checkOut = voucher.checkOut ? String(voucher.checkOut).slice(0, 16) : "";
    setFoodItems(voucher.addons.find(addon => addon.name === "Food & Catering")?.note || "");
    setTab("new");
    setForm(next); setSelectedServices(Object.fromEntries(voucher.addons.map((addon) => [addon.name, addon.price || ""]))); setActiveId(voucher._id); setMessage(`Loaded ${voucher.invoiceNo || "voucher"}`);
  }

  async function save(status: "draft" | "generated", event?: FormEvent) {
    event?.preventDefault();
    if (saving) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(activeId ? `/api/vouchers/${activeId}` : "/api/vouchers", {
        method: activeId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, addons, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save voucher");
      // Commit the server-issued invoice before capturing the preview for PDF.
      flushSync(() => {
        setActiveId(result.voucher._id);
        setForm(current => ({ ...current, invoiceNo: result.voucher.invoiceNo }));
      });
      setVouchers(current => [result.voucher, ...current.filter(voucher => voucher._id !== result.voucher._id)]);
      setMessage("Draft saved");
      if (status === "generated") {
        try {
          await exportVoucherPdf(form.guestName);
          setMessage("Voucher saved and PDF downloaded");
        } catch {
          setMessage("Voucher saved, but the PDF could not be downloaded. Please try Download again.");
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save voucher. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function downloadPdf() {
    if (!activeId || saving) return;
    setSaving(true); setMessage("");
    try {
      await exportVoucherPdf(form.guestName);
      setMessage("PDF downloaded");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to download PDF. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "min-w-0 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-gray-700 dark:bg-gray-900 dark:focus:ring-amber-900";
  const section = (title: string, keys: (keyof VoucherForm)[]) => <section className="space-y-3"><h3 className="border-b border-gray-100 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:border-gray-800 dark:text-amber-400">{title}</h3><div className="grid gap-3 min-[420px]:grid-cols-2">{keys.map((key) => <label key={key} className="space-y-1 text-xs font-semibold text-gray-500 dark:text-gray-400"><span>{labelMap[key]}</span><input readOnly={key === "invoiceNo"} placeholder={key === "invoiceNo" ? "Assigned automatically on save" : undefined} className={inputClass} type={key === "bookingDate" ? "date" : key === "checkIn" || key === "checkOut" ? "datetime-local" : "text"} value={form[key]} onChange={(e) => update(key, e.target.value)} /></label>)}</div></section>;

  const filteredVouchers = vouchers.filter(voucher => `${voucher.guestName} ${voucher.propertyName} ${voucher.invoiceNo}`.toLowerCase().includes(search.toLowerCase()));
  const buttonClass = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const tabClass = "flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-gray-500 transition data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm dark:data-[state=active]:bg-gray-800 dark:data-[state=active]:text-white";

  return <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
    <Tabs.Root value={tab} onValueChange={setTab} className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="border-b border-gray-100 p-4 dark:border-gray-800">
        <Tabs.List aria-label="Voucher workspace" className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-950">
          <Tabs.Trigger value="new" className={tabClass}><FilePlus2 className="h-4 w-4" />{activeId ? "Edit voucher" : "New voucher"}</Tabs.Trigger>
          <Tabs.Trigger value="existing" className={tabClass}><History className="h-4 w-4" />Existing <span className="rounded-md bg-gray-200 px-1.5 text-xs text-gray-600 dark:bg-gray-700 dark:text-gray-300">{vouchers.length}</span></Tabs.Trigger>
        </Tabs.List>
      </div>
      <Tabs.Content value="new" className="outline-none">
        <form onSubmit={(event) => save("draft", event)}>
          <fieldset disabled={saving} className="min-w-0 space-y-6 p-5 xl:max-h-[calc(100dvh-360px)] xl:overflow-y-auto">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-bold text-gray-900 dark:text-white">{activeId ? "Voucher details" : "Make their stay official"}</h2><p className="mt-1 text-xs text-gray-500">Fill in the details. Your preview updates as you type.</p></div>{activeId && <button type="button" onClick={reset} className="text-xs font-semibold text-amber-700 dark:text-amber-400">+ Start new</button>}</div>
            {section("Guest & booking", ["guestName", "contactNumber", "invoiceNo", "bookingDate", "propertyName", "maxPeople", "checkIn", "checkOut"])}
            {section("Payment details", ["totalPrice", "advance", "remaining", "security"])}
            <section className="space-y-3">
              <h3 className="border-b border-gray-100 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:border-gray-800 dark:text-amber-400">Add-ons & services</h3>
              {serviceNames.map(name => <div key={name} className="grid grid-cols-[minmax(0,1fr)_100px] items-center gap-2">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={name in selectedServices} onChange={event => setSelectedServices(current => { const next = { ...current }; if (event.target.checked) next[name] = ""; else delete next[name]; return next; })} className="accent-amber-600" />{name}</label>
                {name in selectedServices && <input aria-label={`${name} amount`} className={inputClass} placeholder="Amount" value={selectedServices[name]} onChange={event => setSelectedServices(current => ({ ...current, [name]: event.target.value }))} />}
              </div>)}
              {"Food & Catering" in selectedServices && <textarea aria-label="Catering menu items" className={inputClass} rows={3} placeholder="Menu items or catering notes" value={foodItems} onChange={event => setFoodItems(event.target.value)} />}
            </section>
            {section("Terms & team", ["extraGuestCharge", "mattressCharge", "lateCheckoutCharge", "cleaningCharge", "poolTime", "managerName", "managerContact", "staffName"])}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">Notes & additional terms</h3>
              <p className="text-xs text-gray-500">The standard terms and house rules are included automatically. Add any booking-specific instructions below.</p>
              <label className="block space-y-1 text-xs font-semibold text-gray-500"><span>Note</span><textarea className={inputClass} rows={3} maxLength={5000} value={form.note} onChange={event => update("note", event.target.value)} placeholder="Special instructions for this booking" /></label>
              <label className="block space-y-1 text-xs font-semibold text-gray-500"><span>Additional terms and conditions</span><textarea className={inputClass} rows={4} maxLength={10000} value={form.customTerms} onChange={event => update("customTerms", event.target.value)} placeholder="Enter each additional term on a new line" /></label>
            </section>
          </fieldset>
          <div className="flex flex-wrap gap-2 border-t border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950/50">
            <button type="submit" disabled={saving} className={`${buttonClass} flex-1 border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200`}><Save className="h-4 w-4" />Save draft</button>
            <button type="button" disabled={saving} onClick={() => save("generated")} className={`${buttonClass} flex-1 bg-amber-500 text-gray-950 hover:bg-amber-400`}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Save & download</button>
          </div>
        </form>
      </Tabs.Content>
      <Tabs.Content value="existing" className="space-y-4 p-5 outline-none">
        <div><h2 className="font-bold text-gray-900 dark:text-white">Your saved vouchers</h2><p className="mt-1 text-xs text-gray-500">Select a voucher to review, edit, or download.</p></div>
        <label className="relative block"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input aria-label="Search saved vouchers" className={`${inputClass} pl-9`} placeholder="Search guest, property or invoice…" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <div className="space-y-2 xl:max-h-[calc(100dvh-440px)] xl:overflow-y-auto">
          {loading ? <p className="py-8 text-center text-sm text-gray-500">Loading vouchers…</p> : filteredVouchers.length === 0 ? <div className="rounded-xl border border-dashed border-gray-200 px-4 py-10 text-center dark:border-gray-700"><FilePlus2 className="mx-auto mb-3 h-8 w-8 text-amber-500" /><p className="text-sm font-medium">{search ? "No matching vouchers" : "Your first voucher starts here"}</p><p className="mt-1 text-xs text-gray-500">{search ? "Try another guest name or invoice number." : "Create a voucher and save it to find it here."}</p>{!search && <button type="button" onClick={reset} className="mt-4 text-sm font-semibold text-amber-700 dark:text-amber-400">Create a voucher →</button>}</div> : filteredVouchers.map(voucher => <button type="button" disabled={saving} key={voucher._id} onClick={() => loadVoucher(voucher)} className={`w-full min-w-0 rounded-xl border p-4 text-left transition hover:border-amber-400 disabled:opacity-50 ${activeId === voucher._id ? "border-amber-400 bg-amber-50 dark:bg-amber-950/20" : "border-gray-200 dark:border-gray-800"}`}>
            <div className="flex items-start justify-between gap-2"><span className="min-w-0 truncate text-sm font-bold">{voucher.guestName}</span><span className="shrink-0 rounded-md bg-gray-100 px-2 py-1 text-[10px] font-bold uppercase text-gray-600 dark:bg-gray-800 dark:text-gray-300">{voucher.status}</span></div><p className="mt-1 truncate text-xs text-gray-500">{voucher.propertyName}</p><p className="mt-3 text-xs font-medium text-amber-700 dark:text-amber-400">{voucher.invoiceNo || "No invoice number"} · Open voucher →</p>
          </button>)}
        </div>
        <button type="button" disabled={loading} onClick={async () => { setLoading(true); try { await loadVouchers(); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load vouchers"); } finally { setLoading(false); } }} className="text-xs font-semibold text-gray-500">Refresh list</button>
      </Tabs.Content>
      {message && <p role="status" className="border-t border-gray-100 px-5 py-3 text-sm text-amber-800 dark:border-gray-800 dark:text-amber-300">{message}</p>}
    </Tabs.Root>

    <section className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800"><div><h2 className="flex items-center gap-2 font-bold text-gray-900 dark:text-white"><Eye className="h-4 w-4 text-amber-600" />Voucher preview</h2><p className="mt-1 text-xs text-gray-500">A4 document · Automatically fitted to your screen</p></div>{activeId && <button type="button" disabled={saving} onClick={downloadPdf} className={`${buttonClass} border border-gray-200 text-gray-700 hover:border-amber-400 dark:border-gray-700 dark:text-gray-200`}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Download</button>}</div>
      <div className="min-w-0 bg-[#eeece6] p-3 sm:p-5 dark:bg-gray-950/50"><VoucherDocument form={form} addons={addons} /></div>
    </section>
  </div>;
}
