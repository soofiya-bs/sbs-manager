import { CalendarClock, Clock, User, Video } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClasses } from "@/components/ui/button";
import {
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
  Table,
  Td,
  Th,
} from "@/components/ui/primitives";
import { formatDateTime, startsMoreThan } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { safeHref } from "@/lib/utils";

import { ResourceList } from "./resource-list";
import { ScorecardView } from "./scorecard-view";

/** One review as the student sees it. RLS limits every query to their own data. */
export async function StudentReviewView({ reviewId }: { reviewId: string }) {
  const supabase = await createClient();
  const { data: review } = await supabase
    .from("reviews")
    .select(
      "id, week_number, attempt, scheduled_at, duration_minutes, status, outcome, meeting_url, reviewer_id, enrollment_id, enrollments(tracks(name)), review_scorecards(*)",
    )
    .eq("id", reviewId)
    .maybeSingle();
  if (!review) notFound();

  const [{ data: reviewer }, { data: roadmapModule }, { data: payment }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", review.reviewer_id).maybeSingle(),
    supabase
      .from("roadmap_modules")
      .select("title, objectives, deliverables, resources, submission_url, submission_note, submitted_at")
      .eq("enrollment_id", review.enrollment_id)
      .eq("week_number", review.week_number)
      .maybeSingle(),
    supabase
      .from("payments")
      .select("id, status, amount_paise")
      .eq("review_id", review.id)
      .neq("status", "cancelled")
      .maybeSingle(),
  ]);

  // Hidden scorecards are filtered out by RLS.
  const scorecard = Array.isArray(review.review_scorecards) ? review.review_scorecards[0] : review.review_scorecards;
  const meeting = safeHref(review.meeting_url);
  // Keep the join button for a while after the start, in case the session runs late.
  const upcoming = review.status === "scheduled" && startsMoreThan(review.scheduled_at, -120);
  const work = safeHref(roadmapModule?.submission_url);

  return (
    <div className="max-w-5xl">
      <PageHeader
        eyebrow={
          <Link href="/reviews" className="hover:underline">
            My reviews
          </Link>
        }
        title={`Week ${review.week_number} review${review.attempt > 1 ? ` · attempt ${review.attempt}` : ""}`}
        description={review.enrollments?.tracks?.name}
        actions={<StatusBadge status={review.outcome ?? review.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Feedback" description="Scores and notes from your reviewer" />
            <CardBody>
              {scorecard ? (
                <ScorecardView scorecard={scorecard} />
              ) : review.status === "completed" ? (
                <p className="text-muted text-sm">Your reviewer has not shared written feedback for this session.</p>
              ) : (
                <p className="text-muted text-sm">Your scorecard appears here after the review.</p>
              )}
            </CardBody>
          </Card>

          {roadmapModule && (
            <Card>
              <CardHeader
                title={`Week ${review.week_number}: ${roadmapModule.title}`}
                description="What this review covers"
              />
              <CardBody className="space-y-3 text-sm">
                {roadmapModule.objectives && <p className="whitespace-pre-line">{roadmapModule.objectives}</p>}
                <ResourceList resources={roadmapModule.resources} />
                {roadmapModule.deliverables && (
                  <p className="text-muted">
                    <span className="text-ink font-medium">Bring to review: </span>
                    {roadmapModule.deliverables}
                  </p>
                )}
                <div className="bg-brand-50/60 rounded-2xl p-4">
                  <p className="text-ink font-medium">Your submission</p>
                  {work ? (
                    <>
                      <a
                        href={work}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-700 block truncate hover:underline"
                      >
                        {roadmapModule.submission_url}
                      </a>
                      {roadmapModule.submission_note && (
                        <p className="text-muted mt-1 whitespace-pre-line">{roadmapModule.submission_note}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-muted">
                      Nothing shared yet.{" "}
                      <Link href="/dashboard#roadmap" className="text-brand-700 hover:underline">
                        Add a link on your roadmap
                      </Link>{" "}
                      so your reviewer can look before the session.
                    </p>
                  )}
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Session" />
            <CardBody className="space-y-3 text-sm">
              <p className="flex items-center gap-2">
                <CalendarClock className="text-muted size-4 shrink-0" aria-hidden />
                {formatDateTime(review.scheduled_at)}
              </p>
              <p className="flex items-center gap-2">
                <Clock className="text-muted size-4 shrink-0" aria-hidden />
                {review.duration_minutes} minutes
              </p>
              <p className="flex items-center gap-2">
                <User className="text-muted size-4 shrink-0" aria-hidden />
                {reviewer?.full_name ?? "Reviewer to be confirmed"}
              </p>
              {upcoming &&
                (meeting ? (
                  <a
                    href={meeting}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses("primary", "md", "w-full")}
                  >
                    <Video className="size-4" aria-hidden />
                    Join meeting
                  </a>
                ) : (
                  <Notice tone="slate">The meeting link will be shared before the session.</Notice>
                ))}
              {upcoming && <p className="text-muted text-xs">A calendar invite was emailed to you.</p>}
            </CardBody>
          </Card>

          {payment && (
            <Card>
              <CardHeader title="Review fee" />
              <CardBody className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-ink font-semibold">{formatINR(payment.amount_paise)}</p>
                  <StatusBadge status={payment.status} />
                </div>
                <Link
                  href={`/payments/${payment.id}`}
                  className={buttonClasses(payment.status === "pending" ? "primary" : "secondary", "sm")}
                >
                  {payment.status === "pending" ? "Pay now" : "View"}
                </Link>
              </CardBody>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

/** All of the student's reviews, newest first. */
export async function StudentReviewList() {
  const supabase = await createClient();
  const { data: reviews } = await supabase
    .from("reviews")
    .select("id, week_number, attempt, scheduled_at, status, outcome, enrollments(tracks(name))")
    .order("scheduled_at", { ascending: false })
    .limit(200);

  return (
    <>
      <PageHeader title="My reviews" description="Times, meeting links and feedback for every review" />
      <Card>
        {!reviews?.length ? (
          <EmptyState title="No reviews yet" description="Your mentor schedules a review at the end of each week." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Review</Th>
                <Th>When (IST)</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <Link href={`/reviews/${r.id}`} className="text-ink font-medium hover:underline">
                      Week {r.week_number}
                      {r.attempt > 1 ? ` · attempt ${r.attempt}` : ""}
                    </Link>
                    <p className="text-muted text-xs">{r.enrollments?.tracks?.name}</p>
                  </Td>
                  <Td>{formatDateTime(r.scheduled_at)}</Td>
                  <Td>
                    <StatusBadge status={r.outcome ?? r.status} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
