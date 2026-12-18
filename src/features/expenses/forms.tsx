"use client";

import { useActionState, useState } from "react";

import { Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { paiseToRupeesInput } from "@/lib/money";
import { RECEIPT_ACCEPT } from "@/lib/receipt-file";
import type { Tables } from "@/lib/supabase/database.types";
import { cn, humanize } from "@/lib/utils";

import { MANUAL_PAYMENT_METHODS } from "../payments/describe";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;
type Category = Pick<Tables<"expense_categories">, "id" | "name" | "is_active">;
type Expense = Partial<Tables<"expenses">>;

export function ExpenseForm({
  action,
  categories,
  expense,
  today,
  receiptRequired,
  submitLabel,
  defaults,
}: {
  action: Action;
  categories: Category[];
  expense?: Expense;
  today: string;
  receiptRequired: boolean;
  submitLabel: string;
  /** Prefill for a new expense, e.g. travel for a client visit. */
  defaults?: { title: string; category_id: string; spent_on: string; client_visit_id: string; visitLabel: string };
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const hasReceipt = Boolean(expense?.receipt_path);
  // Keep inactive categories selectable only when an existing expense already uses them.
  const options = categories.filter((c) => c.is_active || c.id === expense?.category_id);

  return (
    <form action={formAction} className="space-y-5">
      {(defaults?.client_visit_id ?? expense?.client_visit_id) && (
        <input
          type="hidden"
          name="client_visit_id"
          value={defaults?.client_visit_id ?? expense?.client_visit_id ?? ""}
        />
      )}
      {defaults && (
        <p className="bg-brand-50 text-brand-800 rounded-2xl px-4 py-2 text-sm">Linked to {defaults.visitLabel}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What was it for?" name="title" state={state} required className="sm:col-span-2">
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? expense?.title ?? defaults?.title ?? ""}
              placeholder="e.g. Cab to client office"
              required
              maxLength={120}
            />
          )}
        </Field>
        <Field label="Category" name="category_id" state={state} required>
          {(p) => (
            <Select
              {...p}
              defaultValue={p.defaultValue ?? expense?.category_id ?? defaults?.category_id ?? ""}
              required
            >
              <option value="" disabled>
                Select…
              </option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Amount (₹)" name="amount_paise" state={state} required>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? (expense?.amount_paise ? paiseToRupeesInput(expense.amount_paise) : "")}
              placeholder="0.00"
              required
            />
          )}
        </Field>
        <Field label="Date spent" name="spent_on" state={state} required>
          {(p) => (
            <Input
              {...p}
              type="date"
              max={today}
              defaultValue={p.defaultValue ?? expense?.spent_on ?? defaults?.spent_on ?? today}
              required
            />
          )}
        </Field>
        <Field label="Paid with" name="payment_method" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? expense?.payment_method ?? ""}>
              <option value="">Not specified</option>
              {MANUAL_PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m === "upi" ? "UPI" : humanize(m)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Vendor" name="vendor" state={state} hint="Shop, company or service paid">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? expense?.vendor ?? ""} maxLength={120} />}
        </Field>
        <Field
          label={hasReceipt ? "Replace receipt" : "Receipt"}
          name="receipt"
          state={state}
          required={receiptRequired && !hasReceipt}
          hint={
            state.status === "error" && !state.fieldErrors?.receipt
              ? "Choose the file again before resubmitting."
              : "PDF, PNG, JPG or WebP · up to 5 MB"
          }
        >
          {(p) => (
            <Input
              {...p}
              defaultValue={undefined} // file inputs cannot be pre-filled
              type="file"
              accept={RECEIPT_ACCEPT}
              required={receiptRequired && !hasReceipt}
              className="file:bg-brand-50 file:text-brand-800 py-1.5 file:mr-3 file:rounded-full file:border-0 file:px-3 file:py-1 file:text-sm file:font-medium"
            />
          )}
        </Field>
        <Field label="Notes" name="notes" state={state} className="sm:col-span-2">
          {(p) => <Textarea {...p} rows={3} defaultValue={p.defaultValue ?? expense?.notes ?? ""} maxLength={2000} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Uploading…">{submitLabel}</SubmitButton>
    </form>
  );
}

export function ReviewClaimForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialActionState);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");

  return (
    <form action={formAction} className="space-y-4" onReset={() => setDecision("approve")}>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Decision</legend>
        {(["approve", "reject"] as const).map((d) => (
          <label
            key={d}
            className={cn(
              "cursor-pointer rounded-2xl px-4 py-3 text-center text-sm font-semibold ring-1 transition-colors ring-inset",
              decision === d
                ? d === "approve"
                  ? "bg-emerald-50 text-emerald-800 ring-emerald-300"
                  : "bg-rose-50 text-rose-800 ring-rose-300"
                : "text-ink ring-line bg-white",
            )}
          >
            <input
              type="radio"
              name="decision"
              value={d}
              checked={decision === d}
              onChange={() => setDecision(d)}
              className="sr-only"
            />
            {d === "approve" ? "Approve" : "Reject"}
          </label>
        ))}
      </fieldset>
      <Field
        label={decision === "reject" ? "Reason (shared with the claimant)" : "Note (optional)"}
        name="review_note"
        state={state}
        required={decision === "reject"}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            defaultValue={p.defaultValue ?? ""}
            required={decision === "reject"}
            maxLength={1000}
          />
        )}
      </Field>
      <FormMessage state={state} />
      <SubmitButton variant={decision === "reject" ? "danger" : "primary"}>
        {decision === "approve" ? "Approve claim" : "Reject claim"}
      </SubmitButton>
    </form>
  );
}

export function ReimburseForm({ action, today }: { action: Action; today: string }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Paid on" name="reimbursed_on" state={state} required>
          {(p) => <Input {...p} type="date" max={today} defaultValue={p.defaultValue ?? today} required />}
        </Field>
        <Field label="UTR / reference" name="reimbursement_ref" state={state}>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? ""} maxLength={100} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Mark as reimbursed</SubmitButton>
    </form>
  );
}
