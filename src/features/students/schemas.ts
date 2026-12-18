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

const fresherAnswer = z
  .enum(["yes", "no"], { error: "Choose whether the student is a fresher." })
  .transform((v) => v === "yes");

/** Background, present and goal. Filled in by the student. */
const background = {
  education: optionalText(2000),
  past_experience: optionalText(5000),
  current_activity: optionalText(2000),
  skills: tagList(50),
  github_url: optionalHttpsUrl,
  linkedin_url: optionalHttpsUrl,
  portfolio_url: optionalHttpsUrl,
};

/** What a student submits about themselves. Email is their login and stays fixed. */
export const studentDetailsSchema = z.object({
  full_name: requiredText(120, "Name"),
  phone: optionalPhone,
  city: optionalText(80),
  is_fresher: z.enum(["yes", "no"], { error: "Tell us whether you are a fresher." }).transform((v) => v === "yes"),
  goal: requiredText(2000, "Goal"),
  ...background,
});

/** Admin adds a student with contact details; the student fills in the rest. */
export const createStudentSchema = z.object({
  full_name: requiredText(120, "Name"),
  email: requiredEmail,
  phone: optionalPhone,
  city: optionalText(80),
  send_invite: checkbox,
  lead_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
});

/** Admin correction of any field. Goal and fresher status may still be unanswered. */
export const studentUpdateSchema = z.object({
  full_name: requiredText(120, "Name"),
  email: requiredEmail,
  phone: optionalPhone,
  city: optionalText(80),
  is_fresher: z
    .union([z.literal(""), fresherAnswer])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  goal: optionalText(2000),
  ...background,
  status: z.enum(STUDENT_STATUSES),
});

/** SBS's evaluation: set by an admin or the student's reviewer. */
export const assessmentSchema = z.object({
  assessed_level: z
    .union([z.literal(""), z.enum(SKILL_LEVELS)])
    .optional()
    .transform((v) => (v ? v : null)),
  assessment_notes: optionalText(5000),
});

export const portalAccessSchema = z.object({ send_invite: checkbox });
