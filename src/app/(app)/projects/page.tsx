import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { FilterPills } from "@/components/ui/filter-pills";
import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { PROJECT_STATUS_LABELS, SERVICE_LABELS } from "@/features/projects/labels";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { Constants } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Projects" };

const STATUSES = Constants.public.Enums.project_status;
type Status = (typeof STATUSES)[number];

export default async function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const params = await searchParams;
  const status =
    typeof params.status === "string" && (STATUSES as readonly string[]).includes(params.status)
      ? (params.status as Status)
      : undefined;
  const page = parsePage(params.page);
  const today = todayIst();

  const supabase = await createClient();
  // RLS shows employees only the projects they are members of.
  let query = supabase
    .from("projects")
    .select("id, name, service, status, due_on, clients(name, company), project_members(count)", { count: "exact" });
  query = status ? query.eq("status", status) : query.in("status", ["proposed", "active", "on_hold"]);
  const {
    data: projects,
    count,
    error,
  } = await query
    .order("due_on", { ascending: true, nullsFirst: false })
    .order("name")
    .range(...pageRange(page));
  if (error) throw error;

  // Progress = done / all tasks, for the projects on this page only.
  const ids = projects.map((p) => p.id);
  const { data: tasks } = ids.length
    ? await supabase.from("tasks").select("project_id, status").in("project_id", ids).limit(10000)
    : { data: [] };
  const progress = new Map<string, { done: number; total: number }>();
  for (const t of tasks ?? []) {
    const p = progress.get(t.project_id) ?? { done: 0, total: 0 };
    p.total += 1;
    if (t.status === "done") p.done += 1;
    progress.set(t.project_id, p);
  }

  return (
    <>
      <PageHeader
        title={isAdmin ? "Projects" : "My projects"}
        description={isAdmin ? "Client and internal work in progress." : "Projects you are part of."}
        actions={isAdmin ? <LinkButton href="/projects/new">New project</LinkButton> : undefined}
      />
      <div className="mb-4">
        <FilterPills
          label="Project status"
          items={[
            { href: "/projects", label: "Open", active: !status },
            ...STATUSES.map((s) => ({
              href: `/projects?status=${s}`,
              label: PROJECT_STATUS_LABELS[s],
              active: s === status,
            })),
          ]}
        />
      </div>
      <Card>
        {projects.length === 0 ? (
          <EmptyState
            title="No projects here"
            description={isAdmin ? "Create a project and add your team." : "An admin will add you to projects."}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Project</Th>
                <Th>Client</Th>
                <Th>Progress</Th>
                <Th>Due</Th>
                <Th>Team</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => {
                const prog = progress.get(p.id);
                const pct = prog?.total ? Math.round((prog.done / prog.total) * 100) : 0;
                const overdue = p.due_on && p.due_on < today && p.status === "active";
                return (
                  <tr key={p.id} className="hover:bg-brand-50/50">
                    <Td>
                      <Link href={`/projects/${p.id}`} className="text-brand-700 font-medium hover:underline">
                        {p.name}
                      </Link>
                      <p className="text-muted text-xs">{SERVICE_LABELS[p.service]}</p>
                    </Td>
                    <Td>
                      {p.clients ? (p.clients.company ?? p.clients.name) : <span className="text-muted">Internal</span>}
                    </Td>
                    <Td className="w-44">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100" aria-hidden>
                          <div className="bg-brand-600 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-muted w-16 text-right text-xs">
                          {prog?.total ? `${prog.done}/${prog.total}` : "No tasks"}
                        </span>
                      </div>
                    </Td>
                    <Td className={cn("whitespace-nowrap", overdue && "font-medium text-rose-700")}>
                      {p.due_on ? formatDate(p.due_on) : "—"}
                    </Td>
                    <Td>{p.project_members[0]?.count ?? 0}</Td>
                    <Td>
                      <StatusBadge status={p.status} />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination basePath="/projects" filters={{ status }} page={page} totalPages={totalPages(count)} />
    </>
  );
}
