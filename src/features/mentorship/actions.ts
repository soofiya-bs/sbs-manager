"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { todayIst } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

import {
  completeOrientationSchema,
  endEnrollmentSchema,
  enrollSchema,
  moduleSchema,
  moduleUpdateSchema,
  rescheduleReviewSchema,
  scheduleOrientationSchema,
  scheduleReviewSchema,
  scorecardSchema,
} from "./schemas";

const fields = (formData: FormData) => Object.fromEntries(formData);

function refreshStudent(studentId: string) {
  revalidatePath(`/students/${studentId}`);
  revalidatePath("/dashboard");
}

// ---------------------------------------------------------------------------
// Orientation
// ---------------------------------------------------------------------------

export async function scheduleOrientation(studentId: string, _prev: ActionState, formData: FormData) {
  return runAction(async () => {
    const user = await authorize("admin");
    const id = uuid.parse(studentId);
    const parsed = scheduleOrientationSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.from("orientations").insert({
      student_id: id,
      conducted_by: user.id,
      ...parsed.data,
    });
    if (error) return databaseError(error, formData);
    refreshStudent(id);
    revalidatePath("/payments");
    return success("Orientation scheduled. A pending payment was created for the fee.");
  }, formData);
}

export async function completeOrientation(
  studentId: string,
  orientationId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const parsed = completeOrientationSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.rpc("complete_orientation", {
      p_orientation_id: uuid.parse(orientationId),
      p_level: parsed.data.level,
      p_notes: parsed.data.notes ?? "",
    });
    if (error) return databaseError(error, formData);
    refreshStudent(uuid.parse(studentId));
    return success("Orientation completed and level recorded.");
  }, formData);
}

export async function setOrientationStatus(
  studentId: string,
  orientationId: string,
  status: "cancelled" | "no_show",
): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const supabase = await createClient();
    const { error } = await supabase
      .from("orientations")
      .update({ status })
      .eq("id", uuid.parse(orientationId))
      .eq("status", "scheduled");
    if (error) return databaseError(error);
    refreshStudent(uuid.parse(studentId));
    revalidatePath("/payments");
    return success("Orientation updated.");
  });
}

// ---------------------------------------------------------------------------
// Enrollment
// ---------------------------------------------------------------------------

export async function enrollStudent(studentId: string, _prev: ActionState, formData: FormData) {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(studentId);
    const parsed = enrollSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.rpc("enroll_student", {
      p_student_id: id,
      p_track_id: parsed.data.track_id,
      p_fresher_override: parsed.data.fresher_override,
      p_override_reason: parsed.data.override_reason ?? "",
    });
    if (error) return databaseError(error, formData);
    refreshStudent(id);
    revalidatePath("/students");
    return success("Enrollment saved.");
  }, formData);
}

export async function endEnrollment(studentId: string, enrollmentId: string, _prev: ActionState, formData: FormData) {
  return runAction(async () => {
    await authorize("admin");
    const parsed = endEnrollmentSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase
      .from("enrollments")
      .update({ status: parsed.data.status, ended_on: todayIst() })
      .eq("id", uuid.parse(enrollmentId))
      .eq("status", "active");
    if (error) return databaseError(error, formData);

    await supabase
      .from("students")
      .update({ status: parsed.data.status === "completed" ? "completed" : "dropped" })
      .eq("id", uuid.parse(studentId));

    refreshStudent(uuid.parse(studentId));
    revalidatePath("/students");
    return success("Enrollment closed.");
  }, formData);
}

// ---------------------------------------------------------------------------
// Roadmap modules
// ---------------------------------------------------------------------------

export async function addModule(studentId: string, enrollmentId: string, _prev: ActionState, formData: FormData) {
  return runAction(async () => {
    await authorize("admin");
    const parsed = moduleSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase
      .from("roadmap_modules")
      .insert({ enrollment_id: uuid.parse(enrollmentId), ...parsed.data });
    if (error) {
      if (error.code === "23505") return failure(`Week ${parsed.data.week_number} already has a module.`, formData);
      return databaseError(error, formData);
    }
    refreshStudent(uuid.parse(studentId));
    return success(`Week ${parsed.data.week_number} added to the roadmap.`);
  }, formData);
}

export async function updateModule(studentId: string, moduleId: string, _prev: ActionState, formData: FormData) {
  let saved = false;
  const result = await runAction(async () => {
    await authorize("admin");
    const parsed = moduleUpdateSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.from("roadmap_modules").update(parsed.data).eq("id", uuid.parse(moduleId));
    if (error) {
      if (error.code === "23505") return failure(`Week ${parsed.data.week_number} already has a module.`, formData);
      return databaseError(error, formData);
    }
    saved = true;
    return success("Module saved.");
  }, formData);

  if (saved) {
    const id = uuid.parse(studentId);
    refreshStudent(id);
    redirect(`/students/${id}#roadmap`);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export async function scheduleReview(studentId: string, enrollmentId: string, _prev: ActionState, formData: FormData) {
  return runAction(async () => {
    await authorize("admin");
    const parsed = scheduleReviewSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase
      .from("reviews")
      .insert({ enrollment_id: uuid.parse(enrollmentId), ...parsed.data });
    if (error) return databaseError(error, formData);

    refreshStudent(uuid.parse(studentId));
    revalidatePath("/reviews");
    revalidatePath("/payments");
    return success("Review scheduled. A pending payment was created for the student.");
  }, formData);
}

export async function updateReview(reviewId: string, _prev: ActionState, formData: FormData) {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(reviewId);
    const parsed = rescheduleReviewSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.from("reviews").update(parsed.data).eq("id", id).eq("status", "scheduled");
    if (error) return databaseError(error, formData);

    revalidatePath(`/reviews/${id}`);
    revalidatePath("/reviews");
    return success("Review updated.");
  }, formData);
}

export async function setReviewStatus(reviewId: string, status: "cancelled" | "no_show"): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(reviewId);
    const supabase = await createClient();
    const { error } = await supabase.from("reviews").update({ status }).eq("id", id).eq("status", "scheduled");
    if (error) return databaseError(error);
    revalidatePath(`/reviews/${id}`);
    revalidatePath("/reviews");
    revalidatePath("/payments");
    return success(
      status === "cancelled" ? "Review cancelled; its pending payment was cancelled." : "Marked as no-show.",
    );
  });
}

export async function submitScorecard(reviewId: string, _prev: ActionState, formData: FormData) {
  return runAction(async () => {
    await authorize("admin", "reviewer");
    const id = uuid.parse(reviewId);
    const parsed = scorecardSchema.safeParse(fields(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const d = parsed.data;

    const supabase = await createClient();
    const { error } = await supabase.rpc("submit_review_scorecard", {
      p_review_id: id,
      p_outcome: d.outcome,
      p_concept_clarity: d.concept_clarity,
      p_implementation: d.implementation,
      p_problem_solving: d.problem_solving,
      p_communication: d.communication,
      p_summary: d.summary,
      p_strengths: d.strengths ?? "",
      p_improvements: d.improvements ?? "",
      p_visible_to_student: d.visible_to_student,
    });
    if (error) return databaseError(error, formData);

    revalidatePath(`/reviews/${id}`);
    revalidatePath("/reviews");
    revalidatePath("/dashboard");
    return success(
      d.outcome === "pass"
        ? "Scorecard submitted. The student moves to the next week."
        : "Scorecard submitted. The student will repeat this week.",
    );
  }, formData);
}
