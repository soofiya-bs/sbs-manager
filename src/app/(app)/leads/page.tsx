import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { LEAD_STATUSES } from "@/features/leads/schemas";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  await requireRole("admin");
  const params = await searchParams;
  const status =
    typeof params.status === "string" && (LEAD_STATUSES as readonly string[]).includes(params.status)
      ? (params.status as (typeof LEAD_STATUSES)[number])
      : undefined;
  const page = parsePage(params.page);

  const supabase = await createClient();
  let query = supabase
    .from("leads")
    .select("id, full_name, email, phone, status, next_follow_up_on, source, tracks(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .range(...pageRange(page));
  if (status) query = query.eq("status", status);
  else query = query.not("status", "in", "(converted,lost)");

  const { data: leads, count, error } = await query;
  if (error) throw error;
  const today = todayIst();

  return (
    <>
      <PageHeader
        title="Leads"
        description="Enquiries before they become students."
        actions={<LinkButton href="/leads/new">New lead</LinkButton>}
      />

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        <FilterLink href="/leads" active={!status}>
          Open
        </FilterLink>
        {LEAD_STATUSES.map((s) => (
          <FilterLink key={s} href={`/leads?status=${s}`} active={status === s}>
            {humanize(s)}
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
                <Th>Contact</Th>
                <Th>Interested in</Th>
                <Th>Status</Th>
                <Th>Follow-up</Th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id} className="hover:bg-brand-50/50">
                  <Td>
                    <Link href={`/leads/${lead.id}`} className="text-brand-700 font-medium hover:underline">
                      {lead.full_name}
                    </Link>
                    {lead.source && <p className="text-muted text-xs">{lead.source}</p>}
                  </Td>
                  <Td>
                    <p>{lead.email ?? "—"}</p>
                    <p className="text-muted text-xs">{lead.phone}</p>
                  </Td>
                  <Td>{lead.tracks?.name ?? "—"}</Td>
                  <Td>
                    <StatusBadge status={lead.status} />
                  </Td>
                  <Td
                    className={cn(
                      lead.next_follow_up_on && lead.next_follow_up_on <= today && "text-danger font-medium",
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
      <Pagination basePath="/leads" filters={{ status }} page={page} totalPages={totalPages(count)} />
    </>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={active}
      className={cn(
        "rounded-full px-3 py-1 text-sm ring-1 ring-inset",
        active
          ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
          : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
      )}
    >
      {children}
    </Link>
  );
}
