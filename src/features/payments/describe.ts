type PaymentLike = {
  purpose: "orientation" | "review" | "other";
  description: string | null;
  reviews?: { week_number: number; attempt: number } | null;
};

export function describePayment(p: PaymentLike) {
  if (p.purpose === "orientation") return "Orientation session";
  if (p.purpose === "review" && p.reviews) {
    return `Week ${p.reviews.week_number} review${p.reviews.attempt > 1 ? ` (attempt ${p.reviews.attempt})` : ""}`;
  }
  return p.description ?? "Payment";
}

/** Methods a person can record by hand. Razorpay is set only by a verified gateway confirmation. */
export const MANUAL_PAYMENT_METHODS = ["upi", "bank_transfer", "cash", "other"] as const;

export function paymentMethodLabel(method: string) {
  if (method === "upi") return "UPI";
  if (method === "razorpay") return "Razorpay (online)";
  return method.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}
