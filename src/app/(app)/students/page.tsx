import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Input } from "@/components/ui/form";
import { Badge, Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { STUDENT_STATUSES } from "@/features/students/schemas";
import { requireRole } from "@/lib/auth/dal";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: PageProps<"/students">) {
  await requireRole("admin");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const status =
    typeof params.status === "string" && (STUDENT_STATUSES as readonly string[]).includes(params.status)
      ? (params.status as (typeof STUDENT_STATUSES)[number])
      : undefined;
  const page = parsePage(params.page);

  const supabase = await createClient();
  let query = supabase
    .from("students")
    .select(
      "id, full_name, email, is_fresher, assessed_level, status, enrollments(status, current_week, tracks(name))",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range(...pageRange(page));

  if (status) query = query.eq("status", status);
  if (q) {
    // Escape PostgREST filter syntax characters before building the OR filter.
    const safe = q.replace(/[%_,().*\\]/g, " ");
    query = query.or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%`);
  }

  const { data: students, count, error } = await query;
  if (error) throw error;
  const pages = totalPages(count);

  return (
    <>
      <PageHeader
        title="Students"
        description={`${count ?? 0} student${count === 1 ? "" : "s"}`}
        actions={<LinkButton href="/students/new">New student</LinkButton>}
      />

      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="Search name or email" className="max-w-xs" aria-label="Search" />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="border-line h-10 rounded-lg border bg-white px-3 text-sm"
          aria-label="Status"
        >
          <option value="">All statuses</option>
          {STUDENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
        <button type="submit" className="border-line hover:bg-brand-50 h-10 rounded-lg border bg-white px-4 text-sm">
          Filter
        </button>
      </form>

      <Card>
        {students.length === 0 ? (
          <EmptyState
            title="No students found"
            description={q || status ? "Try a different search." : "Add your first student or convert a lead."}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Track</Th>
                <Th>Level</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const active = s.enrollments.find((e) => e.status === "active");
                return (
                  <tr key={s.id} className="hover:bg-brand-50/50">
                    <Td>
                      <Link href={`/students/${s.id}`} className="text-brand-700 font-medium hover:underline">
                        {s.full_name}
                      </Link>
                      <p className="text-muted text-xs">{s.email}</p>
                    </Td>
                    <Td>
                      {active ? (
                        <>
                          {active.tracks?.name} <span className="text-muted">· week {active.current_week}</span>
                        </>
                      ) : (
                        <span className="text-muted">Not enrolled</span>
                      )}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {s.assessed_level ? (
                          <Badge tone="blue">{humanize(s.assessed_level)}</Badge>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                        {s.is_fresher && <Badge tone="amber">Fresher</Badge>}
                      </div>
                    </Td>
                    <Td>
                      <StatusBadge status={s.status} />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <Pagination basePath="/students" filters={{ q, status }} page={page} totalPages={pages} />
    </>
  );
}
