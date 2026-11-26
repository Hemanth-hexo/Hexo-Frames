"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ClientRequest, RequestStatus } from "@/lib/requestsStore";
import { formatINR, formatRange } from "@/data/services";

const STATUS_STYLE: Record<RequestStatus, string> = {
  new: "border-magenta text-magenta",
  contacted: "border-cyan text-cyan",
  booked: "border-amber text-amber",
  closed: "border-fg/25 text-muted",
};
const STATUS_LABEL: Record<RequestStatus, string> = { new: "New", contacted: "Contacted", booked: "Booked", closed: "Closed" };
const FILTERS: ("all" | RequestStatus)[] = ["all", "new", "contacted", "booked", "closed"];

const when = (ts: number) =>
  new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const prettyDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";
const totalText = (r: ClientRequest) =>
  r.total == null ? (r.kind === "booking" ? "Quote on request" : "") : r.totalMax && r.totalMax > r.total ? formatRange(r.total, r.totalMax) : formatINR(r.total);
/** wa.me needs digits only, with country code — assume India when a 10-digit number is given. */
const whatsapp = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
};

export default function RequestsInbox({ requests, initialId }: { requests: ClientRequest[]; initialId?: string }) {
  const [rows, setRows] = useState(requests);
  const [filter, setFilter] = useState<"all" | RequestStatus>("all");
  const [selectedId, setSelectedId] = useState<string | undefined>(
    requests.some((r) => r.id === initialId) ? initialId : undefined,
  );
  const [note, setNote] = useState(() => requests.find((r) => r.id === initialId)?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);
  const visible = filter === "all" ? rows : rows.filter((r) => r.status === filter);
  const selected = rows.find((r) => r.id === selectedId);

  function open(r: ClientRequest) {
    setSelectedId(r.id);
    setNote(r.note ?? "");
    setError(null);
  }

  async function patch(id: string, body: { status?: RequestStatus; note?: string }) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Couldn't save");
      setRows((cur) => cur.map((r) => (r.id === id ? json.request : r)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this request permanently? This can't be undone.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/requests/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Couldn't delete");
      setRows((cur) => cur.filter((r) => r.id !== id));
      setSelectedId(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="font-display text-4xl uppercase">Requests</h1>
        <button
          onClick={() => window.location.reload()}
          className="font-mono text-xs uppercase tracking-widest text-muted hover:text-cyan transition-colors"
        >
          ↻ Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 border transition-colors ${
              filter === f ? "border-fg bg-fg text-bg" : "border-fg/20 text-fg/75 hover:border-fg/50"
            }`}
          >
            {f === "all" ? "All" : STATUS_LABEL[f]} · {counts[f] ?? 0}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="text-fg/60 border border-fg/10 p-8 text-center">
          No requests yet. When someone sends a booking or a message from the site, it shows up here.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,380px)_1fr] gap-6 items-start">
          {/* List */}
          <ul className={`border border-fg/10 divide-y divide-fg/10 ${selected ? "hidden lg:block" : ""}`}>
            {visible.length === 0 && <li className="p-6 text-sm text-muted">Nothing here.</li>}
            {visible.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => open(r)}
                  className={`w-full text-left p-4 transition-colors ${
                    r.id === selectedId ? "bg-bg-raised" : "hover:bg-bg-raised/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`font-semibold truncate ${r.status === "new" ? "" : "text-fg/80"}`}>
                      {r.brand || r.name}
                    </span>
                    <span className={`shrink-0 font-mono text-[0.6rem] uppercase tracking-widest border px-1.5 py-0.5 ${STATUS_STYLE[r.status]}`}>
                      {STATUS_LABEL[r.status]}
                    </span>
                  </div>
                  <div className="text-xs text-fg/60 mt-1 truncate">
                    {r.kind === "booking" ? r.serviceTitle : "Message"}
                    {r.kind === "booking" && totalText(r) ? ` · ${totalText(r)}` : ""}
                  </div>
                  <div className="font-mono text-[0.65rem] text-muted mt-1">{when(r.createdAt)}</div>
                </button>
              </li>
            ))}
          </ul>

          {/* Detail */}
          {selected ? (
            <article className="border border-fg/10 p-6 sm:p-8">
              <button
                onClick={() => setSelectedId(undefined)}
                className="lg:hidden font-mono text-xs uppercase tracking-widest text-muted mb-5"
              >
                ← All requests
              </button>

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-muted">
                    {selected.kind === "booking" ? "Booking request" : "Message"} · {when(selected.createdAt)}
                  </span>
                  <h2 className="font-display text-3xl uppercase mt-1 leading-tight">{selected.brand || selected.name}</h2>
                  {selected.brand && <div className="text-fg/70 text-sm">{selected.name}</div>}
                </div>
                {selected.kind === "booking" && totalText(selected) && (
                  <div className="text-right">
                    <span className="font-mono text-[0.65rem] uppercase tracking-widest text-muted block">Estimate</span>
                    <span className="font-display text-3xl text-magenta">{totalText(selected)}</span>
                  </div>
                )}
              </div>

              {/* Contact */}
              <div className="flex flex-wrap gap-2 mt-6">
                <a
                  href={`mailto:${selected.email}?subject=${encodeURIComponent(`Your ${selected.serviceTitle ?? "HexoFrames"} request`)}`}
                  className="font-mono text-xs px-3 py-2 border border-fg/20 hover:border-cyan hover:text-cyan transition-colors"
                >
                  ✉ {selected.email}
                </a>
                {selected.phone && (
                  <>
                    <a href={`tel:${selected.phone}`} className="font-mono text-xs px-3 py-2 border border-fg/20 hover:border-cyan hover:text-cyan transition-colors">
                      ☎ {selected.phone}
                    </a>
                    <a
                      href={whatsapp(selected.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs px-3 py-2 border border-fg/20 hover:border-cyan hover:text-cyan transition-colors"
                    >
                      WhatsApp ↗
                    </a>
                  </>
                )}
                {selected.instagram && (
                  <a
                    href={`https://instagram.com/${selected.instagram}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs px-3 py-2 border border-fg/20 hover:border-cyan hover:text-cyan transition-colors"
                  >
                    @{selected.instagram} ↗
                  </a>
                )}
              </div>

              {/* Shoot details */}
              {selected.kind === "booking" && (
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 text-sm">
                  {[
                    ["Shoot", selected.serviceTitle],
                    ["Date", [prettyDate(selected.date), selected.timing].filter(Boolean).join(" · ")],
                    ["Location", selected.location],
                    ["Budget", selected.budget],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted">{k}</dt>
                      <dd className="mt-1">{v || "—"}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {selected.items && selected.items.length > 0 && (
                <table className="w-full mt-8 font-mono text-xs">
                  <tbody>
                    {selected.items.map((it) => (
                      <tr key={it.label} className="border-b border-fg/10">
                        <td className="py-2 pr-4">{it.label}</td>
                        <td className="py-2 text-right whitespace-nowrap">{formatRange(it.amount, it.max)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {selected.details && (
                <div className="mt-8">
                  <h3 className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-muted mb-2">
                    {selected.kind === "booking" ? "Requirement" : "Message"}
                  </h3>
                  <p className="whitespace-pre-line leading-relaxed text-fg/90">{selected.details}</p>
                </div>
              )}
              {selected.references && (
                <div className="mt-6">
                  <h3 className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-muted mb-2">References</h3>
                  <p className="break-words text-fg/90">{selected.references}</p>
                </div>
              )}

              {/* Status + actions */}
              <div className="mt-10 border-t border-fg/10 pt-6">
                <h3 className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-muted mb-3">Status</h3>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(STATUS_LABEL) as RequestStatus[]).map((s) => (
                    <button
                      key={s}
                      disabled={busy || selected.status === s}
                      onClick={() => patch(selected.id, { status: s })}
                      className={`font-mono text-xs uppercase tracking-widest px-3 py-2 border transition-colors disabled:cursor-default ${
                        selected.status === s ? `${STATUS_STYLE[s]} bg-fg/5` : "border-fg/20 text-fg/70 hover:border-fg/50"
                      }`}
                    >
                      {STATUS_LABEL[s]}
                    </button>
                  ))}
                </div>

                <label className="block mt-6">
                  <span className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-muted block mb-2">
                    Your note (only you see this)
                  </span>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Quoted ₹5,500 on WhatsApp, waiting to confirm date"
                    className="w-full bg-transparent border border-fg/20 focus:border-cyan p-3 text-sm focus:outline-none resize-y"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  <button
                    disabled={busy || note === (selected.note ?? "")}
                    onClick={() => patch(selected.id, { note })}
                    className="font-mono text-xs uppercase tracking-widest px-4 py-2.5 border border-fg/25 hover:border-cyan hover:text-cyan transition-colors disabled:opacity-40"
                  >
                    Save note
                  </button>
                  {selected.kind === "booking" && (
                    <Link
                      href={`/admin/invoice?from=${selected.id}`}
                      className="font-mono text-xs uppercase tracking-widest px-4 py-2.5 bg-magenta text-bg font-bold hover:bg-cyan transition-colors"
                    >
                      Make invoice →
                    </Link>
                  )}
                  <button
                    disabled={busy}
                    onClick={() => remove(selected.id)}
                    className="ml-auto font-mono text-xs uppercase tracking-widest text-muted hover:text-magenta transition-colors"
                  >
                    Delete
                  </button>
                </div>
                {error && <p className="font-mono text-xs text-magenta mt-3">{error}</p>}
              </div>
            </article>
          ) : (
            <p className="hidden lg:block text-fg/50 text-sm border border-dashed border-fg/15 p-10 text-center">
              Pick a request to see the details.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
