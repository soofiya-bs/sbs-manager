import { z } from "zod";

import { Constants } from "@/lib/supabase/database.types";
import { checkbox, istDateTime, optionalHttpsUrl, optionalText, requiredText, rupees } from "@/lib/validation";

export const SKILL_LEVELS = Constants.public.Enums.skill_level;
export const SESSION_STATUSES = Constants.public.Enums.session_status;
export const MODULE_STATUSES = Constants.public.Enums.module_status;
export const REVIEW_OUTCOMES = Constants.public.Enums.review_outcome;

export const scheduleOrientationSchema = z.object({
  scheduled_at: istDateTime,
  fee_paise: rupees({ label: "Fee" }),
  meeting_url: optionalHttpsUrl,
  notes: optionalText(5000),
});

export const completeOrientationSchema = z.object({
  level: z.enum(SKILL_LEVELS, { error: "Choose the assessed level." }),
  notes: optionalText(5000),
});

export const enrollSchema = z
  .object({
    track_id: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/, { error: "Choose a track." }),
    fresher_override: checkbox,
    override_reason: optionalText(1000),
  })
  .refine((v) => !v.fresher_override || v.override_reason, {
    path: ["override_reason"],
    error: "Give a reason for the override.",
  });

export const endEnrollmentSchema = z.object({
  status: z.enum(["completed", "dropped"]),
});

export type Resource = { label: string; url: string };

/** "Label | https://link" per line (label optional). Only http(s) links are accepted. */
export const resourcesField = z
  .string()
  .optional()
  .transform((raw, ctx): Resource[] => {
    const lines = (raw ?? "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 30) {
      ctx.addIssue({ code: "custom", message: "At most 30 resources." });
      return z.NEVER;
    }
    const resources: Resource[] = [];
    for (const line of lines) {
      const [first, ...rest] = line.split("|");
      const url = (rest.length ? rest.join("|") : first)!.trim();
      const label = (rest.length ? first : url)!.trim().slice(0, 200);
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
        resources.push({ label, url: parsed.toString() });
      } catch {
        ctx.addIssue({ code: "custom", message: `Not a valid link: ${url.slice(0, 60)}` });
        return z.NEVER;
      }
    }
    return resources;
  });

export function resourcesToText(resources: unknown): string {
  if (!Array.isArray(resources)) return "";
  return resources
    .filter((r): r is Resource => typeof r?.url === "string")
    .map((r) => (r.label && r.label !== r.url ? `${r.label} | ${r.url}` : r.url))
    .join("\n");
}

export const moduleSchema = z.object({
  week_number: z.coerce.number().int().min(1).max(104),
  title: requiredText(200, "Title"),
  objectives: optionalText(5000),
  resources: resourcesField,
  deliverables: optionalText(5000),
});

export const moduleUpdateSchema = moduleSchema.extend({
  status: z.enum(MODULE_STATUSES),
});

export const scheduleReviewSchema = z.object({
  week_number: z.coerce.number().int().min(1).max(104),
  reviewer_id: z.uuid({ error: "Choose a reviewer." }),
  scheduled_at: istDateTime,
  duration_minutes: z.coerce.number().int().min(15).max(240),
  price_paise: rupees({ label: "Price" }),
  meeting_url: optionalHttpsUrl,
});

export const rescheduleReviewSchema = z.object({
  reviewer_id: z.uuid({ error: "Choose a reviewer." }),
  scheduled_at: istDateTime,
  duration_minutes: z.coerce.number().int().min(15).max(240),
  price_paise: rupees({ label: "Price" }),
  meeting_url: optionalHttpsUrl,
});

export const scorecardSchema = z.object({
  outcome: z.enum(REVIEW_OUTCOMES, { error: "Choose pass or repeat." }),
  concept_clarity: z.coerce.number().int().min(1).max(5),
  implementation: z.coerce.number().int().min(1).max(5),
  problem_solving: z.coerce.number().int().min(1).max(5),
  communication: z.coerce.number().int().min(1).max(5),
  summary: requiredText(5000, "Summary"),
  strengths: optionalText(5000),
  improvements: optionalText(5000),
  visible_to_student: checkbox,
});
