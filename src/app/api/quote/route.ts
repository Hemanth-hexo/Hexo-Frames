import { NextRequest, NextResponse } from "next/server";
import { getTransporter, inboxAddress, isValidEmail } from "@/lib/mailer";
import { estimateQuote, formatINR, formatRange } from "@/data/services";

interface QuoteRequest {
  name?: string;
  brand?: string;
  email?: string;
  phone?: string;
  instagram?: string;
  serviceId?: string;
  quantities?: Record<string, unknown>;
  tierId?: string;
  date?: string;
  timing?: string;
  location?: string;
  budget?: string;
  details?: string;
  references?: string;
  company?: string; // honeypot
}

const clip = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(request: NextRequest) {
  let body: QuoteRequest;
  try {
    body = (await request.json()) as QuoteRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (body.company) return NextResponse.json({ ok: true });

  const name = clip(body.name, 120);
  const brand = clip(body.brand, 120);
  const email = clip(body.email, 200);
  const phone = clip(body.phone, 40);
  const instagram = clip(body.instagram, 60).replace(/^@/, "");
  const date = clip(body.date, 40);
  const timing = clip(body.timing, 80);
  const location = clip(body.location, 200);
  const budget = clip(body.budget, 60);
  const details = clip(body.details, 4000);
  const references = clip(body.references, 1000);

  if (!name || !email) {
    return NextResponse.json({ error: "Name and email are required" }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "That doesn't look like a valid email" }, { status: 400 });
  }

  // Recompute on the server — never trust a total the browser sends.
  const quantities: Record<string, number> = {};
  if (body.quantities && typeof body.quantities === "object") {
    for (const [k, v] of Object.entries(body.quantities)) quantities[k] = Number(v) || 0;
  }
  const estimate = estimateQuote(clip(body.serviceId, 60), { quantities, tierId: clip(body.tierId, 60) || undefined });
  if (!estimate) {
    return NextResponse.json({ error: "Pick a type of shoot" }, { status: 400 });
  }
  if (estimate.service.pricing.kind === "units" && estimate.lines.length === 0) {
    return NextResponse.json({ error: "Add at least one item — how many photos or reels you need." }, { status: 400 });
  }

  const totalText =
    estimate.total == null ? "Quote on request" : formatRange(estimate.total, estimate.totalMax ?? undefined);

  const text = [
    `New booking request from ${name}${brand ? ` (${brand})` : ""}`,
    "",
    `Shoot:     ${estimate.service.title}`,
    `Date:      ${date || "not decided yet"}${timing ? ` — ${timing}` : ""}`,
    `Location:  ${location || "—"}`,
    `Budget:    ${budget || "—"}`,
    "",
    "Estimate shown to the client:",
    ...estimate.lines.map((l) => `  ${l.label.padEnd(44)} ${formatRange(l.amount, l.max)}`),
    `  ${"TOTAL".padEnd(44)} ${totalText}`,
    "",
    "Requirement:",
    details || "—",
    "",
    `References: ${references || "—"}`,
    "",
    "Contact:",
    `  Email:     ${email}`,
    `  Phone:     ${phone || "—"}`,
    `  Instagram: ${instagram ? `@${instagram} — https://instagram.com/${instagram}` : "—"}`,
    "",
    "Reply to this email to answer them directly.",
  ].join("\n");

  try {
    await getTransporter().sendMail({
      from: `"HexoFrames Bookings" <${process.env.GMAIL_USER}>`,
      to: inboxAddress(),
      replyTo: email,
      subject: `Booking request: ${estimate.service.title} — ${brand || name}${date ? ` (${date})` : ""}`,
      text,
    });
  } catch (error) {
    console.error("Quote request send failed:", error);
    return NextResponse.json(
      { error: "Couldn't send that right now — DM me on Instagram instead and paste your details." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, total: estimate.total == null ? null : formatINR(estimate.total) });
}
