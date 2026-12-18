import type { Metadata } from "next";
import Link from "next/link";

import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { StudentReviewList } from "@/features/mentorship/student-review-view";
import { requireReviewerAccess, requireUser } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reviews" };

const VIEWS = {
  upcoming: "Upcoming",
  awaiting: "Awaiting scorecard",
  completed: "Completed",
  all: "All",
} as const;
type View = keyof typeof VIEWS;

export default async function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  if ((await requireUser()).role === "student") return <StudentReviewList />;
  const user = await requireReviewerAccess();
  const params = await searchParams;
  const view: View = typeof params.view === "string" && params.view in VIEWS ? (params.view as View) : "upcoming";
  const mine = user.role === "reviewer" || params.mine === "1";
  const page = parsePage(params.page);

  const supabase = await createClient();
  const now = new Date().toISOString();
  let query = supabase
    .from("reviews")
    .select(
      "id, week_number, attempt, scheduled_at, duration_minutes, status, outcome, price_paise, reviewer_id, reviewers(profiles(full_name)), enrollments(students(full_name), tracks(name))",
      { count: "exact" },
    )
    .range(...pageRange(page));

  if (mine) query = query.eq("reviewer_id", user.id);
  if (view === "upcoming") query = query.eq("status", "scheduled").gte("scheduled_at", now).order("scheduled_at");
  else if (view === "awaiting") query = query.eq("status", "scheduled").lt("scheduled_at", now).order("scheduled_at");
  else if (view === "completed") query = query.eq("status", "completed").order("scheduled_at", { ascending: false });
  else query = query.order("scheduled_at", { ascending: false });
  query = query.order("id");

  const { data: reviews, count, error } = await query;
  if (error) throw error;

  const href = (v: View) => `/reviews?view=${v}${user.role === "admin" && mine ? "&mine=1" : ""}`;

  return (
    <>
      <PageHeader
        title={user.role === "admin" ? "Reviews" : "My reviews"}
        description="Weekly reviews. Open a review to see the student's profile and submit the scorecard."
        actions={
          user.role === "admin" && user.isReviewer ? (
            <Link
              href={mine ? `/reviews?view=${view}` : `/reviews?view=${view}&mine=1`}
              className="text-brand-700 text-sm hover:underline"
            >
              {mine ? "Show all reviewers" : "Only mine"}
            </Link>
          ) : null
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Link
            key={v}
            href={href(v)}
            aria-current={v === view ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1 text-sm ring-1 ring-inset",
              v === view
                ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
                : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
            )}
          >
            {VIEWS[v]}
          </Link>
        ))}
      </div>
      <Card>
        {reviews.length === 0 ? (
          <EmptyState title="No reviews here" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Week</Th>
                <Th>When</Th>
                {!mine && <Th>Reviewer</Th>}
                {user.role === "admin" && <Th>Price</Th>}
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((r) => (
                <tr key={r.id} className="hover:bg-brand-50/50">
                  <Td>
                    <Link href={`/reviews/${r.id}`} className="text-brand-700 font-medium hover:underline">
                      {r.enrollments?.students?.full_name ?? "Student"}
                    </Link>
                    <p className="text-muted text-xs">{r.enrollments?.tracks?.name}</p>
                  </Td>
                  <Td>
                    Week {r.week_number}
                    {r.attempt > 1 && <span className="text-muted text-xs"> · attempt {r.attempt}</span>}
                  </Td>
                  <Td>
                    {formatDateTime(r.scheduled_at)}
                    <p className="text-muted text-xs">{r.duration_minutes} min</p>
                  </Td>
                  {!mine && <Td>{r.reviewers?.profiles?.full_name ?? "—"}</Td>}
                  {user.role === "admin" && <Td>{formatINR(r.price_paise)}</Td>}
                  <Td>
                    <StatusBadge status={r.outcome ?? r.status} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination
        basePath="/reviews"
        filters={{ view, mine: user.role === "admin" && mine ? "1" : undefined }}
        page={page}
        totalPages={totalPages(count)}
      />
    </>
  );
}
