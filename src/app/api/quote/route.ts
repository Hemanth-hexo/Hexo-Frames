import { NextRequest, NextResponse, after } from "next/server";
import { isValidEmail, notifyNewRequest } from "@/lib/mailer";
import { createRequest, isRateLimited } from "@/lib/requestsStore";
import { estimateQuote, formatINR } from "@/data/services";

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

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  try {
    if (await isRateLimited(ip)) {
      return NextResponse.json({ error: "Too many requests — try again later, or DM me on Instagram." }, { status: 429 });
    }
    const saved = await createRequest({
      kind: "booking",
      name,
      brand: brand || undefined,
      email,
      phone: phone || undefined,
      instagram: instagram || undefined,
      serviceId: estimate.service.id,
      serviceTitle: estimate.service.title,
      date: date || undefined,
      timing: timing || undefined,
      location: location || undefined,
      budget: budget || undefined,
      references: references || undefined,
      details: details || undefined,
      items: estimate.lines,
      total: estimate.total,
      totalMax: estimate.totalMax,
    });
    // Email alert runs after the response is sent, so the visitor never waits on Gmail.
    after(() => notifyNewRequest(saved, `${request.nextUrl.origin}/admin/requests?id=${saved.id}`));
  } catch (error) {
    console.error("Saving booking request failed:", error);
    return NextResponse.json(
      { error: "Couldn't send that right now — DM me on Instagram instead and paste your details." },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, total: estimate.total == null ? null : formatINR(estimate.total) });
}
