import Link from "next/link";

import { StatCard } from "@/components/ui/primitives";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

import { TaskList, type Task } from "./task-list";

export async function ReviewerDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const [{ data: reviews }, { data: balances }] = await Promise.all([
    supabase
      .from("reviews")
      .select("id, week_number, scheduled_at, enrollments(students(full_name, assessed_level), tracks(name))")
      .eq("reviewer_id", user.id)
      .eq("status", "scheduled")
      .order("scheduled_at")
      .limit(50),
    supabase.rpc("reviewer_balances"),
  ]);

  const toTask = (r: NonNullable<typeof reviews>[number], urgent = false): Task => ({
    id: r.id,
    href: `/reviews/${r.id}`,
    title: `${r.enrollments?.students?.full_name} · ${r.enrollments?.tracks?.name} week ${r.week_number}`,
    meta: formatDateTime(r.scheduled_at),
    urgent,
  });

  const awaiting = (reviews ?? []).filter((r) => r.scheduled_at < now).map((r) => toTask(r, true));
  const upcoming = (reviews ?? []).filter((r) => r.scheduled_at >= now).map((r) => toTask(r));
  const mine = (balances ?? []).find((b) => b.reviewer_id === user.id);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <TaskList title="Scorecards to submit" tasks={awaiting} empty="You're all caught up." />
        <TaskList title="Upcoming reviews" tasks={upcoming} empty="No reviews scheduled." />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Awaiting payout"
          value={formatINR(mine?.unpaid_paise ?? 0)}
          hint={
            <Link href="/earnings" className="underline">
              View earnings
            </Link>
          }
        />
        <StatCard label="Paid to date" value={formatINR(mine?.paid_paise ?? 0)} />
      </div>
    </div>
  );
}
