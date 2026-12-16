import { ClipboardCheck } from "lucide-react";
import Link from "next/link";

import { Card, CardHeader, SummaryTile } from "@/components/ui/primitives";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { humanize } from "@/lib/utils";

import { daysSince, ProfileHero, updatedLabel } from "./profile-hero";
import { TaskList, type Task } from "./task-list";
import { Timeline } from "./timeline";

const outcomeTones = { pass: "green", repeat: "amber" } as const;

/** First instant of the current month in India, as an ISO timestamp. */
function monthStartIst(now: Date) {
  const [year, month] = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
  })
    .format(now)
    .split("-");
  return new Date(`${year}-${month}-01T00:00:00+05:30`).toISOString();
}

export async function ReviewerDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  const now = new Date();
  const nowIso = now.toISOString();

  const [{ data: scheduled }, { data: recent, count: completedTotal }, monthRes, { data: balances }, profileRes] =
    await Promise.all([
      supabase
        .from("reviews")
        .select("id, week_number, scheduled_at, enrollments(students(full_name), tracks(name))")
        .eq("reviewer_id", user.id)
        .eq("status", "scheduled")
        .order("scheduled_at")
        .limit(50),
      supabase
        .from("reviews")
        .select("id, week_number, attempt, scheduled_at, outcome, enrollments(students(full_name), tracks(name))", {
          count: "exact",
        })
        .eq("reviewer_id", user.id)
        .eq("status", "completed")
        .order("scheduled_at", { ascending: false })
        .limit(8),
      supabase
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("reviewer_id", user.id)
        .eq("status", "completed")
        .gte("scheduled_at", monthStartIst(now)),
      supabase.rpc("reviewer_balances"),
      supabase.from("profiles").select("created_at").eq("id", user.id).single(),
    ]);

  const label = (r: {
    week_number: number;
    enrollments: { students: { full_name: string } | null; tracks: { name: string } | null } | null;
  }) =>
    `${r.enrollments?.students?.full_name ?? "Student"} · ${r.enrollments?.tracks?.name ?? ""} week ${r.week_number}`;

  const toTask = (r: NonNullable<typeof scheduled>[number], urgent = false): Task => ({
    id: r.id,
    href: `/reviews/${r.id}`,
    title: label(r),
    meta: formatDateTime(r.scheduled_at),
    urgent,
  });

  const awaiting = (scheduled ?? []).filter((r) => r.scheduled_at < nowIso).map((r) => toTask(r, true));
  const upcoming = (scheduled ?? []).filter((r) => r.scheduled_at >= nowIso).map((r) => toTask(r));
  const mine = (balances ?? []).find((b) => b.reviewer_id === user.id);
  const days = daysSince(profileRes.data?.created_at, now);
  const updated = updatedLabel(now);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <ProfileHero
          name={user.fullName}
          email={user.email}
          subtitle={
            <>
              <span className="text-ink font-medium">Reviewer</span>
              {days && ` · ${days} day${days === 1 ? "" : "s"} on SBS Manager`}
            </>
          }
          stats={[
            { label: "Reviews completed", value: completedTotal ?? 0, hint: "All time", bar: "bg-brand-300" },
            { label: "Upcoming", value: upcoming.length, hint: "Scheduled for you", bar: "bg-cyan-300" },
            {
              label: "Awaiting payout",
              value: formatINR(mine?.unpaid_paise ?? 0),
              hint: `${mine?.unpaid_count ?? 0} reviews`,
              bar: "bg-indigo-300",
            },
            { label: "Paid to date", value: formatINR(mine?.paid_paise ?? 0), hint: "Received", bar: "bg-rose-300" },
          ]}
        />

        <Card>
          <CardHeader title="My summary" description="Your reviews at a glance" />
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 2xl:grid-cols-4">
            <SummaryTile
              title="Scorecards to submit"
              count={awaiting.length}
              hint={updated}
              href="/reviews?view=awaiting"
              tone="rose"
            />
            <SummaryTile
              title="Upcoming reviews"
              count={upcoming.length}
              hint={updated}
              href="/reviews?view=upcoming"
              tone="sky"
            />
            <SummaryTile
              title="Completed this month"
              count={monthRes.count ?? 0}
              hint={updated}
              href="/reviews?view=completed"
              tone="cyan"
            />
            <SummaryTile
              title="Reviews awaiting payout"
              count={Number(mine?.unpaid_count ?? 0)}
              hint={updated}
              href="/earnings"
              tone="indigo"
            />
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <TaskList title="Scorecards to submit" tasks={awaiting} empty="You're all caught up." />
          <TaskList
            title="Upcoming reviews"
            tasks={upcoming}
            empty="No reviews scheduled."
            action={
              <Link href="/reviews" className="text-brand-700 text-sm font-medium hover:underline">
                View all
              </Link>
            }
          />
        </div>
      </div>

      <aside className="min-w-0">
        <Timeline
          title="Recent reviews"
          description="Your latest completed reviews"
          empty="No completed reviews yet"
          emptyHint="Reviews appear here once you submit the scorecard."
          className="h-full"
          items={(recent ?? []).map((r) => ({
            id: r.id,
            icon: ClipboardCheck,
            title: r.enrollments?.students?.full_name ?? "Student",
            detail: `${r.enrollments?.tracks?.name ?? ""} · week ${r.week_number}${r.attempt > 1 ? ` · attempt ${r.attempt}` : ""}`,
            tag: humanize(r.outcome ?? "completed"),
            tagTone: r.outcome ? outcomeTones[r.outcome] : "slate",
            href: `/reviews/${r.id}`,
            at: r.scheduled_at,
          }))}
        />
      </aside>
    </div>
  );
}
