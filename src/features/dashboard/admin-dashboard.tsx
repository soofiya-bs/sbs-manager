import Link from "next/link";

import { StatCard } from "@/components/ui/primitives";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatDate, formatDateTime, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

import { describePayment } from "../payments/describe";
import { parseSummary } from "./summary";
import { TaskList, type Task } from "./task-list";

const LIMIT = 8;

export async function AdminDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 24 * 3600 * 1000).toISOString();
  const today = todayIst();

  const [summaryRes, awaitingRes, upcomingRes, orientationsRes, paymentsRes, leadsRes] = await Promise.all([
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

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <TaskList title="Scorecards overdue" tasks={awaiting} empty="All reviews are scored." />
        <TaskList title="Sessions in the next 7 days" tasks={upcoming} empty="Nothing scheduled this week." />
        <TaskList
          title="Payments to collect"
          tasks={payments}
          empty="No pending payments."
          action={
            <Link href="/payments" className="text-brand-700 text-sm hover:underline">
              All
            </Link>
          }
        />
        <TaskList
          title="Leads to follow up"
          tasks={leads}
          empty="No follow-ups due."
          action={
            <Link href="/leads" className="text-brand-700 text-sm hover:underline">
              All
            </Link>
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Collected this month" value={formatINR(s.collected_month_paise)} />
        <StatCard
          label="Pending collection"
          value={formatINR(s.pending_payments_paise)}
          hint={`${s.pending_payments_count} payments`}
        />
        <StatCard label="Active students" value={s.active_students} hint={`${s.open_leads} open leads`} />
        <StatCard label="Owed to reviewers" value={formatINR(s.unpaid_reviewer_paise)} />
      </div>
    </div>
  );
}
