import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/ui/action-button";
import { Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { deleteWorkLog, createWorkLog } from "@/features/people/actions";
import { WorkLogForm } from "@/features/people/forms";
import { listEmployeeOptions, listProjectOptions } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";
import { addDaysIso, formatDate, startOfWeekIst, todayIst } from "@/lib/dates";
import { formatDuration } from "@/lib/duration";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Work log" };

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export default async function WorkLogsPage({ searchParams }: PageProps<"/work-logs">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const params = await searchParams;
  const today = todayIst();
  const requested = typeof params.week === "string" && isoDate.test(params.week) ? params.week : today;
  const weekStart = startOfWeekIst(requested > today ? today : requested);
  const weekEnd = addDaysIso(weekStart, 6);
  const employees = isAdmin ? await listEmployeeOptions() : [];
  const person =
    isAdmin && typeof params.employee === "string" && employees.some((e) => e.id === params.employee)
      ? params.employee
      : undefined;

  const supabase = await createClient();
  let query = supabase
    .from("work_logs")
    .select(
      "id, employee_id, work_date, minutes, summary, projects(id, name), profiles!work_logs_employee_id_fkey(full_name)",
    )
    .gte("work_date", weekStart)
    .lte("work_date", weekEnd);
  if (!isAdmin) query = query.eq("employee_id", user.id);
  if (person) query = query.eq("employee_id", person);
  const [{ data: logs, error }, projects] = await Promise.all([
    query.order("work_date", { ascending: false }).order("created_at", { ascending: false }).limit(5000),
    isAdmin ? Promise.resolve([]) : listProjectOptions({ openOnly: true }),
  ]);
  if (error) throw error;

  const total = logs.reduce((s, l) => s + l.minutes, 0);
  const days = Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i))
    .filter((d) => d <= today)
    .reverse();
  const editableFrom = addDaysIso(today, -7);
  const people = new Set(logs.map((l) => l.employee_id)).size;
  const hrefFor = (week: string) => `/work-logs?week=${week}${person ? `&employee=${person}` : ""}`;

  return (
    <>
      <PageHeader
        title={isAdmin ? "Work logs" : "My work log"}
        description={isAdmin ? "What the team worked on, day by day." : "Log your hours and what you did each day."}
      />

      {!isAdmin && (
        <Card className="mb-6">
          <CardHeader title="Log today's work" description="You can add or delete entries for the last 7 days." />
          <CardBody>
            <WorkLogForm action={createWorkLog} projects={projects} today={today} />
          </CardBody>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Link
            href={hrefFor(addDaysIso(weekStart, -7))}
            className="ring-line hover:bg-brand-50 rounded-full bg-white px-3 py-1 ring-1"
          >
            ← Previous
          </Link>
          <span className="text-ink font-medium">
            {formatDate(weekStart)} – {formatDate(weekEnd)}
          </span>
          {weekEnd < today && (
            <Link
              href={hrefFor(addDaysIso(weekStart, 7))}
              className="ring-line hover:bg-brand-50 rounded-full bg-white px-3 py-1 ring-1"
            >
              Next →
            </Link>
          )}
        </div>
        {isAdmin && (
          <form className="flex gap-2">
            <input type="hidden" name="week" value={weekStart} />
            <select
              name="employee"
              defaultValue={person ?? ""}
              aria-label="Employee"
              className="border-line h-9 rounded-full border bg-white px-3 text-sm"
            >
              <option value="">Everyone</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="border-line hover:bg-brand-50 h-9 rounded-full border bg-white px-4 text-sm"
            >
              Filter
            </button>
          </form>
        )}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Hours this week"
          value={formatDuration(total)}
          hint={isAdmin ? `${people} ${people === 1 ? "person" : "people"} logged time` : "Across all projects"}
        />
        <StatCard label="Entries" value={logs.length} hint="Log entries this week" />
        <StatCard
          label="Days logged"
          value={new Set(logs.map((l) => l.work_date)).size}
          hint={`of ${days.length} day${days.length === 1 ? "" : "s"} so far`}
        />
      </div>

      {logs.length === 0 ? (
        <Card>
          <EmptyState title="Nothing logged this week" />
        </Card>
      ) : (
        <div className="space-y-4">
          {days.map((day) => {
            const entries = logs.filter((l) => l.work_date === day);
            if (entries.length === 0) return null;
            const dayTotal = entries.reduce((s, l) => s + l.minutes, 0);
            return (
              <Card key={day}>
                <CardHeader title={formatDate(day)} description={formatDuration(dayTotal)} />
                <ul className="divide-line divide-y px-6 pb-4">
                  {entries.map((l) => (
                    <li key={l.id} className="flex gap-4 py-3">
                      <span className="text-ink w-16 shrink-0 text-sm font-semibold">{formatDuration(l.minutes)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-muted text-xs">
                          {[isAdmin ? l.profiles?.full_name : null, l.projects?.name ?? "General"]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <p className={cn("text-ink text-sm whitespace-pre-line")}>{l.summary}</p>
                      </div>
                      {(isAdmin || day >= editableFrom) && (
                        <ActionButton
                          action={deleteWorkLog.bind(null, l.id)}
                          confirm="Delete this log entry?"
                          variant="ghost"
                        >
                          Delete
                        </ActionButton>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
