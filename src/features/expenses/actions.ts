"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { readReceiptField } from "@/lib/receipt-file";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

import { expenseSchema, reimburseSchema, reviewSchema } from "./schemas";
import { removeReceipt, storeReceipt } from "./storage";

function fieldError(field: string, message: string, formData: FormData) {
  return validationError(new z.ZodError([{ code: "custom", path: [field], message, input: "" }]), formData);
}

function refresh(id?: string) {
  revalidatePath("/expenses");
  revalidatePath("/claims");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  if (id) revalidatePath(`/expenses/${id}`);
}

/**
 * Creates an expense. For admins it is a company expense (receipt optional);
 * for employees it is a claim for reimbursement (receipt required). The
 * database decides the kind from the caller's role, so this cannot be forged.
 */
export async function createExpense(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    const user = await authorize("admin", "employee");
    const parsed = expenseSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const receipt = await readReceiptField(formData.get("receipt"));
    if (typeof receipt === "string") return fieldError("receipt", receipt, formData);
    if (!receipt && user.role === "employee") {
      return fieldError("receipt", "Attach the bill or receipt for this claim.", formData);
    }

    const supabase = await createClient();
    const receiptPath = receipt ? await storeReceipt(supabase, user.id, receipt) : null;
    if (receipt && !receiptPath) return failure("The receipt could not be uploaded. Please try again.", formData);

    const { data, error } = await supabase
      .from("expenses")
      .insert({
        ...parsed.data,
        receipt_path: receiptPath,
        // Final values are set by the database from the caller's role.
        claimant_id: user.role === "employee" ? user.id : null,
        status: user.role === "employee" ? "pending" : "paid",
      })
      .select("id")
      .single();
    if (error) {
      await removeReceipt(supabase, receiptPath);
      return databaseError(error, formData);
    }
    id = data.id;
    return success(user.role === "employee" ? "Claim submitted for approval." : "Expense recorded.");
  }, formData);

  if (id) {
    refresh();
    redirect(`/expenses/${id}`);
  }
  return result;
}

/** Edits a company expense (admin) or one's own pending claim (employee). */
export async function updateExpense(expenseId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  let saved = false;
  const result = await runAction(async () => {
    const user = await authorize("admin", "employee");
    const id = uuid.parse(expenseId);
    const parsed = expenseSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const receipt = await readReceiptField(formData.get("receipt"));
    if (typeof receipt === "string") return fieldError("receipt", receipt, formData);

    const supabase = await createClient();
    const { data: existing, error: readError } = await supabase
      .from("expenses")
      .select("receipt_path, claimant_id")
      .eq("id", id)
      .maybeSingle();
    if (readError) return databaseError(readError, formData);
    if (!existing) return failure("This expense no longer exists.", formData);

    // Files live in the claimant's folder; admins replace only company receipts.
    if (receipt && existing.claimant_id && existing.claimant_id !== user.id) {
      return fieldError("receipt", "Only the claimant can replace the receipt.", formData);
    }
    const receiptPath = receipt ? await storeReceipt(supabase, user.id, receipt) : null;
    if (receipt && !receiptPath) return failure("The receipt could not be uploaded. Please try again.", formData);

    const { data: updated, error } = await supabase
      .from("expenses")
      .update({ ...parsed.data, ...(receiptPath ? { receipt_path: receiptPath } : {}) })
      .eq("id", id)
      .select("id");
    if (error || updated.length === 0) {
      await removeReceipt(supabase, receiptPath);
      return error ? databaseError(error, formData) : failure("This expense can no longer be edited.", formData);
    }
    if (receiptPath) await removeReceipt(supabase, existing.receipt_path);
    saved = true;
    return success("Expense updated.");
  }, formData);

  if (saved) {
    refresh(expenseId);
    redirect(`/expenses/${expenseId}`);
  }
  return result;
}

export async function deleteExpense(expenseId: string): Promise<ActionState> {
  let destination: string | undefined;
  const result = await runAction(async () => {
    const user = await authorize("admin", "employee");
    const id = uuid.parse(expenseId);
    const supabase = await createClient();
    const { data: deleted, error } = await supabase.from("expenses").delete().eq("id", id).select("receipt_path");
    if (error) return databaseError(error);
    if (deleted.length === 0) return failure("This expense can no longer be deleted.");
    await removeReceipt(supabase, deleted[0]?.receipt_path);
    destination = user.role === "admin" ? "/expenses" : "/claims";
    return success("Deleted.");
  });

  if (destination) {
    refresh();
    redirect(destination);
  }
  return result;
}

export async function reviewClaim(expenseId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(expenseId);
    const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const approve = parsed.data.decision === "approve";
    const { data, error } = await supabase
      .from("expenses")
      .update({ status: approve ? "approved" : "rejected", review_note: parsed.data.review_note })
      .eq("id", id)
      .eq("status", "pending")
      .select("id");
    if (error) return databaseError(error, formData);
    if (data.length === 0) return failure("This claim has already been reviewed.", formData);
    refresh(id);
    return success(approve ? "Claim approved. Reimburse it when you have paid." : "Claim rejected.");
  }, formData);
}

export async function reimburseClaim(expenseId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(expenseId);
    const parsed = reimburseSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("expenses")
      .update({ status: "reimbursed", ...parsed.data })
      .eq("id", id)
      .eq("status", "approved")
      .select("id");
    if (error) return databaseError(error, formData);
    if (data.length === 0) return failure("Only approved claims can be reimbursed.", formData);
    refresh(id);
    return success("Marked as reimbursed.");
  }, formData);
}
