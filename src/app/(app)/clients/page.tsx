import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { requireRole } from "@/lib/auth/dal";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  await requireRole("admin");
  const params = await searchParams;
  const page = parsePage(params.page);
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";

  const supabase = await createClient();
  let query = supabase
    .from("clients")
    .select("id, name, company, city, email, projects(id, status)", { count: "exact" });
  if (q) {
    const pattern = `%${q.replace(/[%_\\,()]/g, " ")}%`;
    query = query.or(`name.ilike.${pattern},company.ilike.${pattern}`);
  }
  const {
    data: clients,
    count,
    error,
  } = await query
    .order("name")
    .order("id")
    .range(...pageRange(page));
  if (error) throw error;

  return (
    <>
      <PageHeader
        title="Clients"
        description="Companies and people SBS builds for."
        actions={<LinkButton href="/clients/new">Add client</LinkButton>}
      />
      <form className="mb-4 flex gap-2" role="search">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search by name or company"
          aria-label="Search clients"
          className="border-line h-9 w-72 rounded-full border bg-white px-4 text-sm"
        />
        <button type="submit" className="border-line hover:bg-brand-50 h-9 rounded-full border bg-white px-4 text-sm">
          Search
        </button>
      </form>
      <Card>
        {clients.length === 0 ? (
          <EmptyState
            title={q ? "No clients match" : "No clients yet"}
            description={q ? undefined : "Add a client before creating their project."}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Client</Th>
                <Th>City</Th>
                <Th>Email</Th>
                <Th className="text-right">Active projects</Th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id} className="hover:bg-brand-50/50">
                  <Td>
                    <Link href={`/clients/${c.id}`} className="text-brand-700 font-medium hover:underline">
                      {c.company ?? c.name}
                    </Link>
                    {c.company && <p className="text-muted text-xs">{c.name}</p>}
                  </Td>
                  <Td>{c.city ?? "—"}</Td>
                  <Td>{c.email ?? "—"}</Td>
                  <Td className="text-right">{c.projects.filter((p) => p.status === "active").length}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination basePath="/clients" filters={{ q: q || undefined }} page={page} totalPages={totalPages(count)} />
    </>
  );
}
