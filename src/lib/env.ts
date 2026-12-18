import "server-only";

import { z } from "zod";

/**
 * Server environment, validated once at startup. Importing this module from
 * client code fails the build (`server-only`), so secrets cannot leak.
 */
/** Unset and empty variables both mean "not configured". */
const optional = <T extends z.ZodType>(type: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), type.optional());

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),

  // Email (Google Workspace SMTP in production, Mailpit locally). Without
  // SMTP_HOST, notifications stay in the app and the outbox waits.
  SMTP_HOST: optional(z.string().min(1)),
  SMTP_PORT: optional(z.coerce.number().int().min(1).max(65535)),
  SMTP_USER: optional(z.string().min(1)),
  SMTP_PASSWORD: optional(z.string().min(1)),
  MAIL_FROM: optional(z.string().min(3)),

  // Razorpay. Without all three, the Pay online button is hidden.
  RAZORPAY_KEY_ID: optional(z.string().regex(/^rzp_(test|live)_[A-Za-z0-9]+$/, "must look like rzp_test_…")),
  RAZORPAY_KEY_SECRET: optional(z.string().min(10)),
  RAZORPAY_WEBHOOK_SECRET: optional(z.string().min(10)),

  // Shared secret for the scheduled job endpoint (/api/cron/notifications).
  CRON_SECRET: optional(z.string().min(32, "use at least 32 random characters")),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}\nSee .env.example.`);
}

export const env = parsed.data;

export const mailConfigured = Boolean(env.SMTP_HOST && env.MAIL_FROM);
export const razorpayConfigured = Boolean(
  env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET,
);
