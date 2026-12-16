import "server-only";

import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/** Earnings and payouts for one reviewer; RLS limits reviewers to their own. */
export async function getReviewerLedger(reviewerId: string) {
  const supabase = await createClient();
  const [{ data: earnings, error: e1 }, { data: payouts, error: e2 }] = await Promise.all([
    supabase
      .from("reviewer_earnings")
      .select(
        "id, minutes, rate_paise, amount_paise, payout_id, created_at, reviews(week_number, scheduled_at, enrollments(students(full_name)))",
      )
      .eq("reviewer_id", reviewerId)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("reviewer_payouts")
      .select("id, amount_paise, method, reference, paid_on")
      .eq("reviewer_id", reviewerId)
      .order("paid_on", { ascending: false })
      .limit(100),
  ]);
  if (e1) throw e1;
  if (e2) throw e2;

  const rows = earnings.map((e) => ({
    id: e.id,
    payoutId: e.payout_id,
    amount_paise: e.amount_paise ?? 0,
    minutes: e.minutes,
    label: `${e.reviews?.enrollments?.students?.full_name ?? "Student"} · week ${e.reviews?.week_number ?? "?"} · ${e.minutes} min`,
    date: formatDate(e.reviews?.scheduled_at ?? e.created_at),
  }));

  return {
    unpaid: rows.filter((r) => !r.payoutId),
    paid: rows.filter((r) => r.payoutId),
    payouts,
  };
}
