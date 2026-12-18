import { z } from "zod";

import { Constants } from "@/lib/supabase/database.types";
import { optionalEmail, optionalIsoDate, optionalPhone, optionalText, requiredText } from "@/lib/validation";

/** Lead temperature, in the order shown in filters and forms. */
export const LEAD_STATUSES = [
  "cold",
  "unqualified",
  "warm",
  "hot",
  "future",
  "junk",
] as const satisfies readonly (typeof Constants.public.Enums.lead_status)[number][];

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_HINTS: Record<LeadStatus, string> = {
  cold: "Not interested right now",
  unqualified: "Not assessed yet",
  warm: "Interested, still deciding",
  hot: "Ready to join",
  future: "Interested later, e.g. after exams",
  junk: "Spam or invalid enquiry",
};

/** Dashboard tile colour for each status (junk has none: it is not worked). */
export const LEAD_STATUS_TILES = {
  hot: "rose",
  warm: "indigo",
  cold: "sky",
  unqualified: "cyan",
  future: "amber",
} as const satisfies Partial<Record<LeadStatus, "sky" | "cyan" | "indigo" | "rose" | "amber">>;

export const leadSchema = z
  .object({
    full_name: requiredText(120, "Name"),
    phone: optionalPhone,
    email: optionalEmail,
    source: optionalText(80),
    interested_track: optionalText(40),
    status: z.enum(LEAD_STATUSES).default("unqualified"),
    next_follow_up_on: optionalIsoDate,
    details: optionalText(5000),
  })
  .refine((v) => v.email || v.phone, { path: ["phone"], error: "Add a mobile number or an email." });

export type LeadInput = z.infer<typeof leadSchema>;
