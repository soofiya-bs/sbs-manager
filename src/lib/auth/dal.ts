import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type AppRole = Database["public"]["Enums"]["app_role"];

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  isReviewer: boolean;
};

/**
 * Data Access Layer entry point. Verifies the session (JWT signature via
 * getClaims) and loads the active profile. Memoised per request.
 * Returns null for signed-out or deactivated accounts.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (error || !userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (!profile || !profile.is_active) return null;

  const { data: reviewer } = await supabase
    .from("reviewers")
    .select("profile_id")
    .eq("profile_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
    isReviewer: Boolean(reviewer),
  };
});

/** Use in pages/layouts: redirects to /login when there is no active user. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  // A session may outlive the account (deactivated/deleted): clear it rather
  // than bouncing between /login and the app.
  if (!user) redirect("/auth/signout?reason=inactive");
  return user;
}

/** Use in pages: redirects home when the user lacks one of the roles. */
export async function requireRole(...roles: AppRole[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/dashboard?denied=1");
  return user;
}

/** Reviewer area access: external reviewers and admins who also review. */
export async function requireReviewerAccess(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin" && !(user.role === "reviewer" && user.isReviewer)) {
    redirect("/dashboard?denied=1");
  }
  return user;
}

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to do that.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * Use in Server Actions / Route Handlers: never redirects, so callers can
 * return a proper error. Server Actions are public endpoints and must
 * re-check authorization on every call.
 */
export async function authorize(...roles: AppRole[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("Your session has expired. Please sign in again.");
  if (roles.length > 0 && !roles.includes(user.role)) throw new AuthorizationError();
  return user;
}
