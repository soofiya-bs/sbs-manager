"use server";

import { revalidatePath } from "next/cache";

import { describePayment } from "@/features/payments/describe";
import { authorize } from "@/lib/auth/dal";
import { deliverEmailsAfterResponse } from "@/features/notifications/delivery";
import { env, razorpayConfigured } from "@/lib/env";
import {
  capturePayment,
  createOrder,
  fetchOrder,
  fetchPayment,
  ORDER_ID,
  PAYMENT_ID,
  RazorpayError,
  verifyCheckoutSignature,
} from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export type CheckoutOrder = {
  keyId: string;
  orderId: string;
  amountPaise: number;
  description: string;
  name: string;
  email: string;
  phone: string | null;
};

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}

function errorMessage(error: unknown): string {
  if (error instanceof RazorpayError) return error.message;
  console.error("[razorpay] unexpected", error);
  return "Something went wrong. Please try again.";
}

/**
 * Creates (or reuses) the Razorpay order for one of the student's own
 * pending payments and returns what Checkout needs. The amount always comes
 * from our database, never from the browser.
 */
export async function startOnlinePayment(paymentId: string): Promise<Result<CheckoutOrder>> {
  try {
    await authorize("student");
    if (!razorpayConfigured || !env.RAZORPAY_KEY_ID) return fail("Online payments are not available yet.");
    if (!uuid.safeParse(paymentId).success) return fail("Payment not found.");

    // RLS: a student can only read their own payments.
    const supabase = await createClient();
    const { data: payment } = await supabase
      .from("payments")
      .select(
        "id, status, amount_paise, purpose, description, razorpay_order_id, reviews(week_number, attempt), students(full_name, email, phone)",
      )
      .eq("id", paymentId)
      .maybeSingle();
    if (!payment || !payment.students) return fail("Payment not found.");
    if (payment.status !== "pending") return fail("This payment is no longer due.");

    let orderId: string | null = null;
    if (payment.razorpay_order_id) {
      const existing = await fetchOrder(payment.razorpay_order_id);
      // Reuse only an order for the same amount that has not been paid.
      if (existing.amount === payment.amount_paise && existing.status !== "paid") orderId = existing.id;
    }
    if (!orderId) {
      const order = await createOrder({
        amountPaise: payment.amount_paise,
        receipt: payment.id.replaceAll("-", ""),
        notes: { payment_id: payment.id },
      });
      if (!ORDER_ID.test(order.id) || order.amount !== payment.amount_paise) {
        return fail("The payment provider returned an unexpected order.");
      }
      const { error } = await createAdminClient().rpc("attach_razorpay_order", {
        p_payment_id: payment.id,
        p_order_id: order.id,
      });
      if (error) {
        console.error("[razorpay] attach failed", error.code, error.message);
        return fail(error.code === "P0001" ? error.message : "Could not start the payment. Please try again.");
      }
      orderId = order.id;
    }

    return {
      ok: true,
      data: {
        keyId: env.RAZORPAY_KEY_ID,
        orderId,
        amountPaise: payment.amount_paise,
        description: describePayment(payment),
        name: payment.students.full_name,
        email: payment.students.email,
        phone: payment.students.phone,
      },
    };
  } catch (error) {
    return fail(errorMessage(error));
  }
}

/**
 * Called by Checkout's success handler. Verifies the signature, re-reads the
 * payment from Razorpay (amount, status, order) and marks it paid. The webhook
 * does the same independently, so a closed tab never loses a payment.
 */
export async function confirmOnlinePayment(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<Result<{ status: "paid" | "already_paid" }>> {
  try {
    await authorize("student");
    const { orderId, paymentId, signature } = input ?? {};
    if (
      typeof orderId !== "string" ||
      typeof paymentId !== "string" ||
      typeof signature !== "string" ||
      !ORDER_ID.test(orderId) ||
      !PAYMENT_ID.test(paymentId) ||
      !/^[a-f0-9]{64}$/.test(signature)
    ) {
      return fail("Invalid payment confirmation.");
    }
    if (!verifyCheckoutSignature(orderId, paymentId, signature)) return fail("Payment could not be verified.");

    // The order must belong to one of this student's payments.
    const supabase = await createClient();
    const { data: own } = await supabase.from("payments").select("id").eq("razorpay_order_id", orderId).maybeSingle();
    if (!own) return fail("Payment not found.");

    let rp = await fetchPayment(paymentId);
    if (rp.order_id !== orderId || rp.currency !== "INR") return fail("Payment could not be verified.");
    if (rp.status === "authorized") rp = await capturePayment(paymentId, rp.amount);
    if (rp.status !== "captured") return fail("The payment has not completed yet. We'll update it automatically.");

    const { data: outcome, error } = await createAdminClient().rpc("confirm_razorpay_payment", {
      p_order_id: orderId,
      p_razorpay_payment_id: paymentId,
      p_amount_paise: rp.amount,
    });
    if (error) {
      console.error("[razorpay] confirm failed", error.code, error.message);
      return fail("We received your payment but could not record it yet. It will update shortly.");
    }
    if (outcome !== "paid" && outcome !== "already_paid") {
      console.error("[razorpay] confirm refused", orderId, paymentId, outcome);
      return fail("We received your payment but need to check it. SBS will contact you.");
    }

    deliverEmailsAfterResponse();
    revalidatePath(`/payments/${own.id}`);
    revalidatePath("/dashboard");
    revalidatePath("/payments");
    return { ok: true, data: { status: outcome } };
  } catch (error) {
    return fail(errorMessage(error));
  }
}
