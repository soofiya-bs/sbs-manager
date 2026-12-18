import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

import { env, mailConfigured } from "@/lib/env";

let transporter: Transporter | null = null;

/** One pooled SMTP connection set per server process. */
function getTransporter(): Transporter {
  if (!mailConfigured) throw new Error("Email is not configured.");
  if (!transporter) {
    const port = env.SMTP_PORT ?? 465;
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      // 465 is implicit TLS; 587 upgrades with STARTTLS, which we then require.
      secure: port === 465,
      requireTLS: port === 587,
      auth: env.SMTP_USER && env.SMTP_PASSWORD ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
      pool: true,
      maxConnections: 3,
      // Gmail allows a limited send rate; stay well under it.
      rateDelta: 1000,
      rateLimit: 5,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      // Message content comes from our own templates, never from files or URLs.
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  return transporter;
}

/** The address part of MAIL_FROM, used as the calendar organizer. */
export function senderAddress(): { email: string; name: string } {
  const from = env.MAIL_FROM ?? "";
  const match = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].trim() || "SBS", email: match[2].trim() };
  return { name: "SBS", email: from.trim() };
}

export type OutgoingEmail = {
  to: { email: string; name: string };
  subject: string;
  html: string;
  text: string;
  calendar?: { method: "REQUEST" | "CANCEL"; content: string };
};

export async function sendEmail(message: OutgoingEmail): Promise<void> {
  await getTransporter().sendMail({
    from: env.MAIL_FROM,
    to: { name: message.to.name, address: message.to.email },
    subject: message.subject,
    html: message.html,
    text: message.text,
    ...(message.calendar
      ? {
          icalEvent: {
            method: message.calendar.method,
            filename: message.calendar.method === "CANCEL" ? "cancel.ics" : "invite.ics",
            content: message.calendar.content,
          },
        }
      : {}),
  });
}

/** Errors are stored on the notification: keep them short and free of secrets. */
export function describeMailError(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { code?: unknown; responseCode?: unknown; message?: unknown };
    const parts = [e.code, e.responseCode].filter((p) => typeof p === "string" || typeof p === "number");
    const message = typeof e.message === "string" ? e.message : "";
    return `${parts.join(" ")} ${message}`.replace(/\s+/g, " ").trim().slice(0, 300) || "Send failed";
  }
  return "Send failed";
}
