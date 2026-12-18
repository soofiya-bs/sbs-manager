import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionButton } from "@/components/ui/action-button";
import { LinkButton } from "@/components/ui/button";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
  Table,
  Td,
  Th,
} from "@/components/ui/primitives";
import {
  completeOrientation,
  addModule,
  endEnrollment,
  enrollStudent,
  scheduleOrientation,
  scheduleReview,
  setOrientationStatus,
} from "@/features/mentorship/actions";
import {
  CompleteOrientationForm,
  EndEnrollmentForm,
  EnrollForm,
  ModuleForm,
  ReviewForm,
  ScheduleOrientationForm,
} from "@/features/mentorship/forms";
import { ResourceList } from "@/features/mentorship/resource-list";
import { listReviewerOptions } from "@/features/reviewers/queries";
import { getAppSettings } from "@/features/settings/queries";
import { grantPortalAccess, saveAssessment } from "@/features/students/actions";
import { AssessmentForm } from "@/features/students/student-form";
import { listActiveTracks } from "@/features/tracks/queries";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { humanize, safeHref } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Student" };

export default async function StudentPage({ params }: PageProps<"/students/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: student }, { data: orientations }, { data: enrollments }, { data: payments }] = await Promise.all([
    supabase.from("students").select("*").eq("id", id).maybeSingle(),
    supabase.from("orientations").select("*").eq("student_id", id).order("created_at", { ascending: false }),
    supabase
      .from("enrollments")
      .select("*, tracks(name), roadmap_modules(*)")
      .eq("student_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select("id, purpose, amount_paise, status, receipt_number, created_at, paid_at")
      .eq("student_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (!student) notFound();

  const activeEnrollment = enrollments?.find((e) => e.status === "active");
  const modules = [...(activeEnrollment?.roadmap_modules ?? [])].sort((a, b) => a.week_number - b.week_number);

  const [tracks, reviewerOptions, settings, { data: reviews }] = await Promise.all([
    listActiveTracks(),
    listReviewerOptions(),
    getAppSettings(),
    activeEnrollment
      ? supabase
          .from("reviews")
          .select(
            "id, week_number, attempt, scheduled_at, status, outcome, price_paise, reviewers(profiles(full_name))",
          )
          .eq("enrollment_id", activeEnrollment.id)
          .order("scheduled_at", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const openOrientation = orientations?.find((o) => o.status === "scheduled");
  const completedOrientation = orientations?.find((o) => o.status === "completed");
  const passedWeeks = new Set((reviews ?? []).filter((r) => r.outcome === "pass").map((r) => r.week_number));
  const reviewableWeeks = modules.map((m) => m.week_number).filter((w) => !passedWeeks.has(w));
  const nextModuleWeek = (modules.at(-1)?.week_number ?? 0) + 1;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/students" className="hover:underline">
            Students
          </Link>
        }
        title={student.full_name}
        description={student.email}
        actions={
          <>
            <StatusBadge status={student.status} />
            {!student.profile_completed_at && <Badge tone="amber">Profile pending</Badge>}
            {student.is_fresher && <Badge tone="amber">Fresher</Badge>}
            {student.assessed_level && <Badge tone="blue">{humanize(student.assessed_level)}</Badge>}
            <LinkButton href={`/students/${id}/edit`} variant="secondary" size="sm">
              Edit profile
            </LinkButton>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Profile */}
          <Card>
            <CardHeader title="Profile" description="Filled in by the student. Shared with their reviewers." />
            <CardBody className="space-y-4">
              {!student.profile_completed_at && (
                <Notice tone="amber">
                  {student.full_name} has not filled in their profile yet.{" "}
                  {student.profile_id
                    ? "They will be asked to when they next sign in."
                    : "Invite them to the student portal (on the right) so they can."}
                </Notice>
              )}
              <DescriptionList
                items={[
                  { label: "Goal", value: student.goal },
                  { label: "Currently", value: student.current_activity },
                  { label: "Education", value: student.education },
                  { label: "Past experience", value: student.past_experience },
                  {
                    label: "Skills",
                    value: student.skills.length ? (
                      <span className="flex flex-wrap gap-1">
                        {student.skills.map((s) => (
                          <Badge key={s}>{s}</Badge>
                        ))}
                      </span>
                    ) : null,
                  },
                  { label: "Phone", value: student.phone },
                  { label: "City", value: student.city },
                  {
                    label: "Links",
                    value: (
                      <span className="flex flex-wrap gap-3">
                        {[
                          ["GitHub", student.github_url],
                          ["LinkedIn", student.linkedin_url],
                          ["Portfolio", student.portfolio_url],
                        ].map(([label, url]) =>
                          safeHref(url) ? (
                            <a
                              key={label}
                              href={safeHref(url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-brand-700 hover:underline"
                            >
                              {label}
                            </a>
                          ) : null,
                        )}
                      </span>
                    ),
                  },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Our assessment"
              description="Your and the reviewers' evaluation. Not shown to the student."
            />
            <CardBody>
              <AssessmentForm action={saveAssessment.bind(null, id)} student={student} />
            </CardBody>
          </Card>

          {/* Enrollment & roadmap */}
          <Card id="roadmap">
            <CardHeader
              title="Track & roadmap"
              description={
                activeEnrollment
                  ? `${activeEnrollment.tracks?.name} · week ${activeEnrollment.current_week} · since ${formatDate(activeEnrollment.started_on)}`
                  : "Not enrolled in a track"
              }
            />
            <CardBody className="space-y-6">
              {activeEnrollment?.fresher_override && (
                <Notice tone="amber">Fresher override: {activeEnrollment.override_reason}</Notice>
              )}

              {activeEnrollment ? (
                <>
                  {modules.length === 0 ? (
                    <EmptyState
                      title="No modules yet"
                      description="Build this student's custom weekly roadmap below."
                    />
                  ) : (
                    <ol className="space-y-3">
                      {modules.map((m) => (
                        <li key={m.id} className="border-line rounded-lg border p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-muted text-xs font-medium uppercase">Week {m.week_number}</p>
                              <p className="font-medium">{m.title}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <StatusBadge status={m.status} />
                              <Link
                                href={`/students/${id}/modules/${m.id}`}
                                className="text-brand-700 text-sm hover:underline"
                              >
                                Edit
                              </Link>
                            </div>
                          </div>
                          {m.objectives && <p className="text-ink mt-2 text-sm whitespace-pre-line">{m.objectives}</p>}
                          <ResourceList resources={m.resources} />
                          {m.deliverables && (
                            <p className="text-muted mt-2 text-sm">
                              <span className="text-ink font-medium">Deliverables: </span>
                              {m.deliverables}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}

                  <details className="border-brand-200 rounded-lg border border-dashed p-4">
                    <summary className="text-brand-700 cursor-pointer text-sm font-medium">
                      Add a week to the roadmap
                    </summary>
                    <div className="mt-4">
                      <ModuleForm
                        action={addModule.bind(null, id, activeEnrollment.id)}
                        nextWeek={nextModuleWeek}
                        mode="create"
                      />
                    </div>
                  </details>

                  <details className="border-line rounded-lg border p-4">
                    <summary className="text-ink cursor-pointer text-sm font-medium">
                      Switch track or close enrollment
                    </summary>
                    <div className="mt-4 space-y-6">
                      <EnrollForm
                        action={enrollStudent.bind(null, id)}
                        tracks={tracks.filter((t) => t.id !== activeEnrollment.track_id)}
                        isFresher={student.is_fresher ?? true}
                        submitLabel="Switch track"
                      />
                      <EndEnrollmentForm action={endEnrollment.bind(null, id, activeEnrollment.id)} />
                    </div>
                  </details>
                </>
              ) : (
                <>
                  {!completedOrientation && (
                    <Notice tone="amber">
                      Orientation has not been completed yet. You can still enroll the student.
                    </Notice>
                  )}
                  <EnrollForm
                    action={enrollStudent.bind(null, id)}
                    tracks={tracks}
                    isFresher={student.is_fresher ?? true}
                    submitLabel="Enroll"
                  />
                </>
              )}

              {enrollments && enrollments.filter((e) => e.status !== "active").length > 0 && (
                <div>
                  <p className="text-muted mb-2 text-xs font-medium uppercase">Previous enrollments</p>
                  <ul className="space-y-1 text-sm">
                    {enrollments
                      .filter((e) => e.status !== "active")
                      .map((e) => (
                        <li key={e.id}>
                          {e.tracks?.name} · {humanize(e.status)} · {formatDate(e.started_on)} –{" "}
                          {formatDate(e.ended_on)}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Reviews */}
          {activeEnrollment && (
            <Card>
              <CardHeader
                title="Reviews"
                description="Weekly paid reviews. A repeat outcome means the week is reviewed (and paid for) again."
              />
              {reviews && reviews.length > 0 && (
                <Table>
                  <thead>
                    <tr>
                      <Th>Week</Th>
                      <Th>When</Th>
                      <Th>Reviewer</Th>
                      <Th>Price</Th>
                      <Th>Status</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((r) => (
                      <tr key={r.id}>
                        <Td>
                          <Link href={`/reviews/${r.id}`} className="text-brand-700 font-medium hover:underline">
                            Week {r.week_number}
                          </Link>
                          {r.attempt > 1 && <span className="text-muted text-xs"> · attempt {r.attempt}</span>}
                        </Td>
                        <Td>{formatDateTime(r.scheduled_at)}</Td>
                        <Td>{r.reviewers?.profiles?.full_name ?? "—"}</Td>
                        <Td>{formatINR(r.price_paise)}</Td>
                        <Td>
                          <StatusBadge status={r.outcome ?? r.status} />
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
              <CardBody>
                {modules.length === 0 ? (
                  <p className="text-muted text-sm">Add roadmap weeks before scheduling reviews.</p>
                ) : reviewerOptions.length === 0 ? (
                  <p className="text-muted text-sm">
                    No reviewers yet.{" "}
                    <Link href="/reviewers" className="text-brand-700 underline">
                      Add a reviewer
                    </Link>{" "}
                    first.
                  </p>
                ) : reviewableWeeks.length === 0 ? (
                  <p className="text-muted text-sm">
                    Every week on the roadmap has been passed. Add the next week to continue.
                  </p>
                ) : (
                  <details>
                    <summary className="text-brand-700 cursor-pointer text-sm font-medium">Schedule a review</summary>
                    <div className="mt-4">
                      <ReviewForm
                        action={scheduleReview.bind(null, id, activeEnrollment.id)}
                        reviewers={reviewerOptions}
                        weeks={reviewableWeeks}
                        defaults={{ week_number: activeEnrollment.current_week }}
                        mode="create"
                      />
                    </div>
                  </details>
                )}
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {/* Orientation */}
          <Card>
            <CardHeader title="Orientation" />
            <CardBody className="space-y-4">
              {completedOrientation && (
                <p className="text-sm">
                  Completed {formatDate(completedOrientation.completed_at)} · fee{" "}
                  {formatINR(completedOrientation.fee_paise)}
                </p>
              )}
              {openOrientation && (
                <>
                  <div className="text-sm">
                    <p>
                      Scheduled for <span className="font-medium">{formatDateTime(openOrientation.scheduled_at)}</span>
                    </p>
                    <p className="text-muted">Fee {formatINR(openOrientation.fee_paise)}</p>
                    {safeHref(openOrientation.meeting_url) && (
                      <a
                        href={safeHref(openOrientation.meeting_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-700 hover:underline"
                      >
                        Meeting link
                      </a>
                    )}
                  </div>
                  <CompleteOrientationForm action={completeOrientation.bind(null, id, openOrientation.id)} />
                  <div className="flex gap-2">
                    <ActionButton
                      action={setOrientationStatus.bind(null, id, openOrientation.id, "no_show")}
                      confirm="Mark as no-show?"
                    >
                      No-show
                    </ActionButton>
                    <ActionButton
                      action={setOrientationStatus.bind(null, id, openOrientation.id, "cancelled")}
                      confirm="Cancel this orientation? Its pending payment will be cancelled."
                      variant="ghost"
                    >
                      Cancel
                    </ActionButton>
                  </div>
                </>
              )}
              {!openOrientation && !completedOrientation && (
                <ScheduleOrientationForm
                  action={scheduleOrientation.bind(null, id)}
                  defaultFeePaise={settings.default_orientation_fee_paise}
                />
              )}
            </CardBody>
          </Card>

          {/* Payments */}
          <Card>
            <CardHeader title="Payments" />
            {payments && payments.length > 0 ? (
              <ul className="divide-line divide-y">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <Link href={`/payments/${p.id}`} className="text-brand-700 font-medium hover:underline">
                        {humanize(p.purpose)}
                      </Link>
                      <p className="text-muted text-xs">{p.receipt_number ?? formatDate(p.created_at)}</p>
                    </div>
                    <div className="text-right">
                      <p>{formatINR(p.amount_paise)}</p>
                      <StatusBadge status={p.status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <CardBody>
                <p className="text-muted text-sm">No payments yet.</p>
              </CardBody>
            )}
          </Card>

          {/* Portal */}
          <Card>
            <CardHeader title="Student portal" />
            <CardBody>
              {student.profile_id ? (
                <p className="text-muted text-sm">
                  The student has a login to fill in their profile and view their roadmap, reviews and payments.
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-muted text-sm">
                    Send an invitation to {student.email} so they can sign in and fill in their profile.
                  </p>
                  <ActionButton action={grantPortalAccess.bind(null, id)} variant="primary">
                    Invite to portal
                  </ActionButton>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
