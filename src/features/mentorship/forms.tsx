"use client";

import { useActionState, useState } from "react";

import { Checkbox, Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { isoToIstLocal } from "@/lib/dates";
import { paiseToRupeesInput } from "@/lib/money";
import { humanize } from "@/lib/utils";

import { MODULE_STATUSES, SKILL_LEVELS } from "./schemas";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** Resets uncontrolled inputs after a successful submit by remounting the form. */
function useResettingAction(action: Action, reset = true) {
  const [key, setKey] = useState(0);
  const [state, formAction] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await action(prev, fd);
    if (reset && result.status === "success") setKey((k) => k + 1);
    return result;
  }, initialActionState);
  return { key, state, formAction };
}

export function ScheduleOrientationForm({ action, defaultFeePaise }: { action: Action; defaultFeePaise: number }) {
  const { key, state, formAction } = useResettingAction(action);
  return (
    <form key={key} action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date & time (IST)" name="scheduled_at" state={state} required>
          {(p) => <Input {...p} type="datetime-local" required />}
        </Field>
        <Field label="Fee (₹)" name="fee_paise" state={state} required hint="Set 0 to waive the fee.">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? paiseToRupeesInput(defaultFeePaise)}
              required
            />
          )}
        </Field>
      </div>
      <Field label="Meeting link" name="meeting_url" state={state}>
        {(p) => <Input {...p} type="url" placeholder="https://meet.google.com/…" />}
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Schedule orientation</SubmitButton>
    </form>
  );
}

