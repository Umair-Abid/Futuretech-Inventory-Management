import nodemailer from "nodemailer";
import { ENV } from "../config/env";

export async function sendMail(opts: { to: string; subject: string; html: string }) {
  const { HOST, PORT, USER, PASS, FROM } = ENV.SMTP;

  // If SMTP is not configured, log email in dev.
  if (!HOST || !PORT || !USER || !PASS) {
    // eslint-disable-next-line no-console
    console.log("[mail][DEV-FALLBACK]", { to: opts.to, subject: opts.subject, html: opts.html });
    return;
  }

  const transporter = nodemailer.createTransport({
    host: HOST,
    port: PORT,
    secure: PORT === 465,
    auth: { user: USER, pass: PASS },
  });

  await transporter.sendMail({
    from: FROM,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });
}
