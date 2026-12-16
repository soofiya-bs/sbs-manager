"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { Constants } from "@/lib/supabase/database.types";
import { checkbox, isoDate, optionalText, rupees, tagList, uuid } from "@/lib/validation";

const reviewerSchema = z.object({
  is_external: checkbox,
  hourly_rate_paise: rupees({ label: "Rate" }),
  expertise: tagList(20),
  is_active: checkbox,
});

export async function updateReviewer(reviewerId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(reviewerId);
    const parsed = reviewerSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.from("reviewers").update(parsed.data).eq("profile_id", id);
    if (error) return databaseError(error, formData);
    revalidatePath("/reviewers");
    revalidatePath(`/reviewers/${id}`);
    return success("Reviewer saved. Rate changes apply to future reviews only.");
  }, formData);
}

/** Lets an admin (e.g. the founder) take reviews as an internal, unpaid reviewer. */
export async function addSelfAsReviewer(): Promise<ActionState> {
  return runAction(async () => {
    const user = await authorize("admin");
    const supabase = await createClient();
    const { error } = await supabase
      .from("reviewers")
      .upsert({ profile_id: user.id, is_external: false, hourly_rate_paise: 0, is_active: true });
    if (error) return databaseError(error);
    revalidatePath("/reviewers");
    return success("You are now listed as an internal reviewer.");
  });
}

const payoutSchema = z.object({
  earning_ids: z.array(z.uuid()).min(1, { error: "Select at least one review to pay for." }).max(500),
  method: z.enum(Constants.public.Enums.payment_method),
  reference: optionalText(100),
  paid_on: isoDate,
  notes: optionalText(2000),
});

export async function recordPayout(reviewerId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(reviewerId);
    const parsed = payoutSchema.safeParse({
      ...Object.fromEntries(formData),
      earning_ids: formData.getAll("earning_ids"),
    });
    if (!parsed.success) return validationError(parsed.error);
    const d = parsed.data;

    const supabase = await createClient();
    const { error } = await supabase.rpc("record_reviewer_payout", {
      p_reviewer_id: id,
      p_earning_ids: d.earning_ids,
      p_method: d.method,
      p_reference: d.reference ?? "",
      p_paid_on: d.paid_on,
      p_notes: d.notes ?? "",
    });
    if (error) return error.code === "P0001" ? failure(error.message) : databaseError(error);

    revalidatePath(`/reviewers/${id}`);
    revalidatePath("/reviewers");
    revalidatePath("/dashboard");
    return success("Payout recorded.");
  });
}
