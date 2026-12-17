import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { requireRole } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Client visits" };

export default async function VisitsPage({ searchParams }: PageProps<"/visits">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const page = parsePage((await searchParams).page);

  const supabase = await createClient();
  // RLS: employees only see their own visits.
  const {
    data: visits,
    count,
    error,
  } = await supabase
    .from("client_visits")
    .select(
      "id, visited_on, location, purpose, clients(name, company), projects(name), profiles!client_visits_employee_id_fkey(full_name), expenses(id)",
      { count: "exact" },
    )
    .order("visited_on", { ascending: false })
    .order("created_at", { ascending: false })
    .range(...pageRange(page));
  if (error) throw error;

  return (
    <>
      <PageHeader
        title={isAdmin ? "Client visits" : "My client visits"}
        description="In-person meetings with clients. Link travel claims to a visit."
        actions={<LinkButton href="/visits/new">Record visit</LinkButton>}
      />
      <Card>
        {visits.length === 0 ? (
          <EmptyState title="No visits recorded" description="Record each client visit with its purpose and outcome." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Client</Th>
                <Th>Purpose</Th>
                {isAdmin && <Th>Visited by</Th>}
                <Th>Travel claimed</Th>
              </tr>
            </thead>
            <tbody>
              {visits.map((v) => (
                <tr key={v.id} className="hover:bg-brand-50/50">
                  <Td className="whitespace-nowrap">{formatDate(v.visited_on)}</Td>
                  <Td>
                    {v.clients ? (v.clients.company ?? v.clients.name) : "—"}
                    {v.projects && <p className="text-muted text-xs">{v.projects.name}</p>}
                  </Td>
                  <Td>
                    <Link href={`/visits/${v.id}`} className="text-brand-700 font-medium hover:underline">
                      {v.purpose}
                    </Link>
                    <p className="text-muted text-xs">{v.location}</p>
                  </Td>
                  {isAdmin && <Td>{v.profiles?.full_name ?? "—"}</Td>}
                  <Td>{v.expenses.length ? "Yes" : <span className="text-muted">No</span>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination basePath="/visits" page={page} totalPages={totalPages(count)} />
    </>
  );
}
