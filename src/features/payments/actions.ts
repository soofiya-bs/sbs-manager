"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { databaseError, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { Constants } from "@/lib/supabase/database.types";
import { isoDate, optionalText, uuid } from "@/lib/validation";

const recordSchema = z.object({
  method: z.enum(Constants.public.Enums.payment_method, { error: "Choose how it was paid." }),
  transaction_ref: optionalText(100),
  paid_on: isoDate,
  notes: optionalText(2000),
});

function refresh(paymentId: string) {
  revalidatePath(`/payments/${paymentId}`);
  revalidatePath("/payments");
  revalidatePath("/dashboard");
}

export async function recordPayment(paymentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await authorize("admin");
    const id = uuid.parse(paymentId);
    const parsed = recordSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const { paid_on, ...rest } = parsed.data;

    if (parsed.data.method !== "cash" && !parsed.data.transaction_ref) {
      return validationError(
        new z.ZodError([
          { code: "custom", path: ["transaction_ref"], message: "Enter the UTR / reference number.", input: "" },
        ]),
        formData,
      );
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("payments")
      .update({ ...rest, status: "paid", paid_at: `${paid_on}T12:00:00+05:30`, recorded_by: user.id })
      .eq("id", id)
      .eq("status", "pending");
    if (error) return databaseError(error, formData);
    refresh(id);
    return success("Payment recorded and receipt issued.");
  }, formData);
}

export async function setPaymentStatus(paymentId: string, status: "cancelled" | "refunded"): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(paymentId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("payments")
      .update({ status })
      .eq("id", id)
      .eq("status", status === "cancelled" ? "pending" : "paid");
    if (error) return databaseError(error);
    refresh(id);
    return success(status === "cancelled" ? "Payment cancelled." : "Payment marked as refunded.");
  });
}
