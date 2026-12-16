import Link from "next/link";

import { Avatar, Card, CardHeader, SummaryTile } from "@/components/ui/primitives";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatDate, formatDateTime, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

import { describePayment } from "../payments/describe";
import { LiveFeed } from "./live-feed";
import { parseSummary } from "./summary";
import { TaskList, type Task } from "./task-list";

const LIMIT = 8;

export async function AdminDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 24 * 3600 * 1000).toISOString();
  const today = todayIst();

  const [
    summaryRes,
    awaitingRes,
    upcomingRes,
    orientationsRes,
    paymentsRes,
    leadsRes,
    upcomingReviewCount,
    upcomingOrientationCount,
    profileRes,
  ] = await Promise.all([
    supabase.rpc("admin_dashboard_summary"),
    supabase
      .from("reviews")
      .select(
        "id, week_number, scheduled_at, reviewer_id, reviewers(profiles(full_name)), enrollments(students(full_name))",
      )
      .eq("status", "scheduled")
      .lt("scheduled_at", now.toISOString())
      .order("scheduled_at")
      .limit(LIMIT),
    supabase
      .from("reviews")
      .select("id, week_number, scheduled_at, reviewers(profiles(full_name)), enrollments(students(full_name))")
      .eq("status", "scheduled")
      .gte("scheduled_at", now.toISOString())
      .lte("scheduled_at", weekAhead)
      .order("scheduled_at")
      .limit(LIMIT),
    supabase
      .from("orientations")
      .select("id, scheduled_at, student_id, students(full_name)")
      .eq("status", "scheduled")
      .lte("scheduled_at", weekAhead)
      .order("scheduled_at")
      .limit(LIMIT),
    supabase
      .from("payments")
      .select("id, purpose, description, amount_paise, created_at, students(full_name), reviews(week_number, attempt)")
      .eq("status", "pending")
      .order("created_at")
      .limit(LIMIT),
    supabase
      .from("leads")
      .select("id, full_name, next_follow_up_on")
      .not("status", "in", "(converted,lost)")
      .lte("next_follow_up_on", today)
      .order("next_follow_up_on")
      .limit(LIMIT),
    supabase
      .from("reviews")
      .select("id", { count: "exact", head: true })
      .eq("status", "scheduled")
      .gte("scheduled_at", now.toISOString())
      .lte("scheduled_at", weekAhead),
    supabase
      .from("orientations")
      .select("id", { count: "exact", head: true })
      .eq("status", "scheduled")
      .lte("scheduled_at", weekAhead),
    supabase.from("profiles").select("created_at").eq("id", user.id).single(),
  ]);

  const s = parseSummary(summaryRes.data);

  const awaiting: Task[] = (awaitingRes.data ?? []).map((r) => ({
    id: r.id,
    href: `/reviews/${r.id}`,
    title: `${r.enrollments?.students?.full_name} · week ${r.week_number}`,
    meta: `${r.reviewer_id === user.id ? "you" : r.reviewers?.profiles?.full_name} · ${formatDateTime(r.scheduled_at)}`,
    urgent: true,
  }));
  const upcoming: Task[] = [
    ...(orientationsRes.data ?? []).map((o) => ({
      id: o.id,
      href: `/students/${o.student_id}`,
      title: `Orientation · ${o.students?.full_name}`,
      meta: formatDateTime(o.scheduled_at),
      urgent: new Date(o.scheduled_at) < now,
      at: o.scheduled_at,
    })),
    ...(upcomingRes.data ?? []).map((r) => ({
      id: r.id,
      href: `/reviews/${r.id}`,
      title: `Review · ${r.enrollments?.students?.full_name} · week ${r.week_number}`,
      meta: `${r.reviewers?.profiles?.full_name} · ${formatDateTime(r.scheduled_at)}`,
      at: r.scheduled_at,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const payments: Task[] = (paymentsRes.data ?? []).map((p) => ({
    id: p.id,
    href: `/payments/${p.id}`,
    title: `${p.students?.full_name} · ${describePayment(p)}`,
    meta: `${formatINR(p.amount_paise)} · since ${formatDate(p.created_at)}`,
  }));
  const leads: Task[] = (leadsRes.data ?? []).map((l) => ({
    id: l.id,
    href: `/leads/${l.id}`,
    title: l.full_name,
    meta: `follow up ${formatDate(l.next_follow_up_on)}`,
    urgent: (l.next_follow_up_on ?? "") < today,
  }));

  const sessionsThisWeek = (upcomingReviewCount.count ?? 0) + (upcomingOrientationCount.count ?? 0);
  const daysOnPlatform = profileRes.data
    ? Math.max(1, Math.ceil((now.getTime() - new Date(profileRes.data.created_at).getTime()) / 86_400_000))
    : null;
  const updated = `Updated ${new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(now)}`;

  const stats = [
    {
      label: "Active students",
      value: String(s.active_students),
      hint: `${s.open_leads} open leads`,
      bar: "bg-brand-300",
    },
    { label: "Collected this month", value: formatINR(s.collected_month_paise), hint: "Paid fees", bar: "bg-cyan-300" },
    {
      label: "Pending collection",
      value: formatINR(s.pending_payments_paise),
      hint: `${s.pending_payments_count} payments`,
      bar: "bg-indigo-300",
    },
    {
      label: "Owed to reviewers",
      value: formatINR(s.unpaid_reviewer_paise),
      hint: "Unpaid earnings",
      bar: "bg-rose-300",
    },
  ];

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <Card className="p-6">
          <div className="flex flex-wrap items-center gap-5">
            <Avatar name={user.fullName} size="lg" />
            <div className="min-w-0">
              <p className="text-ink text-xl font-semibold tracking-tight">{user.fullName}</p>
              <p className="text-muted mt-0.5 text-sm">
                <span className="text-ink font-medium">Administrator</span>
                {daysOnPlatform && ` · ${daysOnPlatform} day${daysOnPlatform === 1 ? "" : "s"} on SBS Manager`}
              </p>
              <p className="text-muted mt-2 text-sm">{user.email}</p>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-muted text-sm">{stat.label}</dt>
                <dd className="text-ink mt-1 text-2xl font-semibold tracking-tight">{stat.value}</dd>
                <dd className="text-muted text-xs">{stat.hint}</dd>
                <span className={`mt-3 block h-1.5 rounded-full ${stat.bar}`} aria-hidden />
              </div>
            ))}
          </dl>
        </Card>

        <Card>
          <CardHeader title="My summary" description="What needs your attention" />
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 2xl:grid-cols-4">
            <SummaryTile
              title="Scorecards overdue"
              count={s.reviews_awaiting_scorecard}
              hint={updated}
              href="/reviews?view=awaiting"
              tone="rose"
            />
            <SummaryTile
              title="Sessions in the next 7 days"
              count={sessionsThisWeek}
              hint={updated}
              href="/reviews?view=upcoming"
              tone="sky"
            />
            <SummaryTile
              title="Payments to collect"
              count={s.pending_payments_count}
              hint={updated}
              href="/payments"
              tone="cyan"
            />
            <SummaryTile title="Leads to follow up" count={s.leads_due} hint={updated} href="/leads" tone="indigo" />
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <TaskList title="Scorecards overdue" tasks={awaiting} empty="All reviews are scored." />
          <TaskList title="Sessions in the next 7 days" tasks={upcoming} empty="Nothing scheduled this week." />
          <TaskList
            title="Payments to collect"
            tasks={payments}
            empty="No pending payments."
            action={
              <Link href="/payments" className="text-brand-700 text-sm font-medium hover:underline">
                View all
              </Link>
            }
          />
          <TaskList
            title="Leads to follow up"
            tasks={leads}
            empty="No follow-ups due."
            action={
              <Link href="/leads" className="text-brand-700 text-sm font-medium hover:underline">
                View all
              </Link>
            }
          />
        </div>
      </div>

      <aside className="min-w-0">
        <LiveFeed />
      </aside>
    </div>
  );
}
