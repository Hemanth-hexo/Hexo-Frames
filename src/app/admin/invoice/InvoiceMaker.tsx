"use client";

import { useEffect, useMemo, useState } from "react";
import { services, formatINR, formatRange, CONTACT_EMAIL, INSTAGRAM_HANDLE } from "@/data/services";
import type { ClientRequest } from "@/lib/requestsStore";

interface LineItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
}

interface Business {
  name: string;
  tagline: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  upiId: string;
  bankDetails: string;
}

interface Invoice {
  number: string;
  issueDate: string;
  dueDate: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  items: LineItem[];
  discount: number;
  taxPercent: number;
  advancePaid: number;
  notes: string;
}

// Drafts and your business details live in this browser only (localStorage) —
// nothing about a client is sent anywhere or committed to the repo.
const DRAFT_KEY = "hf_invoice_draft";
const BUSINESS_KEY = "hf_invoice_business";
const COUNTER_KEY = "hf_invoice_counter";

const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const prettyDate = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

const defaultBusiness: Business = {
  name: "HexoFrames — Hemanth Sarode",
  tagline: "Photography & Videography",
  email: CONTACT_EMAIL,
  phone: "",
  address: "Bengaluru, Karnataka, India",
  gstin: "",
  upiId: "",
  bankDetails: "",
};

function invoiceNumber(n: number) {
  return `HF-${new Date().getFullYear()}-${String(n).padStart(3, "0")}`;
}

function blankInvoice(n: number): Invoice {
  const issue = today();
  return {
    number: invoiceNumber(n),
    issueDate: issue,
    dueDate: plusDays(issue, 7),
    clientName: "",
    clientCompany: "",
    clientEmail: "",
    clientPhone: "",
    clientAddress: "",
    items: [{ id: uid(), description: "", qty: 1, rate: 0 }],
    discount: 0,
    taxPercent: 0,
    advancePaid: 0,
    notes: "50% advance confirms the date. Balance due on delivery of the final gallery.",
  };
}

function invoiceFromRequest(req: ClientRequest, n: number): Invoice {
  const base = blankInvoice(n);
  const items = (req.items ?? []).map((it) => ({ id: uid(), description: it.item, qty: it.qty, rate: it.rate }));
  return {
    ...base,
    clientName: req.name,
    clientCompany: req.brand ?? "",
    clientEmail: req.email,
    clientPhone: req.phone ?? "",
    clientAddress: req.location ?? "",
    items: items.length > 0 ? items : base.items,
  };
}

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked (private window etc.) — the page still works, it just won't remember.
  }
}

const field =
  "w-full bg-transparent border-b border-fg/25 focus:border-cyan pb-1.5 text-fg placeholder:text-fg/35 font-mono text-sm focus:outline-none transition-colors";
const label = "font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted block mb-1.5";

