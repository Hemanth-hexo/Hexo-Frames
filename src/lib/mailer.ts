import nodemailer from "nodemailer";

/** Gmail SMTP transport shared by the contact form and the booking form. */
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
