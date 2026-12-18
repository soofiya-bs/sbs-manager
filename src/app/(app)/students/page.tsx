import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  SummaryTile,
  Table,
  Td,
  Th,
  type TileTone,
} from "@/components/ui/primitives";
import { STUDENT_STATUSES } from "@/features/students/schemas";
import { requireRole } from "@/lib/auth/dal";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import type { Enums } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { cn, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Students" };

type StudentStatus = Enums<"student_status">;

/** Dashboard tile colour per status; badges and tab dots use the same colour. */
const STATUS_STYLE: Record<
  StudentStatus,
  { tile: TileTone; badge: "amber" | "blue" | "indigo" | "cyan" | "red"; dot: string; hint: string }
> = {
  orientation_pending: { tile: "amber", badge: "amber", dot: "bg-amber-400", hint: "Waiting for orientation" },
  active: { tile: "sky", badge: "blue", dot: "bg-blue-400", hint: "Learning weekly" },
  paused: { tile: "indigo", badge: "indigo", dot: "bg-indigo-400", hint: "On a break" },
  completed: { tile: "cyan", badge: "cyan", dot: "bg-cyan-400", hint: "Finished the roadmap" },
  dropped: { tile: "rose", badge: "red", dot: "bg-rose-400", hint: "Left the programme" },
};

const LEVEL_TONES: Record<Enums<"skill_level">, "cyan" | "indigo" | "blue"> = {
  beginner: "cyan",
  intermediate: "indigo",
  advanced: "blue",
};

export default async function StudentsPage({ searchParams }: PageProps<"/students">) {
  await requireRole("admin");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const status =
    typeof params.status === "string" && (STUDENT_STATUSES as readonly string[]).includes(params.status)
      ? (params.status as StudentStatus)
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

  // Per-status totals for the tiles (cheap indexed counts, independent of the search).
  const [{ data: students, count, error }, ...statusCounts] = await Promise.all([
    query,
    ...STUDENT_STATUSES.map((s) =>
      supabase.from("students").select("id", { count: "exact", head: true }).eq("status", s),
    ),
  ]);
  if (error) throw error;
  const pages = totalPages(count);
  const filterHref = (s?: StudentStatus) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (s) search.set("status", s);
    const qs = search.toString();
    return qs ? `/students?${qs}` : "/students";
  };

  return (
    <>
      <PageHeader
        title="Students"
        description={`${count ?? 0} student${count === 1 ? "" : "s"}${status ? ` · ${humanize(status).toLowerCase()}` : ""}`}
        actions={
          <LinkButton
            href="/students/new"
            className="bg-tile-rose text-rose-900 ring-1 ring-rose-200 ring-inset hover:bg-rose-200"
          >
            New student
          </LinkButton>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {STUDENT_STATUSES.map((s, i) => (
          <SummaryTile
            key={s}
            title={humanize(s)}
            count={statusCounts[i].count ?? 0}
            hint={STATUS_STYLE[s].hint}
            href={filterHref(s)}
            tone={STATUS_STYLE[s].tile}
          />
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form role="search" className="w-full max-w-xs">
          {status && <input type="hidden" name="status" value={status} />}
          <label className="shadow-soft flex h-10 items-center gap-2 rounded-full bg-white/85 px-4 ring-1 ring-white">
            <Search className="text-muted size-4" aria-hidden />
            <span className="sr-only">Search students</span>
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search name or email"
              className="h-auto border-0 bg-transparent p-0 focus:ring-0"
            />
          </label>
        </form>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
          <FilterLink href={filterHref()} active={!status}>
            All
          </FilterLink>
          {STUDENT_STATUSES.map((s) => (
            <FilterLink key={s} href={filterHref(s)} active={status === s} dot={STATUS_STYLE[s].dot}>
              {humanize(s)}
            </FilterLink>
          ))}
        </div>
      </div>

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
                  // The name link stretches over the whole row, so any cell opens the student.
                  <tr key={s.id} className="relative cursor-pointer">
                    <Td>
                      <Link
                        href={`/students/${s.id}`}
                        className="text-brand-700 font-medium after:absolute after:inset-0 hover:underline"
                      >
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
                          <Badge tone={LEVEL_TONES[s.assessed_level]}>{humanize(s.assessed_level)}</Badge>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                        {s.is_fresher && <Badge tone="amber">Fresher</Badge>}
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={STATUS_STYLE[s.status].badge}>{humanize(s.status)}</Badge>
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
