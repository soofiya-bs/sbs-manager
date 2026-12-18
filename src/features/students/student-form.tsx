"use client";

import { useActionState } from "react";

import { Checkbox, Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import type { Tables } from "@/lib/supabase/database.types";
import { humanize } from "@/lib/utils";

import { SKILL_LEVELS, STUDENT_STATUSES } from "./schemas";

type StudentDefaults = Partial<Tables<"students">>;
type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const fresherValue = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "");

function useStudentForm(action: Action, student?: StudentDefaults) {
  const [state, formAction] = useActionState(action, initialActionState);
  const v = (name: keyof StudentDefaults, echoed?: string) => echoed ?? (student?.[name] as string | null) ?? "";
  return { state, formAction, v };
}

/** Admin: add a student with contact details. The student fills in the rest. */
export function NewStudentForm({
  action,
  student,
  leadId,
}: {
  action: Action;
  student?: StudentDefaults;
  leadId?: string;
}) {
  const { state, formAction, v } = useStudentForm(action, student);
  return (
    <form action={formAction} className="space-y-5">
      {leadId && <input type="hidden" name="lead_id" value={leadId} />}
      <ContactFields state={state} v={v} withEmail />
      <Checkbox
        name="send_invite"
        defaultChecked={state.values?.send_invite !== undefined ? state.values.send_invite === "on" : true}
        label={
          <>
            <span className="text-ink font-medium">Invite them to the student portal now</span>
            <span className="text-muted block text-xs">
              They get an email to set a password, then fill in their background, current work and goal.
            </span>
          </>
        }
      />
      <FormMessage state={state} />
      <SubmitButton>Create student</SubmitButton>
    </form>
  );
}

/** Admin: correct any detail and set the status. */
export function StudentForm({ action, student }: { action: Action; student?: StudentDefaults }) {
  const { state, formAction, v } = useStudentForm(action, student);
  return (
    <form action={formAction} className="space-y-8">
      <fieldset className="space-y-4">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Contact</legend>
        <ContactFields state={state} v={v} withEmail />
      </fieldset>
      <BackgroundFields state={state} v={v} student={student} audience="admin" />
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
      <FormMessage state={state} />
      <SubmitButton>Save changes</SubmitButton>
    </form>
  );
}

/** Student: their own basic details. */
export function MyProfileForm({
  action,
  student,
  fresherLocked,
}: {
  action: Action;
  student: StudentDefaults;
  fresherLocked: boolean;
}) {
  const { state, formAction, v } = useStudentForm(action, student);
  return (
    <form action={formAction} className="space-y-8">
      <fieldset className="space-y-4">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">About you</legend>
        <ContactFields state={state} v={v} />
      </fieldset>
      <BackgroundFields state={state} v={v} student={student} audience="student" fresherLocked={fresherLocked} />
      <FormMessage state={state} />
      <SubmitButton>{student.profile_completed_at ? "Save profile" : "Save and continue"}</SubmitButton>
    </form>
  );
}

/** Admin or the student's reviewer: SBS's evaluation. */
export function AssessmentForm({ action, student }: { action: Action; student: StudentDefaults }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <Field label="Assessed level" name="assessed_level" state={state}>
        {(p) => (
          <Select {...p} defaultValue={p.defaultValue ?? student.assessed_level ?? ""}>
            <option value="">Not assessed yet</option>
            {SKILL_LEVELS.map((l) => (
              <option key={l} value={l}>
                {humanize(l)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field
        label="Our understanding"
        name="assessment_notes"
        state={state}
        hint="Strengths, gaps and how to mentor them. Not shown to the student."
      >
        {(p) => (
          <Textarea {...p} rows={5} defaultValue={p.defaultValue ?? student.assessment_notes ?? ""} maxLength={5000} />
        )}
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Save assessment</SubmitButton>
    </form>
  );
}

type FieldsProps = {
  state: ActionState;
  v: (name: keyof StudentDefaults, echoed?: string) => string;
};

function ContactFields({ state, v, withEmail }: FieldsProps & { withEmail?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" name="full_name" state={state} required>
        {(p) => <Input {...p} defaultValue={v("full_name", p.defaultValue)} required maxLength={120} />}
      </Field>
      {withEmail && (
        <Field label="Email" name="email" state={state} required hint="Used for the student's portal login.">
          {(p) => <Input {...p} type="email" defaultValue={v("email", p.defaultValue)} required />}
        </Field>
      )}
      <Field label="Phone" name="phone" state={state}>
        {(p) => <Input {...p} type="tel" defaultValue={v("phone", p.defaultValue)} />}
      </Field>
      <Field label="City" name="city" state={state}>
        {(p) => <Input {...p} defaultValue={v("city", p.defaultValue)} maxLength={80} />}
      </Field>
    </div>
  );
}

function BackgroundFields({
  state,
  v,
  student,
  audience,
  fresherLocked,
}: FieldsProps & { student?: StudentDefaults; audience: "admin" | "student"; fresherLocked?: boolean }) {
  const self = audience === "student";
  return (
    <>
      <fieldset className="space-y-4">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">
          {self ? "Your background" : "Background — where they come from"}
        </legend>
        <Field
          label={self ? "Are you a fresher?" : "Fresher?"}
          name="is_fresher"
          state={state}
          required={self}
          hint={
            fresherLocked
              ? "Set at your orientation. Contact SBS to change it."
              : "A fresher has never explored or worked in any tech stack. Freshers cannot join Gen AI."
          }
        >
          {(p) =>
            fresherLocked ? (
              <>
                <input type="hidden" name="is_fresher" value={fresherValue(student?.is_fresher)} />
                <Input id={p.id} value={student?.is_fresher ? "Yes" : "No"} disabled readOnly />
              </>
            ) : (
              <Select {...p} defaultValue={p.defaultValue ?? fresherValue(student?.is_fresher)} required={self}>
                <option value="" disabled={self}>
                  {self ? "Select…" : "Not answered yet"}
                </option>
                <option value="yes">Yes — no prior tech exposure</option>
                <option value="no">No — has explored or worked in a tech stack</option>
              </Select>
            )
          }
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
        <legend className="text-brand-800 mb-2 text-sm font-semibold">
          {self ? "Now & your goal" : "Now & goal — where they are going"}
        </legend>
        <Field
          label={self ? "What are you doing now?" : "What they are doing now"}
          name="current_activity"
          state={state}
        >
          {(p) => <Textarea {...p} defaultValue={v("current_activity", p.defaultValue)} maxLength={2000} />}
        </Field>
        <Field
          label={self ? "Your goal" : "Goal"}
          name="goal"
          state={state}
          required={self}
          hint={self ? "What do you want to be able to do after the mentorship?" : undefined}
        >
          {(p) => <Textarea {...p} defaultValue={v("goal", p.defaultValue)} required={self} maxLength={2000} />}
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
    </>
  );
}
