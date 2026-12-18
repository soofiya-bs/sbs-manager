"use client";

import { CheckCircle2 } from "lucide-react";
import { useActionState } from "react";

import { Checkbox, FormMessage, Input, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";

type Progress = {
  student_done_at: string | null;
  submission_url: string | null;
  submission_note: string | null;
};

/** Student's own update for one roadmap week. Ids are per week so many forms can share a page. */
export function WeekProgressForm({
  moduleId,
  progress,
  action,
}: {
  moduleId: string;
  progress: Progress;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const values = state.values;
  const urlError = state.fieldErrors?.submission_url?.[0];
  const noteError = state.fieldErrors?.submission_note?.[0];
  const id = (name: string) => `week-${moduleId}-${name}`;

  return (
    <details className="group mt-3" open={state.status === "error" || undefined}>
      <summary className="text-brand-700 flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold">
        {progress.student_done_at ? (
          <>
            <CheckCircle2 className="text-success size-4" aria-hidden />
            You marked this week done · edit
          </>
        ) : (
          "Update my progress"
        )}
      </summary>
      <form action={formAction} className="@container mt-3 space-y-3">
        <Checkbox
          name="done"
          label="I've finished this week's work"
          defaultChecked={values ? values.done === "on" : Boolean(progress.student_done_at)}
        />
        <div className="space-y-1.5">
          <label htmlFor={id("url")} className="text-ink block text-sm font-medium">
            Link to your work
          </label>
          <Input
            id={id("url")}
            name="submission_url"
            type="url"
            inputMode="url"
            placeholder="https://github.com/you/project"
            defaultValue={values?.submission_url ?? progress.submission_url ?? ""}
            aria-invalid={urlError ? true : undefined}
            aria-describedby={urlError ? id("url-error") : id("url-hint")}
          />
          {urlError ? (
            <p id={id("url-error")} className="text-danger text-xs">
              {urlError}
            </p>
          ) : (
            <p id={id("url-hint")} className="text-muted text-xs">
              GitHub repo, deployed app or doc. Your reviewer sees it before the review.
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={id("note")} className="text-ink block text-sm font-medium">
            Note for your reviewer <span className="text-muted font-normal">(optional)</span>
          </label>
          <Textarea
            id={id("note")}
            name="submission_note"
            rows={2}
            maxLength={2000}
            defaultValue={values?.submission_note ?? progress.submission_note ?? ""}
            aria-invalid={noteError ? true : undefined}
          />
          {noteError && <p className="text-danger text-xs">{noteError}</p>}
        </div>
        <FormMessage state={state} />
        <SubmitButton size="sm">Save progress</SubmitButton>
      </form>
    </details>
  );
}