export function CompleteOrientationForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <Field label="Assessed level" name="level" state={state} required hint="Reviewers see this on every review.">
        {(p) => (
          <Select {...p} defaultValue={p.defaultValue ?? ""} required>
            <option value="" disabled>
              Select…
            </option>
            {SKILL_LEVELS.map((l) => (
              <option key={l} value={l}>
                {humanize(l)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Orientation notes" name="notes" state={state} hint="Strengths, gaps, learning style, availability.">
        {(p) => <Textarea {...p} rows={4} maxLength={5000} />}
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Complete orientation</SubmitButton>
    </form>
  );
}

export function EnrollForm({
  action,
  tracks,
  isFresher,
  submitLabel,
}: {
  action: Action;
  tracks: { id: string; name: string; allows_freshers: boolean }[];
  isFresher: boolean;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const [trackId, setTrackId] = useState("");
  const blocked = isFresher && tracks.find((t) => t.id === trackId)?.allows_freshers === false;

  return (
    // React resets the form after each submission; keep the fresher warning in sync.
    <form action={formAction} onReset={() => setTrackId("")} className="space-y-4">
      <Field label="Track" name="track_id" state={state} required>
        {(p) => (
          <Select {...p} defaultValue="" onChange={(e) => setTrackId(e.target.value)} required>
            <option value="" disabled>
              Select a track…
            </option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {!t.allows_freshers ? " (not for freshers)" : ""}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {blocked && (
        <div className="space-y-3 rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
          <p className="text-sm text-amber-800">This student is a fresher. This track is not offered to freshers.</p>
          <Checkbox name="fresher_override" label="Override as admin" />
          <Field label="Override reason" name="override_reason" state={state}>
            {(p) => <Input {...p} maxLength={1000} />}
          </Field>
        </div>
      )}
      <FormMessage state={state} />
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}

export function EndEnrollmentForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form
      action={formAction}
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        if (!window.confirm("Close this enrollment?")) e.preventDefault();
      }}
    >
      <Field label="Close enrollment as" name="status" state={state}>
        {(p) => (
          <Select {...p} defaultValue="completed" className="w-40">
            <option value="completed">Completed</option>
            <option value="dropped">Dropped</option>
          </Select>
        )}
      </Field>
      <SubmitButton variant="secondary">Close</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

type ModuleDefaults = {
  week_number?: number;
  title?: string;
  objectives?: string | null;
  resourcesText?: string;
  deliverables?: string | null;
  status?: string;
};

export function ModuleForm({
  action,
  module,
  nextWeek,
  mode,
}: {
  action: Action;
  module?: ModuleDefaults;
  nextWeek?: number;
  mode: "create" | "edit";
}) {
  const { key, state, formAction } = useResettingAction(action, mode === "create");

  return (
    <form key={key} action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
        <Field label="Week" name="week_number" state={state} required>
          {(p) => (
            <Input
              {...p}
              type="number"
              min={1}
              max={104}
              defaultValue={p.defaultValue ?? String(module?.week_number ?? nextWeek ?? 1)}
              required
            />
          )}
        </Field>
        <Field label="Title" name="title" state={state} required>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? module?.title ?? ""} required maxLength={200} />}
        </Field>
      </div>
      <Field
        label="Objectives"
        name="objectives"
        state={state}
        hint="What the student should be able to do by the end of the week."
      >
        {(p) => <Textarea {...p} rows={3} defaultValue={p.defaultValue ?? module?.objectives ?? ""} maxLength={5000} />}
      </Field>
      <Field label="Resources" name="resources" state={state} hint="One per line: Label | https://link">
        {(p) => (
          <Textarea
            {...p}
            rows={4}
            defaultValue={p.defaultValue ?? module?.resourcesText ?? ""}
            className="font-mono text-xs"
          />
        )}
      </Field>
      <Field label="Deliverables for review" name="deliverables" state={state}>
        {(p) => (
          <Textarea {...p} rows={3} defaultValue={p.defaultValue ?? module?.deliverables ?? ""} maxLength={5000} />
        )}
      </Field>
      {mode === "edit" && (
        <Field label="Status" name="status" state={state} className="max-w-xs">
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? module?.status ?? "not_started"}>
              {MODULE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <FormMessage state={state} />
      <SubmitButton>{mode === "create" ? "Add to roadmap" : "Save module"}</SubmitButton>
    </form>
  );
}

type ReviewerOption = { id: string; name: string; rate: string };

export function ReviewForm({
  action,
  reviewers,
  weeks,
  defaults,
  mode,
}: {
  action: Action;
  reviewers: ReviewerOption[];
  weeks?: number[];
  defaults?: {
    week_number?: number;
    reviewer_id?: string;
    scheduled_at?: string;
    duration_minutes?: number;
    price_paise?: number;
    meeting_url?: string | null;
  };
  mode: "create" | "edit";
}) {
  const { key, state, formAction } = useResettingAction(action, mode === "create");

  return (
    <form key={key} action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {mode === "create" && (
          <Field label="Week" name="week_number" state={state} required>
            {(p) => (
              <Select {...p} defaultValue={p.defaultValue ?? String(defaults?.week_number ?? weeks?.[0] ?? 1)} required>
                {(weeks?.length ? weeks : [1]).map((w) => (
                  <option key={w} value={w}>
                    Week {w}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Reviewer" name="reviewer_id" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? defaults?.reviewer_id ?? ""} required>
              <option value="" disabled>
                Select…
              </option>
              {reviewers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.rate})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Date & time (IST)" name="scheduled_at" state={state} required>
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              defaultValue={p.defaultValue ?? isoToIstLocal(defaults?.scheduled_at)}
              required
            />
          )}
        </Field>
        <Field label="Duration (minutes)" name="duration_minutes" state={state} required>
          {(p) => (
            <Input
              {...p}
              type="number"
              min={15}
              max={240}
              step={15}
              defaultValue={p.defaultValue ?? String(defaults?.duration_minutes ?? 60)}
              required
            />
          )}
        </Field>
        <Field
          label="Price to student (₹)"
          name="price_paise"
          state={state}
          required
          hint="Typically ₹500–₹2,000 by topic and week."
        >
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? paiseToRupeesInput(defaults?.price_paise)}
              required
            />
          )}
        </Field>
        <Field label="Meeting link" name="meeting_url" state={state}>
          {(p) => (
            <Input
              {...p}
              type="url"
              placeholder="https://…"
              defaultValue={p.defaultValue ?? defaults?.meeting_url ?? ""}
            />
          )}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>{mode === "create" ? "Schedule review" : "Save changes"}</SubmitButton>
    </form>
  );
}

const CRITERIA = [
  { name: "concept_clarity", label: "Concept clarity" },
  { name: "implementation", label: "Implementation" },
  { name: "problem_solving", label: "Problem solving" },
  { name: "communication", label: "Communication" },
] as const;

export function ScorecardForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-5">
      <fieldset>
        <legend className="text-ink mb-2 text-sm font-medium">Scores (1 = weak, 5 = excellent)</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {CRITERIA.map((c) => (
            <Field key={c.name} label={c.label} name={c.name} state={state} required>
              {(p) => (
                <Select {...p} defaultValue={p.defaultValue ?? ""} required>
                  <option value="" disabled>
                    Score…
                  </option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ))}
        </div>
      </fieldset>
      <Field label="Summary" name="summary" state={state} required>
        {(p) => <Textarea {...p} rows={3} required maxLength={5000} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Strengths" name="strengths" state={state}>
          {(p) => <Textarea {...p} rows={3} maxLength={5000} />}
        </Field>
        <Field label="To improve" name="improvements" state={state}>
          {(p) => <Textarea {...p} rows={3} maxLength={5000} />}
        </Field>
      </div>
      <Field
        label="Outcome"
        name="outcome"
        state={state}
        required
        hint="Repeat means the student redoes this week and pays for the next review."
      >
        {(p) => (
          <Select {...p} defaultValue={p.defaultValue ?? ""} required className="max-w-xs">
            <option value="" disabled>
              Select…
            </option>
            <option value="pass">Pass — move to next week</option>
            <option value="repeat">Repeat this week</option>
          </Select>
        )}
      </Field>
      <Checkbox name="visible_to_student" defaultChecked label="Share this feedback with the student" />
      <FormMessage state={state} />
      <SubmitButton pendingText="Submitting…">Submit scorecard</SubmitButton>
    </form>
  );
}
