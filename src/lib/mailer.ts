import nodemailer from "nodemailer";
import type { ClientRequest } from "./requestsStore";
import { formatINR, formatRange } from "@/data/services";

/** Gmail SMTP transport used for new-request alerts. */
export function getTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
}

export const inboxAddress = () => process.env.CONTACT_TO_EMAIL || process.env.GMAIL_USER;

export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/**
 * A short "you have a new request" alert. The request itself is already saved
 * and visible in /admin/requests, so this is best-effort: a Gmail problem is
 * logged, never shown to the visitor, and never loses the request.
 */
export async function notifyNewRequest(req: ClientRequest, adminUrl: string): Promise<void> {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return;
  const who = req.brand ? `${req.brand} (${req.name})` : req.name;
  const what =
    req.kind === "booking"
      ? `${req.serviceTitle ?? "a shoot"}${
          req.total != null ? ` — est. ${req.totalMax && req.totalMax > req.total ? formatRange(req.total, req.totalMax) : formatINR(req.total)}` : ""
        }${req.date ? ` · ${req.date}` : ""}`
      : "a message";

  try {
    await getTransporter().sendMail({
      from: `"HexoFrames" <${process.env.GMAIL_USER}>`,
      to: inboxAddress(),
      subject: `New ${req.kind === "booking" ? "booking request" : "message"} from ${who}`,
      text: `${who} sent ${what}.\n\nOpen it in your admin: ${adminUrl}\n`,
    });
  } catch (error) {
    console.error("New-request email alert failed (request is saved):", error);
  }
}
