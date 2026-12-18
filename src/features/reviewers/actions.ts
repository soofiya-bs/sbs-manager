"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { Constants } from "@/lib/supabase/database.types";
import { inviteUser } from "@/features/users/provisioning";
import {
  checkbox,
  isoDate,
  optionalPhone,
  optionalText,
  requiredEmail,
  requiredText,
  rupees,
  tagList,
  uuid,
} from "@/lib/validation";

const experienceYears = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v) : null))
  .pipe(
    z
      .number({ error: "Enter years as a number." })
      .int({ error: "Enter whole years." })
      .min(0, { error: "Years can't be negative." })
      .max(60, { error: "Enter at most 60 years." })
      .nullable(),
  );

const availableSlots = z
  .array(z.enum(Constants.public.Enums.reviewer_slot, { error: "Choose a listed time slot." }))
  .max(4)
  .transform((slots) => Array.from(new Set(slots)));

/** FormData -> plain object, keeping every ticked time slot. */
function reviewerInput(formData: FormData): Record<string, unknown> {
  return { ...Object.fromEntries(formData), available_slots: formData.getAll("available_slots") };
}

/** Background fields shared by "add reviewer" and the reviewer settings form. */
const backgroundSchema = z.object({
  available_slots: availableSlots,
  qualification: requiredText(200, "Qualification"),
  experience_years: experienceYears,
  companies: optionalText(2000),
  projects: optionalText(4000),
  expertise: tagList(20),
});

const newReviewerSchema = backgroundSchema.extend({
  full_name: requiredText(120, "Name"),
  email: requiredEmail,
  phone: optionalPhone.refine((v) => v !== null, { error: "Phone number is required." }),
  hourly_rate_paise: rupees({ label: "Rate" }),
});

/** Creates the reviewer's account with their background and emails them a sign-in invitation. */
export async function createReviewer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    await authorize("admin");
    const parsed = newReviewerSchema.safeParse(reviewerInput(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const { full_name, email, phone, ...reviewer } = parsed.data;

    const invited = await inviteUser({ email, fullName: full_name, role: "reviewer", phone, reviewer });
    if (!invited.ok) return failure(invited.message, formData);
    id = invited.userId;
    return success(`Reviewer added. An invitation was sent to ${email}.`);
  }, formData);

  if (id) {
    revalidatePath("/reviewers");
    revalidatePath("/settings/users");
    redirect(`/reviewers/${id}?added=1`);
  }
  return result;
}

const reviewerSchema = z
  .object({
    is_external: checkbox,
    hourly_rate_paise: rupees({ label: "Rate" }),
    is_active: checkbox,
  })
  .extend(backgroundSchema.shape);

/** Internal reviewers (an admin taking reviews) may not have a qualification on file. */
const internalReviewerSchema = reviewerSchema.extend({ qualification: optionalText(200) });

export async function updateReviewer(reviewerId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(reviewerId);
    const input = reviewerInput(formData);
    const schema = input.is_external === "on" ? reviewerSchema : internalReviewerSchema;
    const parsed = schema.safeParse(input);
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
