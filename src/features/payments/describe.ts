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
