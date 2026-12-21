import nodemailer from "nodemailer";
import type { Email } from "@/lib/auth-emails";

// Sends the site's emails (verification, password reset) from a Gmail account
// made for the site, with an app password (Neta's choice, 20.12.2026: no
// domain needed, sends to anyone, up to 500 a day).
// GMAIL_USER: the address. GMAIL_APP_PASSWORD: Google Account > Security >
// 2-Step Verification > App passwords (16 letters).
const transport = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
});

// replyTo: "השב" in the mail app answers that address (feedback: the person who wrote it).
export async function sendEmail(to: string | string[], email: Email, replyTo?: string) {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    // On the live site that is a setup mistake. Locally, print the link instead.
    if (process.env.NODE_ENV === "production") throw new Error("GMAIL_USER / GMAIL_APP_PASSWORD missing");
    console.warn(`[mail] GMAIL_USER / GMAIL_APP_PASSWORD missing. Not sent to ${to}:\n${email.text}`);
    return;
  }
  await transport.sendMail({
    from: { name: "RoleCall", address: process.env.GMAIL_USER },
    to,
    replyTo,
    subject: email.subject,
    text: email.text,
    html: email.html,
  });
}
