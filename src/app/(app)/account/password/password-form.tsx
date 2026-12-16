"use client";

import { useActionState } from "react";

import { Field, FormMessage, Input, SubmitButton } from "@/components/ui/form";
import { initialActionState } from "@/lib/action-state";

import { updatePassword } from "../../../(auth)/actions";

export function PasswordForm() {
  const [state, action] = useActionState(updatePassword, initialActionState);
  return (
    <form action={action} className="space-y-4">
      <Field
        label="New password"
        name="password"
        state={state}
        hint="At least 10 characters with upper and lower case letters and a number."
        required
      >
        {(p) => <Input {...p} type="password" autoComplete="new-password" required minLength={10} />}
      </Field>
      <Field label="Confirm password" name="confirm" state={state} required>
        {(p) => <Input {...p} type="password" autoComplete="new-password" required />}
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Update password</SubmitButton>
    </form>
  );
}
