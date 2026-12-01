import nodemailer from "nodemailer";
import { env, webOrigins } from "../../config/env";

export function isSmtpConfigured() {
  return env.SMTP_HOST.length > 0;
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const resetUrl = new URL("/auth/reset-password", webOrigins[0]);
  resetUrl.searchParams.set("token", token);
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: email,
    subject: "Reset your Jifunze Quest password",
    text: `Use this link to reset your password. It expires in 30 minutes:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use this link to reset your password. It expires in 30 minutes:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}
