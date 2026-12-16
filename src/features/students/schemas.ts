import { z } from "zod";

import { Constants } from "@/lib/supabase/database.types";
import {
  checkbox,
  optionalHttpsUrl,
  optionalPhone,
  optionalText,
  requiredEmail,
  requiredText,
  tagList,
} from "@/lib/validation";

export const STUDENT_STATUSES = Constants.public.Enums.student_status;
export const SKILL_LEVELS = Constants.public.Enums.skill_level;

export const studentSchema = z.object({
  full_name: requiredText(120, "Name"),
  email: requiredEmail,
  phone: optionalPhone,
  city: optionalText(80),
  is_fresher: z
    .enum(["yes", "no"], { error: "Choose whether the student is a fresher." })
    .transform((v) => v === "yes"),
  education: optionalText(2000),
  past_experience: optionalText(5000),
  current_activity: optionalText(2000),
  goal: requiredText(2000, "Goal"),
  skills: tagList(50),
  github_url: optionalHttpsUrl,
  linkedin_url: optionalHttpsUrl,
  portfolio_url: optionalHttpsUrl,
});

export const studentUpdateSchema = studentSchema.extend({
  status: z.enum(STUDENT_STATUSES),
});

export const createStudentSchema = studentSchema.extend({
  lead_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
});

export const portalAccessSchema = z.object({ send_invite: checkbox });
