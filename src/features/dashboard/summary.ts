import { z } from "zod";

const count = z.coerce.number().int().nonnegative().catch(0);

const summarySchema = z.object({
  pending_payments_count: count,
  pending_payments_paise: count,
  collected_month_paise: count,
  active_students: count,
  open_leads: count,
  leads_due: count,
  reviews_awaiting_scorecard: count,
  unpaid_reviewer_paise: count,
  claims_pending: count,
  claims_to_reimburse_paise: count,
  spent_month_paise: count,
  active_projects: count,
  leave_pending: count,
  tasks_overdue: count,
  billing_due_paise: count,
  project_income_month_paise: count,
});

export type AdminSummary = z.infer<typeof summarySchema>;

/** Validates the jsonb returned by admin_dashboard_summary(). */
export function parseSummary(raw: unknown): AdminSummary {
  return summarySchema.parse(raw && typeof raw === "object" ? raw : {});
}
