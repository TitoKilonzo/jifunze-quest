import nodemailer from "nodemailer";
import { env, webOrigins } from "../../config/env";

export function isSmtpConfigured() {
  return env.SMTP_HOST.length > 0;
}

function createTransporter() {
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const resetUrl = new URL("/auth/reset-password", webOrigins[0]);
  resetUrl.searchParams.set("token", token);
  await createTransporter().sendMail({
    from: env.SMTP_FROM,
    to: email,
    subject: "Reset your Jifunze Quest password",
    text: `Use this link to reset your password. It expires in 30 minutes:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use this link to reset your password. It expires in 30 minutes:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}

/** B-02: alert administrator mailbox when a public contact inquiry is submitted. */
export async function sendContactNotificationEmail(input: { name: string; phone: string; message: string }) {
  if (!isSmtpConfigured()) return;
  const recipient = env.ADMIN_CONTACT_EMAIL || (env.SMTP_FROM !== "no-reply@localhost" ? env.SMTP_FROM : "");
  if (!recipient) return;

  await createTransporter().sendMail({
    from: env.SMTP_FROM,
    to: recipient,
    subject: `Jifunze Quest inquiry from ${input.name}`,
    text: `New contact message received:\n\nName: ${input.name}\nPhone: ${input.phone}\n\nMessage:\n${input.message}`,
    html: `<p><strong>New contact message received</strong></p><p><strong>Name:</strong> ${escapeHtml(input.name)}<br/><strong>Phone:</strong> ${escapeHtml(input.phone)}</p><p>${escapeHtml(input.message).replaceAll("\n", "<br/>")}</p>`,
  });
}

/** B-05 / P-04: email delivery channel for users with email alerts enabled. */
export async function sendUserNotificationEmail(input: { to: string; title: string; body: string }) {
  if (!isSmtpConfigured()) return;
  await createTransporter().sendMail({
    from: env.SMTP_FROM,
    to: input.to,
    subject: `Jifunze Quest: ${input.title}`,
    text: `${input.title}\n\n${input.body}`,
    html: `<p><strong>${escapeHtml(input.title)}</strong></p><p>${escapeHtml(input.body).replaceAll("\n", "<br/>")}</p>`,
  });
}
