import { z } from "zod";

import { todayIst } from "@/lib/dates";
import { Constants } from "@/lib/supabase/database.types";
import {
  isoDate,
  optionalEmail,
  optionalIsoDate,
  optionalPhone,
  optionalText,
  requiredText,
  rupees,
  uuid,
} from "@/lib/validation";

const E = Constants.public.Enums;
const optionalUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(uuid.nullable());
const notFuture = (d: string) => d <= todayIst();

export const clientSchema = z.object({
  name: requiredText(120, "Name"),
  company: optionalText(120),
  email: optionalEmail,
  phone: optionalPhone,
  city: optionalText(80),
  notes: optionalText(2000),
});

export const projectSchema = z
  .object({
    name: requiredText(120, "Project name"),
    client_id: optionalUuid,
    service: z.enum(E.project_service, { error: "Choose a service." }),
    status: z.enum(E.project_status, { error: "Choose a status." }),
    description: optionalText(4000),
    start_on: optionalIsoDate,
    due_on: optionalIsoDate,
  })
  .refine((p) => !p.start_on || !p.due_on || p.due_on >= p.start_on, {
    path: ["due_on"],
    error: "The due date must be after the start date.",
  });

export const memberSchema = z.object({
  employee_id: uuid,
  role: optionalText(60),
});

export const milestoneSchema = z.object({
  title: requiredText(120, "Title"),
  description: optionalText(2000),
  due_on: optionalIsoDate,
  status: z.enum(E.milestone_status).default("planned"),
});

export const taskSchema = z.object({
  title: requiredText(160, "Title"),
  description: optionalText(4000),
  status: z.enum(E.task_status).default("todo"),
  priority: z.enum(E.task_priority).default("medium"),
  assignee_id: optionalUuid,
  milestone_id: optionalUuid,
  due_on: optionalIsoDate,
});

export const taskStatusSchema = z.enum(E.task_status);

export const billingSchema = z.object({
  title: requiredText(120, "Title"),
  amount_paise: rupees({ min: 1, maxPaise: 1_000_000_000 }),
  milestone_id: optionalUuid,
  due_on: optionalIsoDate,
  notes: optionalText(1000),
});

export const receiveSchema = z.object({
  received_on: isoDate.refine(notFuture, { error: "The date cannot be in the future." }),
  payment_method: z.enum(E.payment_method, { error: "Choose how it was paid." }),
  reference: optionalText(100),
});

export const visitSchema = z.object({
  client_id: uuid,
  project_id: optionalUuid,
  visited_on: isoDate.refine(notFuture, { error: "The date cannot be in the future." }),
  location: requiredText(200, "Location"),
  purpose: requiredText(300, "Purpose"),
  outcome: optionalText(4000),
});
