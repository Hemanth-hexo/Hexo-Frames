import { NextRequest, NextResponse, after } from "next/server";
import { isValidEmail, notifyNewRequest } from "@/lib/mailer";
import { createRequest, isRateLimited } from "@/lib/requestsStore";

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(request: NextRequest) {
  let body: { name?: string; email?: string; message?: string; company?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Honeypot — real visitors never fill this in (it's hidden); pretend success to bots.
  if (body.company) return NextResponse.json({ ok: true });

  const name = clip(body.name, 120);
  const email = clip(body.email, 200);
  const message = clip(body.message, 4000);

  if (!name || !email || !message) {
    return NextResponse.json({ error: "Name, email, and message are required" }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "That doesn't look like a valid email" }, { status: 400 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  try {
    if (await isRateLimited(ip)) {
      return NextResponse.json({ error: "Too many messages — try again later, or DM me on Instagram." }, { status: 429 });
    }
    const saved = await createRequest({ kind: "message", name, email, details: message });
    after(() => notifyNewRequest(saved, `${request.nextUrl.origin}/admin/requests?id=${saved.id}`));
  } catch (error) {
    console.error("Saving contact message failed:", error);
    return NextResponse.json({ error: "Couldn't send that right now — DM me on Instagram instead." }, { status: 503 });
  }

  return NextResponse.json({ ok: true });
}
