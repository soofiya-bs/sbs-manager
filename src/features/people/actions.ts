"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

import { employeeSchema, leaveReviewSchema, leaveSchema, workLogSchema } from "./schemas";

const input = (formData: FormData) => Object.fromEntries(formData);

/** Creates or updates an employee's HR record (admin). */
export async function saveEmployee(profileId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(profileId);
    const parsed = employeeSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { error } = await supabase.from("employees").upsert({ profile_id: id, ...parsed.data });
    if (error) return databaseError(error, formData);
    revalidatePath("/employees");
    revalidatePath(`/employees/${id}`);
    return success("Employee details saved.");
  }, formData);
}

// -----------------------------------------------------------------------------
// Work logs
// -----------------------------------------------------------------------------
export async function createWorkLog(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await authorize("employee");
    const parsed = workLogSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const { duration, ...rest } = parsed.data;
    const supabase = await createClient();
    const { error } = await supabase.from("work_logs").insert({ ...rest, minutes: duration, employee_id: user.id });
    if (error) return databaseError(error, formData);
    revalidatePath("/work-logs");
    revalidatePath("/dashboard");
    return success("Logged.");
  }, formData);
}

export async function deleteWorkLog(logId: string): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin", "employee");
    const supabase = await createClient();
    const { data, error } = await supabase.from("work_logs").delete().eq("id", uuid.parse(logId)).select("id");
    if (error) return databaseError(error);
    if (!data.length) return failure("This log can no longer be deleted.");
    revalidatePath("/work-logs");
    revalidatePath("/dashboard");
    return success("Deleted.");
  });
}

// -----------------------------------------------------------------------------
// Leave
// -----------------------------------------------------------------------------
export async function requestLeave(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await authorize("employee");
    const parsed = leaveSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { error } = await supabase.from("leave_requests").insert({ ...parsed.data, employee_id: user.id });
    if (error) return databaseError(error, formData);
    revalidatePath("/leave");
    revalidatePath("/dashboard");
    return success("Leave requested. You will see the decision here.");
  }, formData);
}

export async function cancelLeave(leaveId: string): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin", "employee");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("leave_requests")
      .update({ status: "cancelled" })
      .eq("id", uuid.parse(leaveId))
      .in("status", ["pending", "approved"])
      .select("id");
    if (error) return databaseError(error);
    if (!data.length) return failure("This request can no longer be cancelled.");
    revalidatePath("/leave");
    revalidatePath("/dashboard");
    return success("Leave cancelled.");
  });
}

export async function reviewLeave(leaveId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const parsed = leaveReviewSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const approve = parsed.data.decision === "approve";
    const { data, error } = await supabase
      .from("leave_requests")
      .update({ status: approve ? "approved" : "rejected", review_note: parsed.data.review_note })
      .eq("id", uuid.parse(leaveId))
      .eq("status", "pending")
      .select("id");
    if (error) return databaseError(error, formData);
    if (!data.length) return failure("This request has already been decided.", formData);
    revalidatePath("/leave");
    revalidatePath("/dashboard");
    return success(approve ? "Leave approved." : "Leave rejected.");
  }, formData);
}
