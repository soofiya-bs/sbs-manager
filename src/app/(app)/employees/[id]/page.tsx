import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/ui/primitives";
import { saveEmployee } from "@/features/people/actions";
import { EmployeeForm } from "@/features/people/forms";
import { LEAVE_TYPE_LABELS } from "@/features/projects/labels";
import { requireRole } from "@/lib/auth/dal";
import { addDaysIso, daysInclusive, formatDate, startOfWeekIst, todayIst } from "@/lib/dates";
import { formatDuration } from "@/lib/duration";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Employee" };

export default async function EmployeePage({ params }: PageProps<"/employees/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const today = todayIst();
  const since = addDaysIso(today, -30);
  const [{ data: person }, { data: logs }, { data: leave }, { data: memberships }, { count: openTasks }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, role, is_active, employees(*)")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("work_logs")
        .select("id, work_date, minutes, summary, projects(name)")
        .eq("employee_id", id)
        .gte("work_date", since)
        .order("work_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("leave_requests")
        .select("id, leave_type, start_on, end_on, status")
        .eq("employee_id", id)
        .order("start_on", { ascending: false })
        .limit(10),
      supabase.from("project_members").select("role, projects(id, name, status)").eq("employee_id", id),
      supabase.from("tasks").select("id", { count: "exact", head: true }).eq("assignee_id", id).neq("status", "done"),
    ]);
  if (!person || person.role !== "employee") notFound();

  const weekStart = startOfWeekIst(today);
  const all = logs ?? [];
  const week = all.filter((l) => l.work_date >= weekStart).reduce((s, l) => s + l.minutes, 0);
  const month = all.reduce((s, l) => s + l.minutes, 0);
  const projects = (memberships ?? []).filter((m) => m.projects);

  return (
    <>
      <PageHeader
        eyebrow="Employee"
        title={person.full_name}
        description={[person.employees?.designation, person.email].filter(Boolean).join(" · ")}
        actions={!person.is_active ? <StatusBadge status="cancelled" /> : undefined}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="This week" value={formatDuration(week)} hint="Logged since Monday" />
        <StatCard label="Last 30 days" value={formatDuration(month)} hint={`${all.length} log entries`} />
        <StatCard label="Open tasks" value={openTasks ?? 0} hint="Assigned and not done" />
        <StatCard label="Projects" value={projects.length} hint="Member of" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Work log" description="Last 30 days" />
            {all.length === 0 ? (
              <EmptyState title="Nothing logged in the last 30 days" />
            ) : (
              <ul className="divide-line divide-y px-6 pb-4">
                {all.slice(0, 30).map((l) => (
                  <li key={l.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-ink text-sm font-medium">
                        {formatDate(l.work_date)}
                        {l.projects && <span className="text-muted font-normal"> · {l.projects.name}</span>}
                      </p>
                      <span className="text-ink text-sm font-semibold">{formatDuration(l.minutes)}</span>
                    </div>
                    <p className="text-muted mt-0.5 text-sm whitespace-pre-line">{l.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Details" description="Engagement, pay and payment info. Visible to you and them." />
            <CardBody>
              <EmployeeForm action={saveEmployee.bind(null, id)} employee={person.employees} />
            </CardBody>
          </Card>
        </div>
        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Projects" />
            {projects.length === 0 ? (
              <EmptyState title="Not on any project" />
            ) : (
              <ul className="divide-line divide-y px-6 pb-4">
                {projects.map((m) => (
                  <li key={m.projects!.id} className="flex items-center justify-between gap-2 py-3">
                    <div>
                      <Link
                        href={`/projects/${m.projects!.id}`}
                        className="text-brand-700 text-sm font-medium hover:underline"
                      >
                        {m.projects!.name}
                      </Link>
                      {m.role && <p className="text-muted text-xs">{m.role}</p>}
                    </div>
                    <StatusBadge status={m.projects!.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader
              title="Leave"
              actions={
                <Link href="/leave" className="text-brand-700 text-sm font-medium hover:underline">
                  All leave
                </Link>
              }
            />
            {(leave ?? []).length === 0 ? (
              <EmptyState title="No leave requests" />
            ) : (
              <ul className="divide-line divide-y px-6 pb-4">
                {(leave ?? []).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 py-3">
                    <div>
                      <p className="text-ink text-sm font-medium">
                        {formatDate(l.start_on)}
                        {l.end_on !== l.start_on && ` – ${formatDate(l.end_on)}`}
                      </p>
                      <p className="text-muted text-xs">
                        {LEAVE_TYPE_LABELS[l.leave_type]} · {daysInclusive(l.start_on, l.end_on)} day
                        {daysInclusive(l.start_on, l.end_on) === 1 ? "" : "s"}
                      </p>
                    </div>
                    <StatusBadge status={l.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}
