import { z } from "zod";

import { Constants } from "@/lib/supabase/database.types";
import {
  istDateTime,
  optionalEmail,
  optionalHttpsUrl,
  optionalPhone,
  optionalText,
  requiredText,
  uuid,
} from "@/lib/validation";

export const CONSULTATION_MODES = Constants.public.Enums.consultation_mode;
export const CONSULTATION_STATUSES = Constants.public.Enums.consultation_status;
export type ConsultationMode = (typeof CONSULTATION_MODES)[number];
export type ConsultationStatus = (typeof CONSULTATION_STATUSES)[number];

export const MODE_LABELS: Record<ConsultationMode, string> = {
  online: "Online call",
  phone: "Phone call",
  in_person: "In person",
};

export const DURATIONS = [15, 30, 45, 60, 90, 120, 180] as const;

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(uuid.nullable());

/** Create/edit form. Hosts are chosen by admins; employees always host their own. */
export const consultationSchema = z
  .object({
    client_id: optionalUuid,
    project_id: optionalUuid,
    host_id: optionalUuid,
    contact_name: optionalText(120),
    contact_phone: optionalPhone,
    contact_email: optionalEmail,
    scheduled_at: istDateTime,
    duration_minutes: z.coerce
      .number({ error: "Choose a duration." })
      .int()
      .refine((n) => (DURATIONS as readonly number[]).includes(n), { error: "Choose a duration." }),
    mode: z.enum(CONSULTATION_MODES, { error: "Choose how you will meet." }),
    meeting_link: optionalHttpsUrl,
    location: optionalText(200),
    topic: requiredText(300, "Topic"),
    status: z.enum(CONSULTATION_STATUSES).default("scheduled"),
    notes: optionalText(4000),
  })
  .refine((v) => v.client_id || v.contact_name, {
    error: "Choose a client or enter the person's name.",
    path: ["contact_name"],
  })
  .refine((v) => !v.project_id || v.client_id, {
    error: "Choose the project's client first.",
    path: ["project_id"],
  })
  .transform((v) => ({
    ...v,
    // Only the field for the chosen way of meeting is kept.
    meeting_link: v.mode === "online" ? v.meeting_link : null,
    location: v.mode === "in_person" ? v.location : null,
  }));

export type ConsultationInput = z.infer<typeof consultationSchema>;
