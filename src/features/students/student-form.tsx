"use client";

import { useActionState } from "react";

import { Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import type { Tables } from "@/lib/supabase/database.types";
import { humanize } from "@/lib/utils";

import { STUDENT_STATUSES } from "./schemas";

type StudentDefaults = Partial<Tables<"students">>;

export function StudentForm({
  action,
  student,
  leadId,
  mode,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  student?: StudentDefaults;
  leadId?: string;
  mode: "create" | "edit";
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const v = (name: keyof StudentDefaults, echoed?: string) => echoed ?? (student?.[name] as string | null) ?? "";

  return (
    <form action={formAction} className="space-y-8">
      {leadId && <input type="hidden" name="lead_id" value={leadId} />}

      <fieldset className="space-y-4">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Contact</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="full_name" state={state} required>
            {(p) => <Input {...p} defaultValue={v("full_name", p.defaultValue)} required maxLength={120} />}
          </Field>
          <Field label="Email" name="email" state={state} required hint="Used for the student's portal login.">
            {(p) => <Input {...p} type="email" defaultValue={v("email", p.defaultValue)} required />}
          </Field>
          <Field label="Phone" name="phone" state={state}>
            {(p) => <Input {...p} type="tel" defaultValue={v("phone", p.defaultValue)} />}
          </Field>
          <Field label="City" name="city" state={state}>
            {(p) => <Input {...p} defaultValue={v("city", p.defaultValue)} maxLength={80} />}
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Background — where they come from</legend>
        <Field
          label="Fresher?"
          name="is_fresher"
          state={state}
          required
          hint="A fresher has never explored or worked in any tech stack. Freshers cannot join Gen AI."
        >
          {(p) => (
            <Select
              {...p}
              defaultValue={
                p.defaultValue ?? (student?.is_fresher === undefined ? "" : student.is_fresher ? "yes" : "no")
              }
              required
            >
              <option value="" disabled>
                Select…
              </option>
              <option value="yes">Yes — no prior tech exposure</option>
              <option value="no">No — has explored or worked in a stack</option>
            </Select>
          )}
        </Field>
        <Field label="Education" name="education" state={state}>
          {(p) => <Textarea {...p} defaultValue={v("education", p.defaultValue)} maxLength={2000} />}
        </Field>
        <Field label="Past experience & projects" name="past_experience" state={state}>
          {(p) => <Textarea {...p} rows={4} defaultValue={v("past_experience", p.defaultValue)} maxLength={5000} />}
        </Field>
        <Field label="Skills" name="skills" state={state} hint="Comma separated, e.g. Python, SQL, React">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? (student?.skills ?? []).join(", ")} />}
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Now & goal — where they are going</legend>
        <Field label="What they are doing now" name="current_activity" state={state}>
          {(p) => <Textarea {...p} defaultValue={v("current_activity", p.defaultValue)} maxLength={2000} />}
        </Field>
        <Field label="Goal" name="goal" state={state} required>
          {(p) => <Textarea {...p} defaultValue={v("goal", p.defaultValue)} required maxLength={2000} />}
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Links</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="GitHub" name="github_url" state={state}>
            {(p) => (
              <Input
                {...p}
                type="url"
                placeholder="https://github.com/…"
                defaultValue={v("github_url", p.defaultValue)}
              />
            )}
          </Field>
          <Field label="LinkedIn" name="linkedin_url" state={state}>
            {(p) => (
              <Input
                {...p}
                type="url"
                placeholder="https://linkedin.com/in/…"
                defaultValue={v("linkedin_url", p.defaultValue)}
              />
            )}
          </Field>
          <Field label="Portfolio" name="portfolio_url" state={state}>
            {(p) => (
              <Input {...p} type="url" placeholder="https://…" defaultValue={v("portfolio_url", p.defaultValue)} />
            )}
          </Field>
        </div>
      </fieldset>

      {mode === "edit" && (
        <Field label="Status" name="status" state={state} className="max-w-xs">
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? student?.status ?? "orientation_pending"}>
              {STUDENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      <FormMessage state={state} />
      <SubmitButton>{mode === "create" ? "Create student" : "Save changes"}</SubmitButton>
    </form>
  );
}
