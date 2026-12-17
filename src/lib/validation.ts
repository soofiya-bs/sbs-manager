import { z } from "zod";

import { istLocalToIso } from "@/lib/dates";
import { rupeesToPaise } from "@/lib/money";

/** Reusable Zod field builders for FormData input (all values arrive as strings). */

export const requiredText = (max: number, label = "This field") =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, { error: `${label} is required.` })
    .max(max, { error: `${label} must be at most ${max} characters.` });

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Must be at most ${max} characters.` })
    .optional()
    .transform((v) => (v ? v : null));

export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.email({ error: "Enter a valid email." }).nullable());

export const requiredEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email." }));

export const optionalPhone = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(
    z
      .string()
      .regex(/^\+?[0-9 ()-]{7,20}$/, { error: "Enter a valid phone number." })
      .nullable(),
  );

export const optionalHttpsUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(
    z
      .url({ protocol: /^https$/, error: "Enter a full https:// link." })
      .max(500)
      .nullable(),
  );

export const uuid = z.uuid({ error: "Invalid reference." });

export const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("")])
  .optional()
  .transform((v) => v === "on" || v === "true");

/** Rupee amount typed by a user -> integer paise. */
export const rupees = (opts: { min?: number; label?: string; maxPaise?: number } = {}) =>
  z
    .string()
    .trim()
    .min(1, { error: `${opts.label ?? "Amount"} is required.` })
    .transform((v, ctx) => {
      const paise = rupeesToPaise(v);
      if (paise === null) {
        ctx.addIssue({ code: "custom", message: "Enter an amount like 1500 or 1500.50." });
        return z.NEVER;
      }
      if (paise < (opts.min ?? 0) * 100) {
        ctx.addIssue({ code: "custom", message: `Amount must be at least ₹${opts.min ?? 0}.` });
        return z.NEVER;
      }
      if (paise > (opts.maxPaise ?? 100_000_000)) {
        ctx.addIssue({ code: "custom", message: "Amount is too large." });
        return z.NEVER;
      }
      return paise;
    });

/** Optional rupee amount -> integer paise or null. */
export const optionalRupees = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const paise = rupeesToPaise(v);
    if (paise === null || paise < 100 || paise > 100_000_000) {
      ctx.addIssue({ code: "custom", message: "Enter an amount like 800 or 30000." });
      return z.NEVER;
    }
    return paise;
  });

/** `<input type="datetime-local">` value in IST -> ISO string. */
export const istDateTime = z
  .string()
  .trim()
  .min(1, { error: "Date and time are required." })
  .transform((v, ctx) => {
    const iso = istLocalToIso(v);
    if (!iso) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
      return z.NEVER;
    }
    return iso;
  });

export const isoDate = z.iso.date({ error: "Enter a valid date." });

export const optionalIsoDate = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.iso.date({ error: "Enter a valid date." }).nullable());

/** Comma or newline separated list -> unique trimmed array. */
export const tagList = (maxItems: number, maxLength = 60) =>
  z
    .string()
    .optional()
    .transform((v) =>
      Array.from(
        new Set(
          (v ?? "")
            .split(/[,\n]/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ),
    )
    .pipe(z.array(z.string().max(maxLength)).max(maxItems, { error: `At most ${maxItems} items.` }));
