"use client";

import { useActionState } from "react";

import { Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";

export function RecordPaymentForm({
  action,
  today,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  today: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Method" name="method" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? "upi"} required>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank transfer</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </Select>
          )}
        </Field>
        <Field label="Paid on" name="paid_on" state={state} required>
          {(p) => <Input {...p} type="date" max={today} defaultValue={p.defaultValue ?? today} required />}
        </Field>
      </div>
      <Field
        label="UTR / reference"
        name="transaction_ref"
        state={state}
        hint="From the student's UPI app or bank statement."
      >
        {(p) => <Input {...p} maxLength={100} autoComplete="off" />}
      </Field>
      <Field label="Notes" name="notes" state={state}>
        {(p) => <Textarea {...p} rows={2} maxLength={2000} />}
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Mark as paid</SubmitButton>
    </form>
  );
}
