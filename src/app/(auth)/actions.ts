"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { failure, formValues, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { safeNextPath } from "@/lib/auth/redirect";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { requiredEmail } from "@/lib/validation";

const signInSchema = z.object({
  email: requiredEmail,
  password: z.string().min(1, { error: "Password is required." }).max(200),
  next: z.string().optional(),
});

export async function signInWithPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error, formData);

  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    // Deliberately generic: do not reveal whether the account exists.
    const values = formValues(formData);
    delete values.password;
    return { status: "error", message: "Invalid email or password.", values };
  }

  const { data } = await supabase.from("profiles").select("is_active").eq("id", auth.user.id).maybeSingle();
  if (!data?.is_active) {
    await supabase.auth.signOut();
    return failure("Your account is not active. Please contact the administrator.");
  }

  redirect(safeNextPath(parsed.data.next));
}

export async function signInWithGoogle(formData: FormData) {
  if (!env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED) redirect("/login?error=google_disabled");

  const next = safeNextPath(String(formData.get("next") ?? ""));
  const origin = (await headers()).get("origin") ?? env.NEXT_PUBLIC_SITE_URL;
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error || !data.url) redirect("/login?error=oauth");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const resetSchema = z.object({ email: requiredEmail });

export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error, formData);

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/account/password`,
  });

  // Same response whether or not the account exists (prevents enumeration).
  return success("If an account exists for that email, a reset link has been sent.");
}

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10, { error: "Use at least 10 characters." })
      .max(200)
      .regex(/[a-z]/, { error: "Include a lowercase letter." })
      .regex(/[A-Z]/, { error: "Include an uppercase letter." })
      .regex(/[0-9]/, { error: "Include a number." }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "Passwords do not match." });

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize();
    const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ...validationError(parsed.error), values: undefined };

    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      return failure(
        error.code === "same_password"
          ? "Choose a password different from your current one."
          : error.code === "reauthentication_needed"
            ? "For security, sign in again before changing your password."
            : "Could not update the password. Please try again.",
      );
    }
    return success("Password updated.");
  });
}
