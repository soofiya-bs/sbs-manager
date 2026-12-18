import { z } from "zod";

import { Constants } from "@/lib/supabase/database.types";
import { optionalEmail, optionalIsoDate, optionalPhone, optionalText, requiredText } from "@/lib/validation";

/** Pipeline order shown in filters and forms (not the database enum order). */
export const LEAD_STATUSES = [
  "new",
  "contacted",
  "converted",
  "orientation_booked",
  "lost",
] as const satisfies readonly (typeof Constants.public.Enums.lead_status)[number][];

export const leadSchema = z
  .object({
    full_name: requiredText(120, "Name"),
    email: optionalEmail,
    phone: optionalPhone,
    source: optionalText(80),
    interested_track: optionalText(40),
    status: z.enum(LEAD_STATUSES).default("new"),
    next_follow_up_on: optionalIsoDate,
    notes: optionalText(5000),
  })
  .refine((v) => v.email || v.phone, { path: ["email"], error: "Add an email or a phone number." });

export type LeadInput = z.infer<typeof leadSchema>;
