import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  StatusBadge,
  SummaryTile,
  Table,
  Td,
  Th,
} from "@/components/ui/primitives";
import { LEAD_STATUS_HINTS, LEAD_STATUS_TILES, LEAD_STATUSES, type LeadStatus } from "@/features/leads/schemas";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Leads" };

/** "active" = not junk and not yet a student; "converted" = has a student. */
type View = "active" | "all" | "converted" | LeadStatus;

const COLUMNS =
  "id, full_name, phone, email, status, details, next_follow_up_on, source, created_at, tracks(name)" as const;

function parseView(value: unknown): View {
  if (value === "all" || value === "converted") return value;
  if (typeof value === "string" && (LEAD_STATUSES as readonly string[]).includes(value)) return value as LeadStatus;
  return "active";
}

export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  await requireRole("admin");
  const params = await searchParams;
  const view = parseView(params.status);
  const page = parsePage(params.page);

  const supabase = await createClient();
  // students is one-to-one (students.lead_id is unique): null until converted.
  let query =
    view === "converted"
      ? supabase.from("leads").select(`${COLUMNS}, students!inner(id)`, { count: "exact" })
      : supabase.from("leads").select(`${COLUMNS}, students(id)`, { count: "exact" });
  query = query
    .order("created_at", { ascending: false })
    .order("id")
    .range(...pageRange(page));
  if (view === "active") query = query.neq("status", "junk").is("students", null);
  else if (view !== "all" && view !== "converted") query = query.eq("status", view);

  // Open leads (not yet students) per status, for the tiles. Small indexed counts.
  const tileStatuses = Object.keys(LEAD_STATUS_TILES) as (keyof typeof LEAD_STATUS_TILES)[];
  const [{ data: leads, count, error }, ...tileCounts] = await Promise.all([
    query,
    ...tileStatuses.map((s) =>
      supabase
        .from("leads")
        .select("id, students(id)", { count: "exact", head: true })
        .eq("status", s)
        .is("students", null),
    ),
  ]);
  if (error) throw error;
  const today = todayIst();

  const tabs: { view: View; label: string }[] = [
    { view: "active", label: "Active" },
    ...LEAD_STATUSES.map((s) => ({ view: s, label: humanize(s) })),
    { view: "converted", label: "Converted" },
    { view: "all", label: "All" },
  ];

  return (
    <>
      <PageHeader
        title="Leads"
        description="Enquiries before they become students. Click a lead to see everything about it."
        actions={
          <LinkButton
            href="/leads/new"
            className="bg-tile-rose text-rose-900 ring-1 ring-rose-200 ring-inset hover:bg-rose-200"
          >
            New lead
          </LinkButton>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {tileStatuses.map((s, i) => (
          <SummaryTile
            key={s}
            title={`${humanize(s)} leads`}
            count={tileCounts[i].count ?? 0}
            hint={LEAD_STATUS_HINTS[s]}
            href={`/leads?status=${s}`}
            tone={LEAD_STATUS_TILES[s]}
          />
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {tabs.map((t) => (
          <FilterLink
            key={t.view}
            href={t.view === "active" ? "/leads" : `/leads?status=${t.view}`}
            active={view === t.view}
            dot={DOTS[t.view]}
          >
            {t.label}
          </FilterLink>
        ))}
      </div>

      <Card>
        {leads.length === 0 ? (
          <EmptyState title="No leads here" description="New enquiries you add will appear in this list." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Mobile number</Th>
                <Th>Email</Th>
                <Th>Status</Th>
                <Th>Details</Th>
                <Th>Follow-up</Th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                // The name link stretches over the whole row, so any cell opens the lead.
                <tr key={lead.id} className="relative cursor-pointer">
                  <Td className="min-w-36">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="text-brand-700 font-medium after:absolute after:inset-0 hover:underline"
                    >
                      {lead.full_name}
                    </Link>
                    <p className="text-muted text-xs">
                      {[lead.tracks?.name, lead.source].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </Td>
                  <Td className="whitespace-nowrap">{lead.phone ?? "—"}</Td>
                  <Td className="max-w-44 truncate">{lead.email ?? "—"}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={lead.status} />
                      {lead.students && <Badge tone="green">Student</Badge>}
                    </div>
                  </Td>
                  <Td className="text-muted max-w-xs min-w-56">
                    <p className="line-clamp-2 text-sm" title={lead.details ?? undefined}>
                      {lead.details ?? "—"}
                    </p>
                  </Td>
                  <Td
                    className={cn(
                      "whitespace-nowrap",
                      lead.next_follow_up_on &&
                        lead.next_follow_up_on <= today &&
                        !lead.students &&
                        "text-danger font-medium",
                    )}
                  >
                    {formatDate(lead.next_follow_up_on)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination
        basePath="/leads"
        filters={{ status: view === "active" ? undefined : view }}
        page={page}
        totalPages={totalPages(count)}
      />
    </>
  );
}

/** Colour dot per tab, matching the tiles and badges. */
const DOTS: Partial<Record<View, string>> = {
  hot: "bg-rose-400",
  warm: "bg-indigo-400",
  cold: "bg-blue-400",
  unqualified: "bg-cyan-400",
  future: "bg-amber-400",
  junk: "bg-slate-400",
  converted: "bg-emerald-400",
};

function FilterLink({
  href,
  active,
  dot,
  children,
}: {
  href: string;
  active: boolean;
  dot?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ring-inset",
        active
          ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
          : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
      )}
    >
      {dot && <span aria-hidden className={cn("size-2 rounded-full", dot)} />}
      {children}
    </Link>
  );
}
