"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  services,
  estimateQuote,
  formatINR,
  formatRange,
  startingPrice,
  INSTAGRAM_DM_URL,
  INSTAGRAM_HANDLE,
} from "@/data/services";

const inputClass =
  "w-full bg-transparent border-b border-fg/30 focus:border-cyan pb-2 text-fg placeholder:text-fg/40 font-mono text-sm focus:outline-none transition-colors";
const labelClass = "font-mono text-[0.65rem] uppercase tracking-[0.2em] text-muted block mb-2";

interface Example {
  src: string;
  title: string;
}

export default function BookingForm({
  initialService,
  examples,
}: {
  initialService: string;
  examples: Record<string, Example[]>;
}) {
  const [serviceId, setServiceId] = useState(initialService);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [tierId, setTierId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState("");
  const [timing, setTiming] = useState("");
  const [location, setLocation] = useState("");
  const [budget, setBudget] = useState("");
  const [details, setDetails] = useState("");
  const [references, setReferences] = useState("");
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [company, setCompany] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const estimate = useMemo(() => estimateQuote(serviceId, { quantities, tierId }), [serviceId, quantities, tierId]);
  const service = estimate?.service;
  const pricing = service?.pricing;
  const activeTierId = pricing?.kind === "tiers" ? (tierId ?? pricing.tiers[0].id) : undefined;
  const totalText =
    estimate?.total == null ? null : estimate.totalMax && estimate.totalMax > estimate.total ? formatRange(estimate.total, estimate.totalMax) : formatINR(estimate.total);

  function pickService(id: string) {
    setServiceId(id);
    setQuantities({});
    setTierId(undefined);
  }

  const setQty = (id: string, qty: number) => setQuantities((cur) => ({ ...cur, [id]: Math.max(0, qty) }));
  // Functional update so fast repeated taps each count.
  const bumpQty = (id: string, delta: number) =>
    setQuantities((cur) => ({ ...cur, [id]: Math.max(0, (cur[id] ?? 0) + delta) }));

  /** A ready-to-paste message for an Instagram DM, so nobody has to retype their requirement. */
  const dmMessage = [
    `Hi Hemanth! I'd like to book: ${service?.title ?? "a shoot"}.`,
    brand && `Brand: ${brand}`,
    date && `Date: ${date}${timing ? ` (${timing})` : ""}`,
    location && `Location: ${location}`,
    ...(estimate?.lines.map((l) => `• ${l.label}`) ?? []),
    totalText && `Website estimate: ${totalText}`,
    details && `Requirement: ${details}`,
    references && `References: ${references}`,
    name && `— ${name}`,
  ]
    .filter(Boolean)
    .join("\n");

  async function followUpOnInstagram() {
    try {
      await navigator.clipboard.writeText(dmMessage);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (permissions, insecure origin) — the DM link still opens.
    }
    // `?text=` pre-fills the DM box in the Instagram app where it's supported.
    // Meta doesn't document it, so the clipboard copy above stays as the
    // fallback — if the box opens empty, the client just pastes.
    const prefilled = `${INSTAGRAM_DM_URL}?text=${encodeURIComponent(dmMessage.slice(0, 700))}`;
    window.open(prefilled, "_blank", "noopener,noreferrer");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pricing?.kind === "units" && (estimate?.lines.length ?? 0) === 0) {
      setStatus("error");
      setError("Add at least one item — how many photos or reels you need.");
      return;
    }
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, brand, email, phone, instagram, serviceId, quantities, tierId: activeTierId,
          date, timing, location, budget, details, references, company,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Something went wrong");
      setStatus("sent");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  if (status === "sent") {
    return (
      <div className="mt-14 max-w-xl border border-fg/10 bg-bg-raised p-8 sm:p-10">
        <span className="font-mono text-xs uppercase tracking-[0.25em] text-cyan">Request sent</span>
        <h2 className="font-display text-3xl sm:text-4xl uppercase mt-3">Thanks, {name.split(" ")[0] || "there"}.</h2>
        <p className="text-fg/70 mt-4 leading-relaxed">
          Your requirement is in my inbox. I&rsquo;ll reply to <span className="text-fg">{email}</span> with the final quote
          and availability, usually within a day.
        </p>
        {totalText && (
          <p className="font-mono text-sm mt-6">
            Your estimate: <span className="text-magenta font-bold">{totalText}</span>
          </p>
        )}
        <div className="mt-8 border-t border-fg/10 pt-6">
          <p className="text-fg/60 text-sm mb-4">Want a faster reply? Follow up on Instagram — your details open ready to send in the chat (and are copied, in case the box is empty).</p>
          <button
            type="button"
            onClick={followUpOnInstagram}
            className="font-mono text-xs uppercase tracking-widest px-6 py-3.5 bg-magenta text-bg font-bold hover:bg-cyan transition-colors"
          >
            Follow up on Instagram ↗
          </button>
          {copied && <p className="font-mono text-xs text-cyan mt-3">If the message box is empty, just paste — it&rsquo;s copied.</p>}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-14 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-12 lg:gap-16 items-start">
      <input
        type="text"
        value={company}
        onChange={(e) => setCompany(e.target.value)}
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />

      <div className="space-y-12">
        {/* 1. Shoot type */}
        <fieldset>
          <legend className="font-display text-2xl uppercase mb-5">
            <span className="text-magenta font-mono text-sm mr-3">01</span>Type of shoot
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {services.map((s) => (
              <label
                key={s.id}
                className={`cursor-pointer border p-4 transition-colors ${
                  serviceId === s.id ? "border-magenta bg-magenta/10" : "border-fg/15 hover:border-fg/40"
                }`}
              >
                <input type="radio" name="service" value={s.id} checked={serviceId === s.id} onChange={() => pickService(s.id)} className="sr-only" />
                <span className="font-display text-lg uppercase block leading-tight">{s.title}</span>
                <span className="font-mono text-xs text-muted">{startingPrice(s)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* 2. What you need */}
        <fieldset>
          <legend className="font-display text-2xl uppercase mb-5">
            <span className="text-magenta font-mono text-sm mr-3">02</span>What you need
          </legend>

          {pricing?.kind === "units" && (
            <div className="border border-fg/10 divide-y divide-fg/10">
              {pricing.units.map((u) => {
                const qty = quantities[u.id] ?? 0;
                return (
                  <div key={u.id} className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <span className="text-sm block">{u.label}</span>
                      <span className="font-mono text-[0.7rem] text-muted">
                        {u.note} · {formatINR(u.rate)}
                        {u.per && ` / ${u.per}`}
                      </span>
                    </div>
                    {u.required ? (
                      <span className="font-mono text-[0.65rem] uppercase tracking-widest text-amber border border-amber/40 px-2.5 py-1.5 whitespace-nowrap">
                        Included
                      </span>
                    ) : (
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => bumpQty(u.id, u.per === "photo" ? -5 : -1)}
                          className="w-8 h-8 border border-fg/25 hover:border-cyan font-mono"
                          aria-label={`Fewer ${u.label}`}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={qty || ""}
                          placeholder="0"
                          onChange={(e) => setQty(u.id, Number(e.target.value))}
                          aria-label={`${u.label} quantity`}
                          className="w-16 h-8 bg-transparent border-y border-fg/25 text-center font-mono text-sm focus:outline-none focus:border-cyan [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() => bumpQty(u.id, u.per === "photo" ? 5 : 1)}
                          className="w-8 h-8 border border-fg/25 hover:border-cyan font-mono"
                          aria-label={`More ${u.label}`}
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {pricing?.kind === "tiers" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {pricing.tiers.map((t) => (
                <label
                  key={t.id}
                  className={`cursor-pointer border p-4 transition-colors ${
                    activeTierId === t.id ? "border-cyan bg-cyan/10" : "border-fg/15 hover:border-fg/40"
                  }`}
                >
                  <input type="radio" name="tier" value={t.id} checked={activeTierId === t.id} onChange={() => setTierId(t.id)} className="sr-only" />
                  <span className="text-sm block font-semibold">{t.label}</span>
                  <span className="text-xs text-fg/60 block mt-1">{t.description}</span>
                  <span className="font-mono text-sm text-cyan block mt-2">{formatRange(t.min, t.max)}</span>
                </label>
              ))}
            </div>
          )}

          {service?.galleryCategory && (examples[service.id]?.length ?? 0) > 0 && (
            <div className="mt-6">
              <div className="flex items-baseline justify-between mb-2.5">
                <span className={labelClass}>The kind of work you&rsquo;ll get</span>
                <Link
                  href={`/gallery?category=${service.galleryCategory}`}
                  className="font-mono text-[0.65rem] uppercase tracking-widest text-muted hover:text-cyan transition-colors"
                >
                  See all →
                </Link>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {examples[service.id].map((ex) => (
                  <div key={ex.src} className="relative aspect-square overflow-hidden bg-bg-raised">
                    <Image src={ex.src} alt={ex.title} fill sizes="(max-width: 640px) 25vw, 160px" className="object-cover" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {pricing?.kind === "custom" && (
            <p className="text-fg/65 text-sm leading-relaxed border border-fg/10 p-4">
              This one is quoted per job. Describe what you need below and I&rsquo;ll send you a price.
            </p>
          )}
        </fieldset>

        {/* 3. The shoot */}
        <fieldset>
          <legend className="font-display text-2xl uppercase mb-5">
            <span className="text-magenta font-mono text-sm mr-3">03</span>The shoot
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-7">
            <label>
              <span className={labelClass}>Shoot date (if known)</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputClass} [color-scheme:dark]`} />
            </label>
            <label>
              <span className={labelClass}>Time / duration</span>
              <input type="text" placeholder="e.g. 9pm – 1am" value={timing} onChange={(e) => setTiming(e.target.value)} className={inputClass} />
            </label>
            <label>
              <span className={labelClass}>Location / venue</span>
              <input type="text" placeholder="e.g. Indiranagar, Bengaluru" value={location} onChange={(e) => setLocation(e.target.value)} className={inputClass} />
            </label>
            <label>
              <span className={labelClass}>Your budget (optional)</span>
              <input type="text" placeholder="e.g. ₹10,000" value={budget} onChange={(e) => setBudget(e.target.value)} className={inputClass} />
            </label>
          </div>

          <label className="block mt-8">
            <span className={labelClass}>Your requirement</span>
            <textarea
              rows={4}
              placeholder="What it's for, the key message, must-have shots…"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className={`${inputClass} resize-none`}
            />
          </label>
          <label className="block mt-7">
            <span className={labelClass}>Reference links (optional)</span>
            <input type="text" placeholder="Instagram posts or reels you like" value={references} onChange={(e) => setReferences(e.target.value)} className={inputClass} />
          </label>
        </fieldset>

        {/* 4. Contact */}
        <fieldset>
          <legend className="font-display text-2xl uppercase mb-5">
            <span className="text-magenta font-mono text-sm mr-3">04</span>Your details
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-7">
            <label>
              <span className={labelClass}>Name *</span>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} autoComplete="name" />
            </label>
            <label>
              <span className={labelClass}>Brand or company</span>
              <input type="text" value={brand} onChange={(e) => setBrand(e.target.value)} className={inputClass} autoComplete="organization" />
            </label>
            <label>
              <span className={labelClass}>Email *</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} autoComplete="email" />
            </label>
            <label>
              <span className={labelClass}>Phone / WhatsApp</span>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} autoComplete="tel" />
            </label>
            <label>
              <span className={labelClass}>Instagram handle</span>
              <input type="text" placeholder="@yourhandle" value={instagram} onChange={(e) => setInstagram(e.target.value)} className={inputClass} />
            </label>
          </div>
        </fieldset>
      </div>

      {/* Estimate summary */}
      <aside className="lg:sticky lg:top-28 border border-fg/10 bg-bg-raised p-7">
        <span className="font-mono text-xs uppercase tracking-[0.25em] text-amber">Your estimate</span>
        {estimate && estimate.lines.length > 0 && (
          <ul className="mt-5 space-y-3 font-mono text-xs">
            {estimate.lines.map((l) => (
              <li key={l.label} className="flex justify-between gap-4">
                <span className="text-fg/75">{l.label}</span>
                <span className="text-fg whitespace-nowrap">{formatRange(l.amount, l.max)}</span>
              </li>
            ))}
          </ul>
        )}
        {pricing?.kind === "units" && estimate?.lines.length === 0 && (
          <p className="mt-5 font-mono text-xs text-muted">
            Add photos or reels to see your total.
            {pricing.units
              .filter((u) => u.required)
              .map((u) => ` ${u.label}, ${formatINR(u.rate)}, is added to every booking.`)}
          </p>
        )}
        <div className="mt-5 pt-5 border-t border-fg/15 flex justify-between items-end gap-4">
          <span className="font-mono text-xs uppercase tracking-widest text-muted">Total</span>
          {totalText ? (
            <span className="font-display text-4xl text-magenta text-right leading-none">{totalText}</span>
          ) : (
            <span className="font-display text-2xl text-magenta uppercase">On request</span>
          )}
        </div>
        <p className="text-fg/50 text-xs mt-4 leading-relaxed">
          {estimate?.totalMax && estimate.total != null && estimate.totalMax > estimate.total
            ? "Final price depends on hours — confirmed with your quote."
            : "An estimate — I confirm the final quote for your requirements."}
        </p>

        {status === "error" && <p className="font-mono text-xs text-magenta mt-5">{error}</p>}

        <button
          type="submit"
          disabled={status === "sending"}
          className="mt-6 w-full font-mono text-xs uppercase tracking-widest px-6 py-4 bg-magenta text-bg font-bold hover:bg-cyan transition-colors disabled:opacity-50"
        >
          {status === "sending" ? "Sending…" : "Send request"}
        </button>
        <button
          type="button"
          onClick={followUpOnInstagram}
          className="mt-3 w-full font-mono text-xs uppercase tracking-widest px-6 py-3.5 border border-fg/25 text-fg/85 hover:border-cyan hover:text-cyan transition-colors"
        >
          Or send it on Instagram ↗
        </button>
        <p className="font-mono text-[0.65rem] text-muted mt-3 text-center">
          {copied ? "If the message box is empty, just paste — your details are copied." : `Opens a DM to @${INSTAGRAM_HANDLE} with your details filled in`}
        </p>
      </aside>
    </form>
  );
}
