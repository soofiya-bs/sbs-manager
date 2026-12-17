"use client";

import { useActionState, useState } from "react";

import { Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { paiseToRupeesInput } from "@/lib/money";
import { Constants, type Tables } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

import { EMPLOYMENT_LABELS, LEAVE_TYPE_LABELS, PAY_TYPE_LABELS } from "../projects/labels";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;
const E = Constants.public.Enums;

export function EmployeeForm({ action, employee }: { action: Action; employee: Tables<"employees"> | null }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Engagement" name="employment_type" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? employee?.employment_type ?? "freelancer"}>
              {E.employment_type.map((t) => (
                <option key={t} value={t}>
                  {EMPLOYMENT_LABELS[t]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Designation" name="designation" state={state}>
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? employee?.designation ?? ""}
              placeholder="e.g. AI engineer"
              maxLength={80}
            />
          )}
        </Field>
        <Field label="Pay basis" name="pay_type" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? employee?.pay_type ?? ""}>
              <option value="">Not set</option>
              {E.pay_type.map((t) => (
                <option key={t} value={t}>
                  {PAY_TYPE_LABELS[t].replace(/^per /, "Per ")}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Rate (₹)" name="pay_rate_paise" state={state}>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? paiseToRupeesInput(employee?.pay_rate_paise)}
            />
          )}
        </Field>
        <Field label="UPI ID" name="upi_id" state={state} hint="Used when paying them">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? employee?.upi_id ?? ""} placeholder="name@okaxis" />}
        </Field>
        <Field label="Joined on" name="joined_on" state={state}>
          {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? employee?.joined_on ?? ""} />}
        </Field>
        <Field label="Location" name="location" state={state}>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? employee?.location ?? ""} maxLength={120} />}
        </Field>
        <Field label="Skills" name="skills" state={state} hint="Comma separated">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? employee?.skills.join(", ") ?? ""} />}
        </Field>
        <Field label="Notes" name="notes" state={state} className="sm:col-span-2" hint="The employee can see these too">
          {(p) => <Textarea {...p} defaultValue={p.defaultValue ?? employee?.notes ?? ""} maxLength={2000} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Save details</SubmitButton>
    </form>
  );
}

export function WorkLogForm({
  action,
  projects,
  today,
}: {
  action: Action;
  projects: { id: string; name: string }[];
  today: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[10rem_8rem_1fr]">
        <Field label="Date" name="work_date" state={state} required>
          {(p) => <Input {...p} type="date" max={today} defaultValue={p.defaultValue ?? today} required />}
        </Field>
        <Field label="Time" name="duration" state={state} required hint="2, 1.5, 1:30 or 45m">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? ""} placeholder="2" required />}
        </Field>
        <Field label="Project" name="project_id" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? ""}>
              <option value="">General / no project</option>
              {projects.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="What did you work on?" name="summary" state={state} required className="sm:col-span-3">
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              defaultValue={p.defaultValue ?? ""}
              placeholder="Done today, blockers, plan for tomorrow"
              required
              maxLength={2000}
            />
          )}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Log work</SubmitButton>
    </form>
  );
}

export function LeaveForm({ action, today }: { action: Action; today: string }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Type" name="leave_type" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? "casual"}>
              {E.leave_type.map((t) => (
                <option key={t} value={t}>
                  {LEAVE_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="First day" name="start_on" state={state} required>
          {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? today} required />}
        </Field>
        <Field label="Last day" name="end_on" state={state} required>
          {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? today} required />}
        </Field>
        <Field label="Reason (optional)" name="reason" state={state} className="sm:col-span-3">
          {(p) => <Textarea {...p} rows={2} defaultValue={p.defaultValue ?? ""} maxLength={1000} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Request leave</SubmitButton>
    </form>
  );
}

export function LeaveReviewForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialActionState);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <fieldset className="flex gap-1">
        <legend className="sr-only">Decision</legend>
        {(["approve", "reject"] as const).map((d) => (
          <label
            key={d}
            className={cn(
              "cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset",
              decision === d
                ? d === "approve"
                  ? "bg-emerald-50 text-emerald-800 ring-emerald-300"
                  : "bg-rose-50 text-rose-800 ring-rose-300"
                : "ring-line bg-white",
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
      {decision === "reject" && (
        <Field label="Reason" name="review_note" state={state} required className="min-w-48 flex-1">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? ""} required maxLength={1000} className="h-8" />}
        </Field>
      )}
      <SubmitButton size="sm" variant={decision === "reject" ? "danger" : "primary"}>
        Save
      </SubmitButton>
      <div className="w-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