export default function InvoiceMaker({ prefill }: { prefill?: ClientRequest | null }) {
  // Rendered client-only (see InvoiceMakerClient), so saved state can be read
  // straight from localStorage in the initializers without a hydration mismatch.
  // Work out the starting invoice once. Coming from "Make invoice" on a request
  // replaces the draft with that client's details — and takes the next invoice
  // number if the current draft was already in use.
  const [initial] = useState(() => {
    const stored = readJSON<number>(COUNTER_KEY) ?? 1;
    const draft = readJSON<Invoice>(DRAFT_KEY);
    if (!prefill) return { counter: stored, invoice: draft ?? blankInvoice(stored) };
    const draftInUse = !!draft && (!!draft.clientName || draft.items.some((i) => i.description || i.rate));
    const n = draftInUse ? stored + 1 : stored;
    return { counter: n, invoice: invoiceFromRequest(prefill, n) };
  });
  const [counter, setCounter] = useState(initial.counter);
  const [business, setBusiness] = useState<Business>(() => ({ ...defaultBusiness, ...(readJSON<Business>(BUSINESS_KEY) ?? {}) }));
  const [inv, setInv] = useState<Invoice>(initial.invoice);
  const [showBusiness, setShowBusiness] = useState(false);

  useEffect(() => writeJSON(DRAFT_KEY, inv), [inv]);
  useEffect(() => writeJSON(COUNTER_KEY, counter), [counter]);
  // Drop ?from= from the address bar so a reload doesn't overwrite your edits.
  useEffect(() => {
    if (prefill) window.history.replaceState(null, "", "/admin/invoice");
  }, [prefill]);
  useEffect(() => writeJSON(BUSINESS_KEY, business), [business]);

  const set = <K extends keyof Invoice>(key: K, value: Invoice[K]) => setInv((cur) => ({ ...cur, [key]: value }));
  const setBiz = <K extends keyof Business>(key: K, value: Business[K]) => setBusiness((cur) => ({ ...cur, [key]: value }));

  const updateItem = (id: string, patch: Partial<LineItem>) =>
    set("items", inv.items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  const removeItem = (id: string) => set("items", inv.items.filter((it) => it.id !== id));
  const addItem = (description = "", rate = 0) =>
    set("items", [...inv.items.filter((it) => it.description || it.rate), { id: uid(), description, qty: 1, rate }]);

  // Preset value format: "<serviceId>:<unitId or tierId>". A range tier is added
  // at its lower price — adjust the rate for the actual hours.
  function addPreset(value: string) {
    const [serviceId, itemId] = value.split(":");
    const s = services.find((x) => x.id === serviceId);
    if (!s) return;
    if (s.pricing.kind === "units") {
      const u = s.pricing.units.find((x) => x.id === itemId);
      if (u) addItem(u.per ? `${u.label} (per ${u.per})` : u.label, u.rate);
    } else if (s.pricing.kind === "tiers") {
      const t = s.pricing.tiers.find((x) => x.id === itemId);
      if (t) addItem(`${s.title} — ${t.label}: ${t.description}`, t.min);
    }
  }

  function newInvoice() {
    if (!confirm("Start a new invoice? The current one will be cleared from this page — print or save it as PDF first.")) return;
    const next = counter + 1;
    setCounter(next);
    writeJSON(COUNTER_KEY, next);
    setInv(blankInvoice(next));
  }

  const totals = useMemo(() => {
    const subtotal = inv.items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
    const discount = Math.min(Number(inv.discount) || 0, subtotal);
    const taxable = subtotal - discount;
    const tax = Math.round((taxable * (Number(inv.taxPercent) || 0)) / 100);
    const total = taxable + tax;
    const advance = Number(inv.advancePaid) || 0;
    return { subtotal, discount, tax, total, advance, balance: total - advance };
  }, [inv]);

  const upiLink =
    business.upiId && totals.balance > 0
      ? `upi://pay?pa=${encodeURIComponent(business.upiId)}&pn=${encodeURIComponent(business.name)}&am=${totals.balance}&cu=INR&tn=${encodeURIComponent(inv.number)}`
      : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-10 items-start">
      {/* ───────── Editor ───────── */}
      <div className="space-y-9 print:hidden">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="font-mono text-xs uppercase tracking-widest px-5 py-3 bg-magenta text-bg font-bold hover:bg-cyan transition-colors"
          >
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={newInvoice}
            className="font-mono text-xs uppercase tracking-widest px-5 py-3 border border-fg/25 hover:border-cyan hover:text-cyan transition-colors"
          >
            New invoice
          </button>
        </div>

        <section className="grid grid-cols-3 gap-4">
          <label className="col-span-3 sm:col-span-1">
            <span className={label}>Invoice no.</span>
            <input className={field} value={inv.number} onChange={(e) => set("number", e.target.value)} />
          </label>
          <label>
            <span className={label}>Issued</span>
            <input type="date" className={`${field}`} value={inv.issueDate} onChange={(e) => set("issueDate", e.target.value)} />
          </label>
          <label>
            <span className={label}>Due</span>
            <input type="date" className={`${field}`} value={inv.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </label>
        </section>

        <section>
          <h3 className="font-mono text-xs uppercase tracking-[0.25em] text-cyan mb-4">Bill to</h3>
          <div className="grid grid-cols-2 gap-4">
            <label>
              <span className={label}>Client name</span>
              <input className={field} value={inv.clientName} onChange={(e) => set("clientName", e.target.value)} />
            </label>
            <label>
              <span className={label}>Business (optional)</span>
              <input className={field} value={inv.clientCompany} onChange={(e) => set("clientCompany", e.target.value)} />
            </label>
            <label>
              <span className={label}>Email</span>
              <input className={field} value={inv.clientEmail} onChange={(e) => set("clientEmail", e.target.value)} />
            </label>
            <label>
              <span className={label}>Phone</span>
              <input className={field} value={inv.clientPhone} onChange={(e) => set("clientPhone", e.target.value)} />
            </label>
            <label className="col-span-2">
              <span className={label}>Address</span>
              <input className={field} value={inv.clientAddress} onChange={(e) => set("clientAddress", e.target.value)} />
            </label>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mono text-xs uppercase tracking-[0.25em] text-cyan">Items</h3>
            <select
              value=""
              onChange={(e) => {
                addPreset(e.target.value);
                e.target.value = "";
              }}
              className="bg-bg-raised border border-fg/20 font-mono text-xs px-2 py-1.5 text-fg/80"
            >
              <option value="">+ Add from your packages…</option>
              {services.map((s) =>
                s.pricing.kind === "units" ? (
                  <optgroup key={s.id} label={s.title}>
                    {s.pricing.units.map((u) => (
                      <option key={u.id} value={`${s.id}:${u.id}`}>
                        {u.label} — {formatINR(u.rate)}
                        {u.per ? ` / ${u.per}` : ""}
                      </option>
                    ))}
                  </optgroup>
                ) : s.pricing.kind === "tiers" ? (
                  <optgroup key={s.id} label={s.title}>
                    {s.pricing.tiers.map((t) => (
                      <option key={t.id} value={`${s.id}:${t.id}`}>
                        {t.label} — {formatRange(t.min, t.max)}
                      </option>
                    ))}
                  </optgroup>
                ) : null,
              )}
            </select>
          </div>
          <div className="space-y-4">
            {inv.items.map((it) => (
              <div key={it.id} className="grid grid-cols-[1fr_52px_90px_20px] gap-3 items-end">
                <label>
                  <span className={label}>Description</span>
                  <input className={field} value={it.description} onChange={(e) => updateItem(it.id, { description: e.target.value })} />
                </label>
                <label>
                  <span className={label}>Qty</span>
                  <input type="number" min={0} step="0.5" className={field} value={it.qty} onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) })} />
                </label>
                <label>
                  <span className={label}>Rate ₹</span>
                  <input type="number" min={0} className={field} value={it.rate} onChange={(e) => updateItem(it.id, { rate: Number(e.target.value) })} />
                </label>
                <button type="button" onClick={() => removeItem(it.id)} aria-label="Remove item" className="text-muted hover:text-magenta pb-1.5">
                  ×
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => addItem()} className="mt-4 font-mono text-xs text-cyan hover:underline">
            + Add blank line
          </button>
        </section>

        <section className="grid grid-cols-3 gap-4">
          <label>
            <span className={label}>Discount ₹</span>
            <input type="number" min={0} className={field} value={inv.discount} onChange={(e) => set("discount", Number(e.target.value))} />
          </label>
          <label>
            <span className={label}>GST %</span>
            <input type="number" min={0} max={28} className={field} value={inv.taxPercent} onChange={(e) => set("taxPercent", Number(e.target.value))} />
          </label>
          <label>
            <span className={label}>Advance paid ₹</span>
            <input type="number" min={0} className={field} value={inv.advancePaid} onChange={(e) => set("advancePaid", Number(e.target.value))} />
          </label>
        </section>

        <label className="block">
          <span className={label}>Notes & terms</span>
          <textarea rows={3} className={`${field} resize-none`} value={inv.notes} onChange={(e) => set("notes", e.target.value)} />
        </label>

        <section className="border-t border-fg/10 pt-6">
          <button type="button" onClick={() => setShowBusiness((v) => !v)} className="font-mono text-xs uppercase tracking-[0.25em] text-amber">
            {showBusiness ? "▾" : "▸"} Your details & payment info
          </button>
          {showBusiness && (
            <div className="grid grid-cols-2 gap-4 mt-5">
              <label className="col-span-2">
                <span className={label}>Business name</span>
                <input className={field} value={business.name} onChange={(e) => setBiz("name", e.target.value)} />
              </label>
              <label>
                <span className={label}>Email</span>
                <input className={field} value={business.email} onChange={(e) => setBiz("email", e.target.value)} />
              </label>
              <label>
                <span className={label}>Phone</span>
                <input className={field} value={business.phone} onChange={(e) => setBiz("phone", e.target.value)} />
              </label>
              <label className="col-span-2">
                <span className={label}>Address</span>
                <input className={field} value={business.address} onChange={(e) => setBiz("address", e.target.value)} />
              </label>
              <label>
                <span className={label}>UPI ID</span>
                <input className={field} placeholder="name@bank" value={business.upiId} onChange={(e) => setBiz("upiId", e.target.value)} />
              </label>
              <label>
                <span className={label}>GSTIN (if registered)</span>
                <input className={field} value={business.gstin} onChange={(e) => setBiz("gstin", e.target.value)} />
              </label>
              <label className="col-span-2">
                <span className={label}>Bank transfer details (optional)</span>
                <textarea
                  rows={2}
                  className={`${field} resize-none`}
                  placeholder="Account name, bank, IFSC…"
                  value={business.bankDetails}
                  onChange={(e) => setBiz("bankDetails", e.target.value)}
                />
              </label>
              <p className="col-span-2 font-mono text-[0.65rem] text-muted">Saved in this browser only — never uploaded.</p>
            </div>
          )}
        </section>
      </div>

      {/* ───────── Printable invoice ───────── */}
      <article className="invoice-paper bg-white text-neutral-900 p-8 sm:p-12 shadow-2xl print:shadow-none print:p-0 font-sans text-sm">
        <header className="flex flex-col sm:flex-row justify-between gap-6 pb-8 border-b-2 border-neutral-900">
          <div>
            <div className="font-display text-3xl tracking-wide leading-none">
              HEXO<span className="text-[#FF2E88]">FRAMES</span>
            </div>
            <div className="mt-3 text-neutral-600 leading-relaxed">
              <div className="font-semibold text-neutral-900">{business.name}</div>
              <div>{business.tagline}</div>
              {business.address && <div>{business.address}</div>}
              <div>
                {business.email}
                {business.phone && ` · ${business.phone}`}
              </div>
              <div>instagram.com/{INSTAGRAM_HANDLE}</div>
              {business.gstin && <div>GSTIN: {business.gstin}</div>}
            </div>
          </div>
          <div className="sm:text-right">
            <div className="font-display text-4xl uppercase tracking-wide">Invoice</div>
            <div className="mt-3 font-mono text-xs text-neutral-600 space-y-1">
              <div>
                No. <span className="text-neutral-900 font-bold">{inv.number}</span>
              </div>
              <div>Issued {prettyDate(inv.issueDate)}</div>
              <div>Due {prettyDate(inv.dueDate)}</div>
            </div>
          </div>
        </header>

        <section className="py-8">
          <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500 mb-2">Billed to</div>
          <div className="font-semibold text-base">{inv.clientName || "Client name"}</div>
          <div className="text-neutral-600 leading-relaxed">
            {inv.clientCompany && <div>{inv.clientCompany}</div>}
            {inv.clientAddress && <div>{inv.clientAddress}</div>}
            {(inv.clientEmail || inv.clientPhone) && <div>{[inv.clientEmail, inv.clientPhone].filter(Boolean).join(" · ")}</div>}
          </div>
        </section>

        <table className="w-full border-collapse">
          <thead>
            <tr className="font-mono text-[0.65rem] uppercase tracking-[0.15em] text-neutral-500 border-b border-neutral-300">
              <th className="text-left font-normal py-2.5">Description</th>
              <th className="text-right font-normal py-2.5 w-14">Qty</th>
              <th className="text-right font-normal py-2.5 w-28">Rate</th>
              <th className="text-right font-normal py-2.5 w-28">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items
              .filter((it) => it.description || it.rate)
              .map((it) => (
                <tr key={it.id} className="border-b border-neutral-200 align-top">
                  <td className="py-3 pr-4">{it.description || "—"}</td>
                  <td className="py-3 text-right font-mono">{it.qty}</td>
                  <td className="py-3 text-right font-mono">{formatINR(it.rate || 0)}</td>
                  <td className="py-3 text-right font-mono">{formatINR((it.qty || 0) * (it.rate || 0))}</td>
                </tr>
              ))}
          </tbody>
        </table>

        <section className="flex justify-end mt-6">
          <dl className="w-full sm:w-72 font-mono text-xs space-y-2">
            <div className="flex justify-between">
              <dt className="text-neutral-500">Subtotal</dt>
              <dd>{formatINR(totals.subtotal)}</dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-neutral-500">Discount</dt>
                <dd>− {formatINR(totals.discount)}</dd>
              </div>
            )}
            {totals.tax > 0 && (
              <div className="flex justify-between">
                <dt className="text-neutral-500">GST ({inv.taxPercent}%)</dt>
                <dd>{formatINR(totals.tax)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-neutral-300 pt-2 text-sm font-bold">
              <dt>Total</dt>
              <dd>{formatINR(totals.total)}</dd>
            </div>
            {totals.advance > 0 && (
              <div className="flex justify-between">
                <dt className="text-neutral-500">Advance received</dt>
                <dd>− {formatINR(totals.advance)}</dd>
              </div>
            )}
            <div className="flex justify-between bg-neutral-900 text-white px-3 py-2.5 mt-2 text-sm font-bold">
              <dt>Balance due</dt>
              <dd>{formatINR(totals.balance)}</dd>
            </div>
          </dl>
        </section>

        {(business.upiId || business.bankDetails || inv.notes) && (
          <footer className="mt-10 pt-6 border-t border-neutral-200 grid grid-cols-1 sm:grid-cols-2 gap-6 text-neutral-600 leading-relaxed">
            {(business.upiId || business.bankDetails) && (
              <div>
                <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500 mb-2">Payment</div>
                {business.upiId && (
                  <div>
                    UPI: <span className="font-mono text-neutral-900">{business.upiId}</span>
                    {upiLink && (
                      <a href={upiLink} className="block text-xs text-[#d01a6c] underline print:no-underline mt-0.5">
                        Tap to pay {formatINR(totals.balance)} via UPI
                      </a>
                    )}
                  </div>
                )}
                {business.bankDetails && <div className="whitespace-pre-line mt-2">{business.bankDetails}</div>}
              </div>
            )}
            {inv.notes && (
              <div>
                <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500 mb-2">Notes</div>
                <div className="whitespace-pre-line">{inv.notes}</div>
              </div>
            )}
          </footer>
        )}
        <div className="mt-10 text-center font-mono text-[0.65rem] uppercase tracking-[0.2em] text-neutral-400">Thank you for shooting with HexoFrames</div>
      </article>
    </div>
  );
}
