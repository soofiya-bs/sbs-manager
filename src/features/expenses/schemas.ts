import { z } from "zod";

import { todayIst } from "@/lib/dates";
import { Constants } from "@/lib/supabase/database.types";
import { isoDate, optionalText, requiredText, rupees, uuid } from "@/lib/validation";

import { MANUAL_PAYMENT_METHODS } from "../payments/describe";

export const EXPENSE_STATUSES = Constants.public.Enums.expense_status;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export const expenseSchema = z.object({
  category_id: requiredText(40, "Category"),
  title: requiredText(120, "Title"),
  vendor: optionalText(120),
  amount_paise: rupees({ min: 1 }),
  spent_on: isoDate.refine((d) => d <= todayIst(), { error: "The date cannot be in the future." }),
  payment_method: z
    .union([z.enum(MANUAL_PAYMENT_METHODS), z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  notes: optionalText(2000),
  client_visit_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(uuid.nullable()),
});

export const reviewSchema = z
  .object({
    decision: z.enum(["approve", "reject"], { error: "Choose approve or reject." }),
    review_note: optionalText(1000),
  })
  .refine((v) => v.decision === "approve" || v.review_note, {
    path: ["review_note"],
    error: "Give a reason so the claimant knows why.",
  });

export const reimburseSchema = z.object({
  reimbursed_on: isoDate.refine((d) => d <= todayIst(), { error: "The date cannot be in the future." }),
  reimbursement_ref: optionalText(100),
});
