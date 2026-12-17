import type { Enums } from "@/lib/supabase/database.types";

export const SERVICE_LABELS: Record<Enums<"project_service">, string> = {
  web_development: "Web development",
  software_development: "Software development",
  ai_application: "AI application",
  custom_agent: "Custom agent",
  other: "Other",
};

export const PROJECT_STATUS_LABELS: Record<Enums<"project_status">, string> = {
  proposed: "Proposed",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const TASK_STATUS_LABELS: Record<Enums<"task_status">, string> = {
  todo: "To do",
  in_progress: "In progress",
  review: "In review",
  done: "Done",
};

export const PRIORITY_LABELS: Record<Enums<"task_priority">, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const PRIORITY_TONES = { low: "slate", medium: "blue", high: "amber", urgent: "red" } as const;

export const EMPLOYMENT_LABELS: Record<Enums<"employment_type">, string> = {
  freelancer: "Freelancer",
  part_time: "Part-time",
  full_time: "Full-time",
};

export const PAY_TYPE_LABELS: Record<Enums<"pay_type">, string> = {
  hourly: "per hour",
  monthly: "per month",
  per_project: "per project",
};

export const LEAVE_TYPE_LABELS: Record<Enums<"leave_type">, string> = {
  casual: "Casual",
  sick: "Sick",
  unpaid: "Unpaid",
  other: "Other",
};
