import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { moveTask, createTask } from "@/features/projects/actions";
import { KanbanBoard, type BoardTask } from "@/features/projects/board";
import { TaskForm } from "@/features/projects/forms";
import { getProject, projectTeam } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Task board" };

export default async function BoardPage({ params, searchParams }: PageProps<"/projects/[id]/board">) {
  const user = await requireRole("admin", "employee");
  const { id } = await params;
  const { mine } = await searchParams;
  if (!uuid.safeParse(id).success) notFound();

  const project = await getProject(id);
  if (!project) notFound();

  const supabase = await createClient();
  let query = supabase
    .from("tasks")
    .select(
      "id, title, status, priority, due_on, assignee:profiles!tasks_assignee_id_fkey(full_name), milestones(title)",
    )
    .eq("project_id", id);
  const onlyMine = mine === "1";
  if (onlyMine) query = query.eq("assignee_id", user.id);
  const { data, error } = await query.order("position").order("created_at").limit(2000);
  if (error) throw error;

  const today = todayIst();
  const tasks: BoardTask[] = data.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    due_on: t.due_on,
    assignee: t.assignee?.full_name ?? null,
    milestone: t.milestones?.title ?? null,
    overdue: Boolean(t.due_on && t.due_on < today),
    dueLabel: t.due_on ? formatDate(t.due_on) : null,
  }));
  const team = projectTeam(project);
  const isMember = team.some((m) => m.id === user.id);
  const canAdd = user.role === "admin" || isMember;

  return (
    <>
      <PageHeader
        eyebrow={project.name}
        title="Task board"
        description="Drag cards between columns, or use the menu on a card."
        actions={
          <>
            {isMember && (
              <LinkButton
                href={onlyMine ? `/projects/${id}/board` : `/projects/${id}/board?mine=1`}
                variant="secondary"
              >
                {onlyMine ? "Show everyone's tasks" : "Only my tasks"}
              </LinkButton>
            )}
            <LinkButton href={`/projects/${id}`} variant="secondary">
              Project overview
            </LinkButton>
          </>
        }
      />
      {canAdd && (
        <Card className="mb-6">
          <details className="group">
            <summary className="text-ink cursor-pointer list-none px-6 py-4 text-sm font-semibold marker:hidden">
              <span className="text-brand-700 group-open:hidden">+ Add a task</span>
              <span className="hidden group-open:inline">New task</span>
            </summary>
            <CardBody>
              <TaskForm
                action={createTask.bind(null, id)}
                members={team}
                milestones={project.milestones
                  .filter((m) => m.status !== "completed")
                  .map((m) => ({ id: m.id, name: m.title }))}
                submitLabel="Add task"
                compact
              />
            </CardBody>
          </details>
        </Card>
      )}
      <KanbanBoard tasks={tasks} move={moveTask} />
    </>
  );
}
