import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveAssessment } from "@/features/students/actions";
import { AssessmentForm } from "@/features/students/student-form";

import { ActionButton } from "@/components/ui/action-button";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { setReviewStatus, submitScorecard, updateReview } from "@/features/mentorship/actions";
import { ReviewForm, ScorecardForm } from "@/features/mentorship/forms";
import { ResourceList } from "@/features/mentorship/resource-list";
import { ScorecardView } from "@/features/mentorship/scorecard-view";
import { listReviewerOptions } from "@/features/reviewers/queries";
import { StudentReviewView } from "@/features/mentorship/student-review-view";
import { requireReviewerAccess, requireUser } from "@/lib/auth/dal";
import { formatDateTime, startsMoreThan } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { humanize, safeHref } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage({ params }: PageProps<"/reviews/[id]">) {
  const { id } = await params;
  if ((await requireUser()).role === "student") {
    if (!uuid.safeParse(id).success) notFound();
    return <StudentReviewView reviewId={id} />;
  }
  const user = await requireReviewerAccess();
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: review } = await supabase
    .from("reviews")
    .select(
      "*, reviewers(profiles(full_name)), roadmap_modules(*), review_scorecards(*), enrollments(id, current_week, tracks(name), students(*))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!review || !review.enrollments?.students) notFound();

  const isAdmin = user.role === "admin";
  const isAssigned = review.reviewer_id === user.id;
  if (!isAdmin && !isAssigned) notFound();

  const student = review.enrollments.students;
  const [{ data: history }, { data: payment }, reviewerOptions] = await Promise.all([
    supabase
      .from("reviews")
      .select("id, week_number, attempt, scheduled_at, outcome, review_scorecards(*)")
      .eq("enrollment_id", review.enrollment_id)
      .eq("status", "completed")
      .neq("id", id)
      .order("scheduled_at", { ascending: false })
      .limit(10),
    isAdmin
      ? supabase.from("payments").select("id, status").eq("review_id", id).neq("status", "cancelled").maybeSingle()
      : Promise.resolve({ data: null }),
    isAdmin && review.status === "scheduled" ? listReviewerOptions() : Promise.resolve([]),
  ]);

  const scorecard = Array.isArray(review.review_scorecards) ? review.review_scorecards[0] : review.review_scorecards;
  const roadmapModule = review.roadmap_modules;
  const canScore = review.status === "scheduled" && (isAssigned || isAdmin);
  const tooEarly = startsMoreThan(review.scheduled_at, 60);

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/reviews" className="hover:underline">
            Reviews
          </Link>
        }
        title={`${student.full_name} — week ${review.week_number}`}
        description={`${review.enrollments.tracks?.name} · ${formatDateTime(review.scheduled_at)} · ${review.duration_minutes} min · reviewer ${review.reviewers?.profiles?.full_name ?? "—"}`}
        actions={
          <>
            {review.attempt > 1 && <Badge tone="amber">Attempt {review.attempt}</Badge>}
            <StatusBadge status={review.outcome ?? review.status} />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {roadmapModule && (
            <Card>
              <CardHeader
                title={`Week ${roadmapModule.week_number}: ${roadmapModule.title}`}
                description="What the student worked on"
              />
              <CardBody className="space-y-3 text-sm">
                {roadmapModule.objectives && <p className="whitespace-pre-line">{roadmapModule.objectives}</p>}
                <ResourceList resources={roadmapModule.resources} />
                {roadmapModule.deliverables && (
                  <p>
                    <span className="font-medium">Deliverables: </span>
                    <span className="whitespace-pre-line">{roadmapModule.deliverables}</span>
                  </p>
                )}
                <div className="bg-brand-50/60 rounded-2xl p-4">
                  <p className="text-ink flex flex-wrap items-center gap-2 font-medium">
                    Student&apos;s submission
                    {roadmapModule.student_done_at && <Badge tone="green">Marked done</Badge>}
                  </p>
                  {safeHref(roadmapModule.submission_url) ? (
                    <>
                      <a
                        href={safeHref(roadmapModule.submission_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-700 block truncate hover:underline"
                      >
                        {roadmapModule.submission_url}
                      </a>
                      {roadmapModule.submitted_at && (
                        <p className="text-muted text-xs">Shared {formatDateTime(roadmapModule.submitted_at)}</p>
                      )}
                      {roadmapModule.submission_note && (
                        <p className="mt-2 whitespace-pre-line">{roadmapModule.submission_note}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-muted">No link shared yet.</p>
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Scorecard" />
            <CardBody>
              {scorecard ? (
                <ScorecardView scorecard={scorecard} />
              ) : canScore ? (
                tooEarly ? (
                  <Notice>The scorecard opens one hour before the scheduled time.</Notice>
                ) : (
                  <ScorecardForm action={submitScorecard.bind(null, id)} />
                )
              ) : (
                <p className="text-muted text-sm">No scorecard ({humanize(review.status)}).</p>
              )}
            </CardBody>
          </Card>

          {history && history.length > 0 && (
            <Card>
              <CardHeader title="Earlier reviews" description="For continuity between reviewers" />
              <CardBody className="space-y-6">
                {history.map((h) => {
                  const sc = Array.isArray(h.review_scorecards) ? h.review_scorecards[0] : h.review_scorecards;
                  return (
                    <div key={h.id}>
                      <p className="mb-2 text-sm font-medium">
                        Week {h.week_number}
                        {h.attempt > 1 ? ` · attempt ${h.attempt}` : ""} · {formatDateTime(h.scheduled_at)}{" "}
                        {h.outcome && <StatusBadge status={h.outcome} />}
                      </p>
                      {sc ? (
                        <ScorecardView scorecard={sc} compact />
                      ) : (
                        <p className="text-muted text-sm">No scorecard.</p>
                      )}
                    </div>
                  );
                })}
              </CardBody>
            </Card>
          )}

          {isAdmin && review.status === "scheduled" && (
            <Card>
              <CardHeader title="Manage review" />
              <CardBody className="space-y-6">
                <ReviewForm
                  action={updateReview.bind(null, id)}
                  reviewers={reviewerOptions}
                  defaults={review}
                  mode="edit"
                />
                <div className="border-line flex gap-2 border-t pt-4">
                  <ActionButton
                    action={setReviewStatus.bind(null, id, "no_show")}
                    confirm="Mark the student as a no-show?"
                  >
                    Student no-show
                  </ActionButton>
                  <ActionButton
                    action={setReviewStatus.bind(null, id, "cancelled")}
                    confirm="Cancel this review? Its pending payment will be cancelled."
                    variant="ghost"
                  >
                    Cancel review
                  </ActionButton>
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Student"
              actions={
                isAdmin ? (
                  <Link href={`/students/${student.id}`} className="text-brand-700 text-sm hover:underline">
                    Open
                  </Link>
                ) : null
              }
            />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-1">
                {student.assessed_level && <Badge tone="blue">{humanize(student.assessed_level)}</Badge>}
                {student.is_fresher && <Badge tone="amber">Fresher</Badge>}
                <Badge>Current week {review.enrollments.current_week}</Badge>
              </div>
              <DescriptionList
                items={[
                  { label: "Goal", value: student.goal },
                  { label: "Currently", value: student.current_activity },
                  { label: "Past experience", value: student.past_experience },
                  { label: "Education", value: student.education },
                  { label: "Skills", value: student.skills.join(", ") || null },
                ]}
              />
              <div className="flex flex-wrap gap-3 text-sm">
                {safeHref(student.github_url) && (
                  <a
                    href={safeHref(student.github_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand-700 hover:underline"
                  >
                    GitHub
                  </a>
                )}
                {safeHref(student.portfolio_url) && (
                  <a
                    href={safeHref(student.portfolio_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand-700 hover:underline"
                  >
                    Portfolio
                  </a>
                )}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Our assessment" description="Shared with SBS, not shown to the student." />
            <CardBody>
              <AssessmentForm action={saveAssessment.bind(null, student.id)} student={student} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Session" />
            <CardBody className="space-y-2 text-sm">
              {safeHref(review.meeting_url) ? (
                <a
                  href={safeHref(review.meeting_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-700 font-medium hover:underline"
                >
                  Join meeting
                </a>
              ) : (
                <p className="text-muted">No meeting link yet.</p>
              )}
              {isAdmin && (
                <p>
                  Price {formatINR(review.price_paise)} ·{" "}
                  {payment ? (
                    <Link href={`/payments/${payment.id}`} className="text-brand-700 hover:underline">
                      payment {payment.status}
                    </Link>
                  ) : (
                    "no payment"
                  )}
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
