import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ActionButton } from "@/components/ui/action-button";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { deleteTask, updateTask } from "@/features/projects/actions";
import { TaskForm } from "@/features/projects/forms";
import { getProject, projectTeam } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  const user = await requireRole("admin", "employee");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: task } = await supabase
    .from("tasks")
    .select("*, author:profiles!tasks_created_by_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!task) notFound();
  const project = await getProject(task.project_id);
  if (!project) notFound();

  const canDelete = user.role === "admin" || task.created_by === user.id;
  const meta = [
    task.author?.full_name ? `Added by ${task.author.full_name}` : null,
    formatDateTime(task.created_at),
    task.completed_at ? `done ${formatDateTime(task.completed_at)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow={project.name}
        title={task.title}
        description={meta}
        actions={
          <>
            <StatusBadge status={task.status} />
            <LinkButton href={`/projects/${project.id}/board`} variant="secondary">
              Back to board
            </LinkButton>
            {canDelete && (
              <ActionButton
                action={deleteTask.bind(null, id)}
                confirm={`Delete "${task.title}"? This cannot be undone.`}
                variant="danger"
                size="md"
              >
                Delete
              </ActionButton>
            )}
          </>
        }
      />
      <Card>
        <CardBody className="pt-6">
          <TaskForm
            action={updateTask.bind(null, id)}
            task={task}
            members={projectTeam(project)}
            milestones={project.milestones.map((m) => ({ id: m.id, name: m.title }))}
            submitLabel="Save task"
          />
        </CardBody>
      </Card>
    </div>
  );
}
