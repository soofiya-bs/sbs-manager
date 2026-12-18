import Link from "next/link";

import { Card, CardHeader, SummaryTile } from "@/components/ui/primitives";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatDate, formatDateTime, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

import { describePayment } from "../payments/describe";
import { LiveFeed } from "./live-feed";
import { daysSince, ProfileHero, updatedLabel } from "./profile-hero";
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
    claimsRes,
    leaveRes,
    billingRes,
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
      .select("id, full_name, next_follow_up_on, students(id)")
      .neq("status", "junk")
      .is("students", null)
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
    supabase
      .from("expenses")
      .select("id, title, amount_paise, created_at, claimant:profiles!expenses_claimant_id_fkey(full_name)")
      .eq("status", "pending")
      .order("created_at")
      .limit(LIMIT),
    supabase
      .from("leave_requests")
      .select("id, start_on, end_on, leave_type, profiles!leave_requests_employee_id_fkey(full_name)")
      .eq("status", "pending")
      .order("start_on")
      .limit(LIMIT),
    supabase
      .from("project_billing")
      .select("id, title, amount_paise, due_on, project_id, projects(name)")
      .eq("status", "due")
      .order("due_on", { nullsFirst: false })
      .limit(LIMIT),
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
  const claims: Task[] = (claimsRes.data ?? []).map((c) => ({
    id: c.id,
    href: `/expenses/${c.id}`,
    title: `${c.claimant?.full_name ?? "Team member"} · ${c.title}`,
    meta: `${formatINR(c.amount_paise)} · ${formatDate(c.created_at)}`,
  }));
  const leave: Task[] = (leaveRes.data ?? []).map((l) => ({
    id: l.id,
    href: "/leave",
    title: `${l.profiles?.full_name ?? "Employee"} · ${l.leave_type} leave`,
    meta: `${formatDate(l.start_on)}${l.end_on !== l.start_on ? ` – ${formatDate(l.end_on)}` : ""}`,
    urgent: l.start_on <= today,
  }));
  const billing: Task[] = (billingRes.data ?? []).map((b) => ({
    id: b.id,
    href: `/projects/${b.project_id}`,
    title: `${b.projects?.name ?? "Project"} · ${b.title}`,
    meta: `${formatINR(b.amount_paise)}${b.due_on ? ` · due ${formatDate(b.due_on)}` : ""}`,
    urgent: Boolean(b.due_on && b.due_on < today),
  }));
  const leads: Task[] = (leadsRes.data ?? []).map((l) => ({
    id: l.id,
    href: `/leads/${l.id}`,
    title: l.full_name,
    meta: `follow up ${formatDate(l.next_follow_up_on)}`,
    urgent: (l.next_follow_up_on ?? "") < today,
  }));

  const sessionsThisWeek = (upcomingReviewCount.count ?? 0) + (upcomingOrientationCount.count ?? 0);
  const daysOnPlatform = daysSince(profileRes.data?.created_at, now);
  const updated = updatedLabel(now);

  const stats = [
    {
      label: "Active students",
      value: String(s.active_students),
      hint: `${s.open_leads} open lead${s.open_leads === 1 ? "" : "s"}`,
      bar: "bg-brand-300",
    },
    {
      label: "Collected this month",
      value: formatINR(s.collected_month_paise + s.project_income_month_paise),
      hint: "Fees and project payments",
      bar: "bg-cyan-300",
    },
    {
      label: "Pending collection",
      value: formatINR(s.pending_payments_paise),
      hint: `${s.pending_payments_count} payment${s.pending_payments_count === 1 ? "" : "s"}`,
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
        <ProfileHero
          name="Welcome CEO"
          avatarName={user.fullName}
          email={user.email}
          stats={stats}
          subtitle={
            <>
              <span className="text-ink font-medium">CEO</span>
              {daysOnPlatform && ` · ${daysOnPlatform} day${daysOnPlatform === 1 ? "" : "s"} on SBS Manager`}
            </>
          }
        />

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
          <TaskList
            title="Leave to review"
            tasks={leave}
            empty="No leave requests waiting."
            action={
              <Link href="/leave" className="text-brand-700 text-sm font-medium hover:underline">
                View all
              </Link>
            }
          />
          <TaskList
            title="Project payments due"
            tasks={billing}
            empty="No client payments due."
            action={
              <Link href="/projects" className="text-brand-700 text-sm font-medium hover:underline">
                Projects
              </Link>
            }
          />
          <TaskList
            title="Expense claims to review"
            tasks={claims}
            empty="No claims waiting."
            action={
              <Link href="/expenses?view=review" className="text-brand-700 text-sm font-medium hover:underline">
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
