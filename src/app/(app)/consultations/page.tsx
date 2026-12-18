import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, StatusBadge, SummaryTile, Table, Td, Th } from "@/components/ui/primitives";
import { MODE_LABELS } from "@/features/appointments/schemas";
import { requireRole } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dates";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Consultations" };

const VIEWS = {
  upcoming: { label: "Upcoming", dot: "bg-blue-400" },
  completed: { label: "Completed", dot: "bg-cyan-400" },
  cancelled: { label: "Cancelled", dot: "bg-slate-400" },
  no_show: { label: "No show", dot: "bg-rose-400" },
  all: { label: "All", dot: undefined },
} as const;
type View = keyof typeof VIEWS;

export default async function ConsultationsPage({ searchParams }: PageProps<"/consultations">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const params = await searchParams;
  const view: View = typeof params.view === "string" && params.view in VIEWS ? (params.view as View) : "upcoming";
  const page = parsePage(params.page);

  const supabase = await createClient();
  // RLS: employees only see the consultations they host.
  let query = supabase
    .from("consultations")
    .select(
      "id, topic, scheduled_at, duration_minutes, mode, status, contact_name, contact_phone, clients(name, company), host:profiles!consultations_host_id_fkey(full_name)",
      { count: "exact" },
    )
    .order("scheduled_at", { ascending: view === "upcoming" })
    .order("id")
    .range(...pageRange(page));
  if (view === "upcoming") query = query.eq("status", "scheduled");
  else if (view !== "all") query = query.eq("status", view);

  const count = (status: "scheduled" | "completed" | "no_show") =>
    supabase.from("consultations").select("id", { count: "exact", head: true }).eq("status", status);
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 86_400_000).toISOString();

  const [{ data: rows, count: total, error }, scheduled, thisWeek, completed, noShow] = await Promise.all([
    query,
    count("scheduled"),
    count("scheduled").gte("scheduled_at", now.toISOString()).lt("scheduled_at", weekAhead),
    count("completed"),
    count("no_show"),
  ]);
  if (error) throw error;

  return (
    <>
      <PageHeader
        title={isAdmin ? "Consultations" : "My consultations"}
        description="Calls and meetings with clients and prospects."
        actions={
          <LinkButton
            href="/consultations/new"
            className="bg-tile-rose text-rose-900 ring-1 ring-rose-200 ring-inset hover:bg-rose-200"
          >
            Book consultation
          </LinkButton>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile
          title="Upcoming"
          count={scheduled.count ?? 0}
          hint="Still to happen"
          href="/consultations"
          tone="sky"
        />
        <SummaryTile
          title="Next 7 days"
          count={thisWeek.count ?? 0}
          hint="Booked this week"
          href="/consultations"
          tone="indigo"
        />
        <SummaryTile
          title="Completed"
          count={completed.count ?? 0}
          hint="Held so far"
          href="/consultations?view=completed"
          tone="cyan"
        />
        <SummaryTile
          title="No shows"
          count={noShow.count ?? 0}
          hint="They did not join"
          href="/consultations?view=no_show"
          tone="rose"
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter consultations">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Link
            key={v}
            href={v === "upcoming" ? "/consultations" : `/consultations?view=${v}`}
            role="tab"
            aria-selected={view === v}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ring-inset",
              view === v
                ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
                : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
            )}
          >
            {VIEWS[v].dot && <span aria-hidden className={cn("size-2 rounded-full", VIEWS[v].dot)} />}
            {VIEWS[v].label}
          </Link>
        ))}
      </div>

      <Card>
        {rows.length === 0 ? (
          <EmptyState
            title={view === "upcoming" ? "Nothing booked" : "No consultations here"}
            description="Book a call or meeting with a client or a prospect."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Topic</Th>
                <Th>With</Th>
                <Th>How</Th>
                {isAdmin && <Th>Host</Th>}
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                // The topic link stretches over the row, so any cell opens it.
                <tr key={c.id} className="relative">
                  <Td className="whitespace-nowrap">
                    {formatDateTime(c.scheduled_at)}
                    <p className="text-muted text-xs">{c.duration_minutes} min</p>
                  </Td>
                  <Td>
                    <Link
                      href={`/consultations/${c.id}`}
                      className="text-brand-700 font-medium after:absolute after:inset-0 hover:underline"
                    >
                      {c.topic}
                    </Link>
                  </Td>
                  <Td>
                    {c.clients ? (c.clients.company ?? c.clients.name) : (c.contact_name ?? "—")}
                    <p className="text-muted text-xs">{c.clients ? (c.contact_name ?? "Client") : "Prospect"}</p>
                  </Td>
                  <Td className="whitespace-nowrap">{MODE_LABELS[c.mode]}</Td>
                  {isAdmin && <Td>{c.host?.full_name ?? "—"}</Td>}
                  <Td>
                    <StatusBadge status={c.status} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination
        basePath="/consultations"
        filters={{ view: view === "upcoming" ? undefined : view }}
        page={page}
        totalPages={totalPages(total)}
      />
    </>
  );
}
