import { z } from "zod";

import { parseDuration } from "@/lib/duration";
import { todayIst } from "@/lib/dates";
import { Constants } from "@/lib/supabase/database.types";
import { isValidVpa } from "@/lib/upi";
import { isoDate, optionalIsoDate, optionalText, requiredText, optionalRupees, tagList, uuid } from "@/lib/validation";

const E = Constants.public.Enums;

export const employeeSchema = z
  .object({
    employment_type: z.enum(E.employment_type, { error: "Choose the type of engagement." }),
    designation: optionalText(80),
    skills: tagList(30, 40),
    location: optionalText(120),
    joined_on: optionalIsoDate,
    pay_type: z
      .union([z.enum(E.pay_type), z.literal("")])
      .optional()
      .transform((v) => (v ? v : null)),
    pay_rate_paise: optionalRupees,
    upi_id: optionalText(255).refine((v) => !v || isValidVpa(v), { error: "Enter a valid UPI ID, e.g. name@okaxis." }),
    notes: optionalText(2000),
  })
  .refine((e) => (e.pay_type === null) === (e.pay_rate_paise === null), {
    path: ["pay_rate_paise"],
    error: "Give both the pay basis and the rate, or neither.",
  });

export const workLogSchema = z.object({
  work_date: isoDate.refine((d) => d <= todayIst(), { error: "The date cannot be in the future." }),
  duration: z.string().transform((v, ctx) => {
    const minutes = parseDuration(v);
    if (minutes === null || minutes < 5 || minutes > 960) {
      ctx.addIssue({ code: "custom", message: "Enter time like 2, 1.5, 1:30 or 45m (up to 16 hours)." });
      return z.NEVER;
    }
    return minutes;
  }),
  project_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(uuid.nullable()),
  summary: requiredText(2000, "What you worked on"),
});

export const leaveSchema = z
  .object({
    leave_type: z.enum(E.leave_type, { error: "Choose the type of leave." }),
    start_on: isoDate,
    end_on: isoDate,
    reason: optionalText(1000),
  })
  .refine((l) => l.end_on >= l.start_on, { path: ["end_on"], error: "The last day must be on or after the first." });

export const leaveReviewSchema = z
  .object({
    decision: z.enum(["approve", "reject"], { error: "Choose approve or reject." }),
    review_note: optionalText(1000),
  })
  .refine((v) => v.decision === "approve" || v.review_note, {
    path: ["review_note"],
    error: "Give a reason for the employee.",
  });
