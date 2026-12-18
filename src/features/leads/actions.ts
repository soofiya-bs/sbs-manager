"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

import { leadSchema } from "./schemas";

export async function createLead(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    await authorize("admin");
    const parsed = leadSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { data, error } = await supabase.from("leads").insert(parsed.data).select("id").single();
    if (error) return databaseError(error, formData);
    id = data.id;
    return success("Lead created.");
  }, formData);

  if (id) {
    revalidatePath("/leads");
    redirect(`/leads/${id}`);
  }
  return result;
}

export async function updateLead(leadId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  let saved = false;
  const result = await runAction(async () => {
    await authorize("admin");
    const idCheck = uuid.safeParse(leadId);
    const parsed = leadSchema.safeParse(Object.fromEntries(formData));
    if (!idCheck.success) return validationError(idCheck.error);
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { data, error } = await supabase.from("leads").update(parsed.data).eq("id", idCheck.data).select("id");
    if (error) return databaseError(error, formData);
    if (!data.length) return failure("This lead no longer exists.", formData);
    saved = true;
    return success("Lead saved.");
  }, formData);

  if (saved) {
    revalidatePath("/leads");
    revalidatePath(`/leads/${leadId}`);
    redirect(`/leads/${leadId}?saved=1`);
  }
  return result;
}
