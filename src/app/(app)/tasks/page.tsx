import type { Metadata } from "next";
import Link from "next/link";

import { FilterPills } from "@/components/ui/filter-pills";
import { Badge, Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { PRIORITY_LABELS, PRIORITY_TONES } from "@/features/projects/labels";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My tasks" };

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 } as const;

export default async function MyTasksPage({ searchParams }: PageProps<"/tasks">) {
  const user = await requireRole("employee");
  const { show } = await searchParams;
  const showDone = show === "done";
  const today = todayIst();

  const supabase = await createClient();
  let query = supabase
    .from("tasks")
    .select("id, title, status, priority, due_on, completed_at, projects(id, name)")
    .eq("assignee_id", user.id);
  query = showDone
    ? query.eq("status", "done").order("completed_at", { ascending: false })
    : query.neq("status", "done");
  const { data, error } = await query.limit(500);
  if (error) throw error;

  // Open work: overdue first, then by due date, then by priority.
  const tasks = showDone
    ? data
    : [...data].sort(
        (a, b) =>
          (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") ||
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
      );

  return (
    <>
      <PageHeader title="My tasks" description="Everything assigned to you, across projects." />
      <div className="mb-4">
        <FilterPills
          label="Task filter"
          items={[
            { href: "/tasks", label: "Open", active: !showDone },
            { href: "/tasks?show=done", label: "Done", active: showDone },
          ]}
        />
      </div>
      <Card>
        {tasks.length === 0 ? (
          <EmptyState
            title={showDone ? "Nothing finished yet" : "You're all caught up"}
            description={showDone ? undefined : "New tasks assigned to you will appear here."}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Task</Th>
                <Th>Project</Th>
                <Th>Priority</Th>
                <Th>{showDone ? "Done" : "Due"}</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => {
                const overdue = !showDone && t.due_on && t.due_on < today;
                return (
                  <tr key={t.id} className="hover:bg-brand-50/50">
                    <Td>
                      <Link href={`/tasks/${t.id}`} className="text-brand-700 font-medium hover:underline">
                        {t.title}
                      </Link>
                    </Td>
                    <Td>
                      {t.projects && (
                        <Link href={`/projects/${t.projects.id}/board`} className="hover:underline">
                          {t.projects.name}
                        </Link>
                      )}
                    </Td>
                    <Td>
                      <Badge tone={PRIORITY_TONES[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>
                    </Td>
                    <Td className={cn("whitespace-nowrap", overdue && "font-medium text-rose-700")}>
                      {showDone
                        ? formatDate(t.completed_at)
                        : t.due_on
                          ? `${overdue ? "Overdue · " : ""}${formatDate(t.due_on)}`
                          : "—"}
                    </Td>
                    <Td>
                      <StatusBadge status={t.status} />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
