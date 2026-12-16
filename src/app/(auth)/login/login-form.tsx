"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, SubmitButton } from "@/components/ui/form";
import { Notice } from "@/components/ui/primitives";
import { initialActionState } from "@/lib/action-state";

import { requestPasswordReset, signInWithGoogle, signInWithPassword } from "../actions";

export function LoginForm({
  next,
  googleEnabled,
  initialError,
}: {
  next?: string;
  googleEnabled: boolean;
  initialError?: string;
}) {
  const [mode, setMode] = useState<"signin" | "reset">("signin");
  const [signInState, signInAction] = useActionState(signInWithPassword, initialActionState);
  const [resetState, resetAction] = useActionState(requestPasswordReset, initialActionState);

  if (mode === "reset") {
    return (
      <div className="mt-8 space-y-4">
        <form action={resetAction} className="space-y-4">
          <Field label="Email" name="email" state={resetState} required>
            {(p) => <Input {...p} type="email" autoComplete="email" required />}
          </Field>
          <FormMessage state={resetState} />
          <SubmitButton className="w-full" pendingText="Sending…">
            Send reset link
          </SubmitButton>
        </form>
        <Button variant="ghost" className="w-full" onClick={() => setMode("signin")}>
          Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      {initialError && signInState.status === "idle" && <Notice tone="red">{initialError}</Notice>}

      <form action={signInAction} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="Email" name="email" state={signInState} required>
          {(p) => <Input {...p} type="email" autoComplete="email" required />}
        </Field>
        <Field label="Password" name="password" state={signInState} required>
          {(p) => <Input {...p} defaultValue={undefined} type="password" autoComplete="current-password" required />}
        </Field>
        <FormMessage state={signInState} />
        <SubmitButton className="w-full" pendingText="Signing in…">
          Sign in
        </SubmitButton>
      </form>

      <button type="button" className="text-brand-700 text-sm hover:underline" onClick={() => setMode("reset")}>
        Forgot password?
      </button>

      {googleEnabled && (
        <>
          <div className="text-muted flex items-center gap-3 text-xs">
            <span className="bg-line h-px flex-1" /> or <span className="bg-line h-px flex-1" />
          </div>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next ?? ""} />
            <SubmitButton variant="secondary" className="w-full" pendingText="Redirecting…">
              Continue with Google
            </SubmitButton>
          </form>
        </>
      )}
    </div>
  );
}
