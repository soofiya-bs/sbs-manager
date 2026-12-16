"use client";

import { useActionState } from "react";

import { Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import type { Tables } from "@/lib/supabase/database.types";
import { humanize } from "@/lib/utils";

import { LEAD_STATUSES } from "./schemas";

type Lead = Partial<Tables<"leads">>;
type Track = Pick<Tables<"tracks">, "id" | "name">;

export function LeadForm({
  action,
  lead,
  tracks,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  lead?: Lead;
  tracks: Track[];
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="full_name" state={state} required>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? lead?.full_name ?? ""} required maxLength={120} />}
        </Field>
        <Field label="Source" name="source" state={state} hint="e.g. Instagram, referral, LinkedIn">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? lead?.source ?? ""} maxLength={80} />}
        </Field>
        <Field label="Email" name="email" state={state}>
          {(p) => <Input {...p} type="email" defaultValue={p.defaultValue ?? lead?.email ?? ""} />}
        </Field>
        <Field label="Phone" name="phone" state={state}>
          {(p) => <Input {...p} type="tel" defaultValue={p.defaultValue ?? lead?.phone ?? ""} />}
        </Field>
        <Field label="Interested in" name="interested_track" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? lead?.interested_track ?? ""}>
              <option value="">Not sure yet</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Status" name="status" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? lead?.status ?? "new"}>
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Next follow-up" name="next_follow_up_on" state={state}>
          {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? lead?.next_follow_up_on ?? ""} />}
        </Field>
      </div>
      <Field label="Notes" name="notes" state={state}>
        {(p) => <Textarea {...p} rows={4} defaultValue={p.defaultValue ?? lead?.notes ?? ""} maxLength={5000} />}
      </Field>
      <FormMessage state={state} />
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}
