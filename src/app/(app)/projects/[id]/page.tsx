import { Check, KanbanSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionButton } from "@/components/ui/action-button";
import { LinkButton } from "@/components/ui/button";
import {
  Avatar,
  Badge,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui/primitives";
import {
  addMember,
  cancelBilling,
  createBilling,
  createMilestone,
  deleteMilestone,
  receiveBilling,
  removeMember,
  setMilestoneStatus,
} from "@/features/projects/actions";
import { BillingForm, MemberForm, MilestoneForm, ReceiveForm } from "@/features/projects/forms";
import { SERVICE_LABELS } from "@/features/projects/labels";
import { getProject, listEmployeeOptions } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { cn, humanize } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const project = await getProject(id);
  if (!project) notFound();

  const supabase = await createClient();
  const today = todayIst();
  const [{ data: tasks }, { data: visits }, billingRes, employees] = await Promise.all([
    supabase.from("tasks").select("status, due_on").eq("project_id", id).limit(10000),
    supabase
      .from("client_visits")
      .select("id, visited_on, purpose, profiles!client_visits_employee_id_fkey(full_name)")
      .eq("project_id", id)
      .order("visited_on", { ascending: false })
      .limit(10),
    isAdmin
      ? supabase
          .from("project_billing")
          .select("*")
          .eq("project_id", id)
          .order("due_on", { nullsFirst: false })
          .order("created_at")
      : Promise.resolve({ data: null }),
    isAdmin ? listEmployeeOptions() : Promise.resolve([]),
  ]);

  const allTasks = tasks ?? [];
  const done = allTasks.filter((t) => t.status === "done").length;
  const open = allTasks.length - done;
  const overdue = allTasks.filter((t) => t.status !== "done" && t.due_on && t.due_on < today).length;
  const pct = allTasks.length ? Math.round((done / allTasks.length) * 100) : 0;

  const billing = billingRes.data ?? [];
  const live = billing.filter((b) => b.status !== "cancelled");
  const contract = live.reduce((s, b) => s + b.amount_paise, 0);
  const received = live.filter((b) => b.status === "received").reduce((s, b) => s + b.amount_paise, 0);
  const memberIds = new Set(project.project_members.map((m) => m.employee_id));
  const addable = employees.filter((e) => !memberIds.has(e.id));
  const milestoneOptions = project.milestones.map((m) => ({ id: m.id, name: m.title }));
  const clientName = project.clients ? (project.clients.company ?? project.clients.name) : null;

  return (
    <>
      <PageHeader
        eyebrow={clientName ?? "Internal project"}
        title={project.name}
        description={[
          SERVICE_LABELS[project.service],
          project.due_on ? `due ${formatDate(project.due_on)}` : null,
          project.completed_on ? `completed ${formatDate(project.completed_on)}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <StatusBadge status={project.status} />
            {isAdmin && (
              <LinkButton href={`/projects/${id}/edit`} variant="secondary">
                Edit
              </LinkButton>
            )}
            <LinkButton href={`/projects/${id}/board`}>
              <KanbanSquare className="size-4" aria-hidden />
              Task board
            </LinkButton>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Progress" value={`${pct}%`} hint={`${done} of ${allTasks.length} tasks done`} />
        <StatCard label="Open tasks" value={open} hint="To do, in progress or in review" />
        <StatCard label="Overdue tasks" value={overdue} hint="Past their due date" tone={overdue ? "red" : "blue"} />
        {isAdmin ? (
          <StatCard
            label="Received"
            value={formatINR(received)}
            hint={contract ? `of ${formatINR(contract)} billed` : "No billing yet"}
            tone="green"
          />
        ) : (
          <StatCard label="Team" value={project.project_members.length} hint="People on this project" />
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {project.description && (
            <Card>
              <CardHeader title="About" />
              <CardBody>
                <p className="text-ink text-sm whitespace-pre-line">{project.description}</p>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Milestones" description="Delivery checkpoints" />
            <CardBody className="space-y-4">
              {project.milestones.length === 0 ? (
                <p className="text-muted text-sm">No milestones yet.</p>
              ) : (
                <ol className="space-y-2">
                  {project.milestones.map((m) => {
                    const late = m.status !== "completed" && m.due_on && m.due_on < today;
                    return (
                      <li
                        key={m.id}
                        className="ring-line/70 flex flex-wrap items-center gap-3 rounded-2xl bg-white/80 p-3 ring-1"
                      >
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-full",
                            m.status === "completed"
                              ? "bg-navy-900 text-white"
                              : "text-muted ring-line bg-white ring-1",
                          )}
                          aria-hidden
                        >
                          {m.status === "completed" ? <Check className="size-3.5" /> : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-ink text-sm font-medium">{m.title}</p>
                          <p className={cn("text-xs", late ? "font-medium text-rose-700" : "text-muted")}>
                            {m.status === "completed"
                              ? `Completed ${formatDate(m.completed_on)}`
                              : m.due_on
                                ? `${late ? "Overdue · " : "Due "}${formatDate(m.due_on)}`
                                : "No due date"}
                          </p>
                        </div>
                        <StatusBadge status={m.status} />
                        {isAdmin && (
                          <div className="flex gap-1">
                            {m.status === "planned" && (
                              <ActionButton action={setMilestoneStatus.bind(null, id, m.id, "in_progress")}>
                                Start
                              </ActionButton>
                            )}
                            {m.status !== "completed" ? (
                              <ActionButton action={setMilestoneStatus.bind(null, id, m.id, "completed")}>
                                Complete
                              </ActionButton>
                            ) : (
                              <ActionButton action={setMilestoneStatus.bind(null, id, m.id, "in_progress")}>
                                Reopen
                              </ActionButton>
                            )}
                            <ActionButton
                              action={deleteMilestone.bind(null, id, m.id)}
                              confirm={`Remove the milestone "${m.title}"? Its tasks stay on the board.`}
                              variant="ghost"
                            >
                              Remove
                            </ActionButton>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
              {isAdmin && (
                <div className="border-line border-t pt-4">
                  <MilestoneForm action={createMilestone.bind(null, id)} />
                </div>
              )}
            </CardBody>
          </Card>

          {isAdmin && (
            <Card>
              <CardHeader
                title="Billing"
                description={
                  contract
                    ? `${formatINR(received)} received of ${formatINR(contract)} · ${formatINR(contract - received)} due`
                    : "What the client pays, and when"
                }
              />
              <CardBody className="space-y-4">
                {billing.length === 0 ? (
                  <p className="text-muted text-sm">No billing lines yet. Add the advance and milestone payments.</p>
                ) : (
                  <ul className="divide-line divide-y">
                    {billing.map((b) => {
                      const milestone = project.milestones.find((m) => m.id === b.milestone_id);
                      const late = b.status === "due" && b.due_on && b.due_on < today;
                      return (
                        <li key={b.id} className="py-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="min-w-0 flex-1">
                              <p
                                className={cn(
                                  "text-ink text-sm font-medium",
                                  b.status === "cancelled" && "text-muted line-through",
                                )}
                              >
                                {b.title}
                              </p>
                              <p className={cn("text-xs", late ? "font-medium text-rose-700" : "text-muted")}>
                                {[
                                  milestone?.title,
                                  b.status === "received"
                                    ? `Received ${formatDate(b.received_on)}${b.payment_method ? ` · ${b.payment_method === "upi" ? "UPI" : humanize(b.payment_method)}` : ""}${b.reference ? ` · ${b.reference}` : ""}`
                                    : b.due_on
                                      ? `${late ? "Overdue · " : "Due "}${formatDate(b.due_on)}`
                                      : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            <span className="text-ink text-sm font-semibold">{formatINR(b.amount_paise)}</span>
                            <StatusBadge
                              status={b.status === "received" ? "paid" : b.status === "due" ? "pending" : "cancelled"}
                            />
                            {b.status === "due" && (
                              <ActionButton
                                action={cancelBilling.bind(null, id, b.id)}
                                confirm={`Cancel "${b.title}"? It will no longer count as due.`}
                                variant="ghost"
                              >
                                Cancel
                              </ActionButton>
                            )}
                          </div>
                          {b.status === "due" && (
                            <ReceiveForm action={receiveBilling.bind(null, id, b.id)} today={today} />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="border-line border-t pt-4">
                  <BillingForm action={createBilling.bind(null, id)} milestones={milestoneOptions} />
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              title="Team"
              description={`${project.project_members.length} ${project.project_members.length === 1 ? "person" : "people"}`}
            />
            <CardBody className="space-y-4">
              {project.project_members.length === 0 ? (
                <p className="text-muted text-sm">Nobody is on this project yet.</p>
              ) : (
                <ul className="space-y-3">
                  {project.project_members.map((m) => {
                    const name = m.profiles?.full_name ?? "Team member";
                    return (
                      <li key={m.employee_id} className="flex items-center gap-3">
                        <Avatar name={name} size="sm" />
                        <div className="min-w-0 flex-1">
                          {isAdmin ? (
                            <Link
                              href={`/employees/${m.employee_id}`}
                              className="text-ink text-sm font-medium hover:underline"
                            >
                              {name}
                            </Link>
                          ) : (
                            <p className="text-ink text-sm font-medium">{name}</p>
                          )}
                          {m.role && <p className="text-muted text-xs">{m.role}</p>}
                        </div>
                        {m.employee_id === user.id && <Badge tone="blue">You</Badge>}
                        {isAdmin && (
                          <ActionButton
                            action={removeMember.bind(null, id, m.employee_id)}
                            confirm={`Remove ${name} from this project? Their open tasks become unassigned.`}
                            variant="ghost"
                          >
                            Remove
                          </ActionButton>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {isAdmin && (
                <div className="border-line border-t pt-4">
                  <MemberForm action={addMember.bind(null, id)} employees={addable} />
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Client visits"
              actions={
                project.client_id ? (
                  <Link
                    href={`/visits/new?client=${project.client_id}&project=${id}`}
                    className="text-brand-700 text-sm font-medium hover:underline"
                  >
                    Record visit
                  </Link>
                ) : undefined
              }
            />
            {(visits ?? []).length === 0 ? (
              <EmptyState
                title="No visits"
                description={project.client_id ? undefined : "Internal projects have no client visits."}
              />
            ) : (
              <ul className="divide-line divide-y px-6 pb-4">
                {(visits ?? []).map((v) => (
                  <li key={v.id} className="py-3">
                    <Link href={`/visits/${v.id}`} className="text-brand-700 text-sm font-medium hover:underline">
                      {v.purpose}
                    </Link>
                    <p className="text-muted text-xs">
                      {formatDate(v.visited_on)} · {v.profiles?.full_name ?? "—"}
                    </p>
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
