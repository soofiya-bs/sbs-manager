"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { Constants } from "@/lib/supabase/database.types";
import { requiredEmail, requiredText, uuid } from "@/lib/validation";

import { inviteUser } from "./provisioning";

const STAFF_ROLES = ["admin", "reviewer", "employee"] as const;

const inviteSchema = z.object({
  full_name: requiredText(120, "Name"),
  email: requiredEmail,
  // Students get portal access from their student record, not here.
  role: z.enum(STAFF_ROLES, { error: "Choose a role." }),
});

export async function inviteStaff(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const parsed = inviteSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const result = await inviteUser({
      email: parsed.data.email,
      fullName: parsed.data.full_name,
      role: parsed.data.role,
    });
    if (!result.ok) return failure(result.message, formData);

    revalidatePath("/settings/users");
    revalidatePath("/reviewers");
    return success(`Invitation sent to ${parsed.data.email}.`);
  }, formData);
}

const updateSchema = z.object({
  role: z.enum(Constants.public.Enums.app_role),
  is_active: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export async function updateUserAccess(
  profileId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(profileId);
    const parsed = updateSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error);

    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_update_profile", {
      p_profile_id: id,
      p_role: parsed.data.role,
      p_is_active: parsed.data.is_active,
    });
    if (error) return databaseError(error);
    revalidatePath("/settings/users");
    return success("Access updated.");
  });
}
