"use client";

import { useActionState, useMemo, useState } from "react";

import { Checkbox, Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { Table, Td, Th } from "@/components/ui/primitives";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { formatINR, paiseToRupeesInput } from "@/lib/money";

import { REVIEWER_SLOTS, type ReviewerSlot } from "./slots";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

type Background = {
  available_slots: ReviewerSlot[];
  qualification: string | null;
  experience_years: number | null;
  companies: string | null;
  projects: string | null;
  expertise: string[];
};

/** Qualification and experience fields, shared by the add and edit forms. */
function BackgroundFields({
  state,
  reviewer,
  qualificationRequired = true,
}: {
  state: ActionState;
  reviewer?: Background;
  qualificationRequired?: boolean;
}) {
  return (
    <>
      <div className="grid gap-4 @md:grid-cols-[1fr_180px]">
        <Field label="Qualification" name="qualification" state={state} required={qualificationRequired}>
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? reviewer?.qualification ?? ""}
              placeholder="e.g. M.Tech, Computer Science"
              maxLength={200}
              required={qualificationRequired}
            />
          )}
        </Field>
        <Field label="Experience (years)" name="experience_years" state={state}>
          {(p) => (
            <Input
              {...p}
              type="number"
              min={0}
              max={60}
              step={1}
              inputMode="numeric"
              defaultValue={p.defaultValue ?? reviewer?.experience_years?.toString() ?? ""}
            />
          )}
        </Field>
      </div>
      <Field label="Companies" name="companies" state={state} hint="One per line, with their role">
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            maxLength={2000}
            defaultValue={p.defaultValue ?? reviewer?.companies ?? ""}
            placeholder={"Infosys — Senior ML engineer\nFreelance — AI consultant"}
          />
        )}
      </Field>
      <Field label="Projects" name="projects" state={state} hint="Notable projects, one per line">
        {(p) => (
          <Textarea
            {...p}
            rows={4}
            maxLength={4000}
            defaultValue={p.defaultValue ?? reviewer?.projects ?? ""}
            placeholder={"Customer-support agent for an e-commerce brand\nRAG search over legal documents"}
          />
        )}
      </Field>
      <Field label="Expertise" name="expertise" state={state} hint="Comma separated, e.g. LangGraph, RAG, MLOps">
        {(p) => <Input {...p} defaultValue={p.defaultValue ?? reviewer?.expertise.join(", ") ?? ""} />}
      </Field>
      <SlotPicker state={state} selected={reviewer?.available_slots ?? []} />
    </>
  );
}

/** Multi-select of review time slots; keeps the ticks after a failed submit. */
function SlotPicker({ state, selected }: { state: ActionState; selected: ReviewerSlot[] }) {
  const echoed = state.values ? (state.values.available_slots ?? "").split(",").filter(Boolean) : null;
  const ticked = new Set<string>(echoed ?? selected);
  const error = state.fieldErrors?.available_slots?.[0];
  return (
    <fieldset aria-describedby="slots-hint">
      <legend className="text-ink text-sm font-medium">Available slots</legend>
      <p id="slots-hint" className="text-muted mt-0.5 text-xs">
        When they can take reviews (IST). Pick all that apply.
      </p>
      <div className="mt-2 grid gap-2 @md:grid-cols-2">
        {REVIEWER_SLOTS.map((slot) => (
          <Checkbox
            // Remount when the echoed values change so defaultChecked applies after an error.
            key={`${slot.value}-${ticked.has(slot.value)}`}
            name="available_slots"
            value={slot.value}
            defaultChecked={ticked.has(slot.value)}
            label={slot.label}
            className="ring-line has-[:checked]:bg-brand-50 has-[:checked]:ring-brand-300 items-center rounded-xl bg-white px-3 py-2 ring-1"
          />
        ))}
      </div>
      {error && <p className="text-danger mt-1 text-xs">{error}</p>}
    </fieldset>
  );
}

export function NewReviewerForm({ action, defaultRatePaise }: { action: Action; defaultRatePaise: number }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="@container space-y-5">
      <div className="grid gap-4 @md:grid-cols-2">
        <Field label="Full name" name="full_name" state={state} required>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? ""} autoComplete="off" maxLength={120} required />}
        </Field>
        <Field label="Email" name="email" state={state} required hint="They get a sign-in invitation here">
          {(p) => <Input {...p} type="email" defaultValue={p.defaultValue ?? ""} autoComplete="off" required />}
        </Field>
        <Field label="Phone" name="phone" state={state} required>
          {(p) => (
            <Input {...p} type="tel" defaultValue={p.defaultValue ?? ""} placeholder="+91 98765 43210" required />
          )}
        </Field>
        <Field label="Hourly rate (₹)" name="hourly_rate_paise" state={state} required>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? paiseToRupeesInput(defaultRatePaise)}
              required
            />
          )}
        </Field>
      </div>
      <BackgroundFields state={state} />
      <FormMessage state={state} />
      <SubmitButton>Add reviewer</SubmitButton>
    </form>
  );
}

export function ReviewerSettingsForm({
  action,
  reviewer,
}: {
  action: Action;
  reviewer: Background & { is_external: boolean; hourly_rate_paise: number; is_active: boolean };
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="@container space-y-4">
      <BackgroundFields state={state} reviewer={reviewer} qualificationRequired={reviewer.is_external} />
      <div className="grid gap-4 @md:grid-cols-2">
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
