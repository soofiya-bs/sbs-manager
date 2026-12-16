"use client";

import { useActionState, useMemo, useState } from "react";

import { Checkbox, Field, FormMessage, Input, Select, SubmitButton } from "@/components/ui/form";
import { Table, Td, Th } from "@/components/ui/primitives";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { formatINR, paiseToRupeesInput } from "@/lib/money";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export function ReviewerSettingsForm({
  action,
  reviewer,
}: {
  action: Action;
  reviewer: { is_external: boolean; hourly_rate_paise: number; expertise: string[]; is_active: boolean };
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Hourly rate (₹)" name="hourly_rate_paise" state={state} required>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? paiseToRupeesInput(reviewer.hourly_rate_paise)}
              required
            />
          )}
        </Field>
        <Field label="Expertise" name="expertise" state={state} hint="Comma separated">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? reviewer.expertise.join(", ")} />}
        </Field>
      </div>
      <Checkbox name="is_external" defaultChecked={reviewer.is_external} label="External reviewer (earns per review)" />
      <Checkbox name="is_active" defaultChecked={reviewer.is_active} label="Active (can be assigned reviews)" />
      <FormMessage state={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

type Earning = { id: string; label: string; amount_paise: number; date: string };

export function PayoutForm({ action, earnings, today }: { action: Action; earnings: Earning[]; today: string }) {
  const [state, formAction] = useActionState(action, initialActionState);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(earnings.map((e) => e.id)));
  const total = useMemo(
    () => earnings.filter((e) => selected.has(e.id)).reduce((t, e) => t + e.amount_paise, 0),
    [earnings, selected],
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <form action={formAction} className="space-y-4">
      <Table>
        <thead>
          <tr>
            <Th className="w-10">
              <span className="sr-only">Select</span>
            </Th>
            <Th>Review</Th>
            <Th>Date</Th>
            <Th className="text-right">Amount</Th>
          </tr>
        </thead>
        <tbody>
          {earnings.map((e) => (
            <tr key={e.id}>
              <Td>
                <input
                  type="checkbox"
                  name="earning_ids"
                  value={e.id}
                  checked={selected.has(e.id)}
                  onChange={() => toggle(e.id)}
                  aria-label={`Include ${e.label}`}
                  className="accent-brand-700 size-4"
                />
              </Td>
              <Td>{e.label}</Td>
              <Td>{e.date}</Td>
              <Td className="text-right">{formatINR(e.amount_paise)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Method" name="method" state={state} required>
          {(p) => (
            <Select {...p} defaultValue="upi">
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank transfer</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </Select>
          )}
        </Field>
        <Field label="Paid on" name="paid_on" state={state} required>
          {(p) => <Input {...p} type="date" max={today} defaultValue={today} required />}
        </Field>
        <Field label="Reference / UTR" name="reference" state={state}>
          {(p) => <Input {...p} maxLength={100} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton disabled={selected.size === 0}>Record payout of {formatINR(total)}</SubmitButton>
    </form>
  );
}
