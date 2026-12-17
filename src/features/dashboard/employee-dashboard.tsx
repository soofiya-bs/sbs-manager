import { ReceiptText } from "lucide-react";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader, SummaryTile } from "@/components/ui/primitives";
import { EMPLOYMENT_LABELS } from "@/features/projects/labels";
import type { CurrentUser } from "@/lib/auth/dal";
import { addDaysIso, formatDate, startOfWeekIst, todayIst } from "@/lib/dates";
import { formatDuration } from "@/lib/duration";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { humanize } from "@/lib/utils";

import { daysSince, ProfileHero, updatedLabel } from "./profile-hero";
import { TaskList, type Task } from "./task-list";
import { Timeline } from "./timeline";

const claimTones = { pending: "amber", approved: "blue", reimbursed: "green", rejected: "red" } as const;

export async function EmployeeDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  const now = new Date();
  const today = todayIst();
  const weekStart = startOfWeekIst(today);
  const weekEnd = addDaysIso(weekStart, 6);

  // RLS limits every query to the employee's own rows; filters keep intent explicit.
  const [tasksRes, logsRes, claimsRes, profileRes, employeeRes, leaveRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, status, due_on, priority, projects(name)")
      .eq("assignee_id", user.id)
      .neq("status", "done")
      .order("due_on", { nullsFirst: false })
      .limit(200),
    supabase.from("work_logs").select("minutes, work_date").eq("employee_id", user.id).gte("work_date", weekStart),
    supabase
      .from("expenses")
      .select("id, title, amount_paise, status, created_at, expense_categories(name)")
      .eq("claimant_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("profiles").select("created_at").eq("id", user.id).single(),
    supabase.from("employees").select("employment_type, designation").eq("profile_id", user.id).maybeSingle(),
    supabase
      .from("leave_requests")
      .select("id, start_on, end_on, status")
      .eq("employee_id", user.id)
      .in("status", ["pending", "approved"])
      .gte("end_on", today)
      .order("start_on")
      .limit(3),
  ]);
  if (tasksRes.error) throw tasksRes.error;

  const tasks = tasksRes.data;
  const overdue = tasks.filter((t) => t.due_on && t.due_on < today);
  const dueThisWeek = tasks.filter((t) => t.due_on && t.due_on >= today && t.due_on <= weekEnd);
  const inReview = tasks.filter((t) => t.status === "review");
  const minutesThisWeek = (logsRes.data ?? []).reduce((s, l) => s + l.minutes, 0);
  const loggedToday = (logsRes.data ?? []).some((l) => l.work_date === today);
  const claims = claimsRes.data ?? [];
  const claimsPending = claims.filter((c) => c.status === "pending");
  const toBePaid = claims.filter((c) => c.status === "approved").reduce((s, c) => s + c.amount_paise, 0);
  const days = daysSince(profileRes.data?.created_at, now);
  const updated = updatedLabel(now);
  const employee = employeeRes.data;

  const taskItems: Task[] = tasks.slice(0, 8).map((t) => ({
    id: t.id,
    href: `/tasks/${t.id}`,
    title: `${t.title}${t.projects ? ` · ${t.projects.name}` : ""}`,
    meta: t.due_on ? `${t.due_on < today ? "Overdue · " : "Due "}${formatDate(t.due_on)}` : humanize(t.status),
    urgent: Boolean(t.due_on && t.due_on < today),
  }));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <ProfileHero
          name={user.fullName}
          email={user.email}
          subtitle={
            <>
              <span className="text-ink font-medium">
                {employee?.designation ?? (employee ? EMPLOYMENT_LABELS[employee.employment_type] : "Team member")}
              </span>
              {days && ` · ${days} day${days === 1 ? "" : "s"} on SBS Manager`}
            </>
          }
          stats={[
            { label: "Open tasks", value: tasks.length, hint: `${overdue.length} overdue`, bar: "bg-brand-300" },
            {
              label: "Hours this week",
              value: formatDuration(minutesThisWeek),
              hint: "Since Monday",
              bar: "bg-cyan-300",
            },
            {
              label: "Claims pending",
              value: claimsPending.length,
              hint: `${formatINR(toBePaid)} to be paid back`,
              bar: "bg-indigo-300",
            },
            {
              label: "Next leave",
              value: leaveRes.data?.[0] ? formatDate(leaveRes.data[0].start_on) : "—",
              hint: leaveRes.data?.[0] ? humanize(leaveRes.data[0].status) : "None planned",
              bar: "bg-rose-300",
            },
          ]}
        />

        <Card>
          <CardHeader
            title="My summary"
            description={loggedToday ? "You have logged work today." : "You haven't logged work today yet."}
            actions={<LinkButton href="/work-logs">{loggedToday ? "Work log" : "Log today's work"}</LinkButton>}
          />
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 2xl:grid-cols-4">
            <SummaryTile title="Overdue tasks" count={overdue.length} hint={updated} href="/tasks" tone="rose" />
            <SummaryTile title="Due this week" count={dueThisWeek.length} hint={updated} href="/tasks" tone="sky" />
            <SummaryTile title="In review" count={inReview.length} hint={updated} href="/tasks" tone="indigo" />
            <SummaryTile
              title="Claims pending"
              count={claimsPending.length}
              hint={updated}
              href="/claims?status=pending"
              tone="cyan"
            />
          </div>
        </Card>

        <TaskList
          title="My tasks"
          tasks={taskItems}
          empty="No open tasks. Nice work."
          action={
            <Link href="/tasks" className="text-brand-700 text-sm font-medium hover:underline">
              View all
            </Link>
          }
        />
      </div>

      <aside className="min-w-0">
        <Timeline
          title="Recent claims"
          description="Your latest expense claims"
          empty="No claims yet"
          emptyHint="Spent money on SBS work? Submit a claim to get it back."
          className="h-full"
          items={claims.slice(0, 8).map((c) => ({
            id: c.id,
            icon: ReceiptText,
            title: c.title,
            detail: `${formatINR(c.amount_paise)} · ${c.expense_categories?.name ?? ""}`,
            tag: humanize(c.status),
            tagTone: claimTones[c.status as keyof typeof claimTones] ?? "slate",
            href: `/expenses/${c.id}`,
            at: c.created_at,
          }))}
        />
      </aside>
    </div>
  );
}
