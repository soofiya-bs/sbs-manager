import "server-only";

import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/lib/auth/dal";

type InviteResult = { ok: true; userId: string } | { ok: false; message: string };

/** Background captured when an admin adds a reviewer directly. */
export type ReviewerDetails = {
  hourly_rate_paise: number | null;
  qualification: string;
  experience_years: number | null;
  companies: string | null;
  projects: string | null;
  expertise: string[];
};

/**
 * Provisions an invited account. Callers MUST have verified the current user
 * is an admin: this uses the service role.
 *
 * Signups are disabled, so an invitation is the only way into the app. The
 * role is written to app_metadata (not user-editable) and the profile is
 * activated in the same step; on failure the auth user is rolled back.
 */
export async function inviteUser({
  email,
  fullName,
  role,
  phone = null,
  reviewer,
}: {
  email: string;
  fullName: string;
  role: AppRole;
  phone?: string | null;
  /** Only used when role is "reviewer". */
  reviewer?: ReviewerDetails;
}): Promise<InviteResult> {
  const admin = createAdminClient();

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/confirm`,
  });

  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422) {
      return { ok: false, message: "An account with this email already exists." };
    }
    console.error("[invite]", error?.code, error?.message);
    return { ok: false, message: "Could not send the invitation. Please try again." };
  }

  const userId = data.user.id;

  const { error: metaError } = await admin.auth.admin.updateUserById(userId, { app_metadata: { role } });
  const { error: profileError } = await admin
    .from("profiles")
    .update({ role, is_active: true, full_name: fullName, ...(phone ? { phone } : {}) })
    .eq("id", userId);

  if (metaError || profileError) {
    console.error("[invite] provisioning failed", metaError?.message, profileError?.message);
    await admin.auth.admin.deleteUser(userId);
    return { ok: false, message: "Could not set up the account. Please try again." };
  }

  if (role === "reviewer") {
    const { data: settings } = await admin
      .from("app_settings")
      .select("default_reviewer_rate_paise")
      .eq("id", 1)
      .single();
    const { hourly_rate_paise, ...details } = reviewer ?? {};
    const { error: reviewerError } = await admin.from("reviewers").upsert({
      ...details,
      profile_id: userId,
      is_external: true,
      hourly_rate_paise: hourly_rate_paise ?? settings?.default_reviewer_rate_paise ?? 40000,
    });
    if (reviewerError) {
      console.error("[invite] reviewer setup failed", reviewerError.message);
      await admin.auth.admin.deleteUser(userId);
      return { ok: false, message: "Could not set up the reviewer. Please try again." };
    }
  }

  return { ok: true, userId };
}
