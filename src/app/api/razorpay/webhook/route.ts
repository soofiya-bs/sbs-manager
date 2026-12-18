import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { deliverPendingEmails } from "@/features/notifications/delivery";
import { ORDER_ID, PAYMENT_ID, verifyWebhookSignature } from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_BODY_BYTES = 256 * 1024;

type PaymentEntity = { id?: unknown; order_id?: unknown; amount?: unknown; currency?: unknown; status?: unknown };

/**
 * Razorpay webhook (events: payment.captured, order.paid). The signature is
 * checked against the raw body before anything is parsed. Confirmation is
 * idempotent, so Razorpay's retries and the browser callback can both arrive.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return NextResponse.json({ error: "Too large" }, { status: 413 });

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES || !/^[a-f0-9]{64}$/.test(signature) || !verifyWebhookSignature(raw, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event?: unknown; payload?: { payment?: { entity?: PaymentEntity } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (event.event !== "payment.captured" && event.event !== "order.paid") {
    return NextResponse.json({ ignored: true });
  }

  const payment = event.payload?.payment?.entity;
  if (
    !payment ||
    typeof payment.id !== "string" ||
    typeof payment.order_id !== "string" ||
    typeof payment.amount !== "number" ||
    payment.currency !== "INR" ||
    payment.status !== "captured" ||
    !PAYMENT_ID.test(payment.id) ||
    !ORDER_ID.test(payment.order_id)
  ) {
    return NextResponse.json({ ignored: true });
  }

  const admin = createAdminClient();
  const { data: outcome, error } = await admin.rpc("confirm_razorpay_payment", {
    p_order_id: payment.order_id,
    p_razorpay_payment_id: payment.id,
    p_amount_paise: payment.amount,
  });
  if (error) {
    console.error("[razorpay webhook] confirm failed", error.code, error.message);
    // 5xx makes Razorpay retry later.
    return NextResponse.json({ error: "Temporarily unavailable" }, { status: 503 });
  }
  if (outcome !== "paid" && outcome !== "already_paid") {
    // Needs a human (e.g. paid twice, amount changed). Acknowledge so Razorpay stops retrying.
    console.error("[razorpay webhook] needs review", payment.order_id, payment.id, outcome);
  }
  if (outcome === "paid") {
    revalidatePath("/payments");
    revalidatePath("/dashboard");
    await deliverPendingEmails({ maxBatches: 1, budgetMs: 8_000 }).catch(() => undefined);
  }
  return NextResponse.json({ outcome });
}
