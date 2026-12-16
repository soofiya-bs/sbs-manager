import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader, EmptyState, StatusBadge } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { safeHref } from "@/lib/utils";

import { ResourceList } from "../mentorship/resource-list";
import { ScorecardView } from "../mentorship/scorecard-view";
import { describePayment } from "../payments/describe";

/** Read-only portal view. Row Level Security limits every query to the student's own data. */
export async function StudentDashboard() {
  const supabase = await createClient();
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, current_week, started_on, tracks(name), roadmap_modules(*)")
    .eq("status", "active")
    .maybeSingle();

  const [{ data: reviews }, { data: payments }] = await Promise.all([
    enrollment
      ? supabase
          .from("reviews")
          .select("id, week_number, attempt, scheduled_at, status, outcome, meeting_url, review_scorecards(*)")
          .eq("enrollment_id", enrollment.id)
          .order("scheduled_at", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    supabase
      .from("payments")
      .select("id, purpose, description, amount_paise, status, receipt_number, paid_at, reviews(week_number, attempt)")
      .in("status", ["pending", "paid"])
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (!enrollment) {
    return (
      <Card>
        <EmptyState
          title="You're not enrolled in a track yet"
          description="Your mentor will set up your roadmap after orientation."
        />
      </Card>
    );
  }

  const modules = [...enrollment.roadmap_modules].sort((a, b) => a.week_number - b.week_number);
  const now = new Date().toISOString();
  const upcoming = (reviews ?? []).filter((r) => r.status === "scheduled" && r.scheduled_at >= now);
  const feedback = (reviews ?? []).filter((r) => r.status === "completed");

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader
            title={`${enrollment.tracks?.name} roadmap`}
            description={`Week ${enrollment.current_week} · started ${formatDate(enrollment.started_on)}`}
          />
          <CardBody>
            {modules.length === 0 ? (
              <p className="text-muted text-sm">Your roadmap is being prepared.</p>
            ) : (
              <ol className="space-y-3">
                {modules.map((m) => (
                  <li key={m.id} className="border-line rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">
                        Week {m.week_number}: {m.title}
                      </p>
                      <StatusBadge status={m.status} />
                    </div>
                    {m.objectives && <p className="mt-2 text-sm whitespace-pre-line">{m.objectives}</p>}
                    <ResourceList resources={m.resources} />
                    {m.deliverables && (
                      <p className="text-muted mt-2 text-sm">
                        <span className="text-ink font-medium">Bring to review: </span>
                        {m.deliverables}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Review feedback" />
          <CardBody className="space-y-6">
            {feedback.length === 0 && <p className="text-muted text-sm">Feedback appears here after each review.</p>}
            {feedback.map((r) => {
              const sc = Array.isArray(r.review_scorecards) ? r.review_scorecards[0] : r.review_scorecards;
              return (
                <div key={r.id}>
                  <p className="mb-2 text-sm font-medium">
                    Week {r.week_number}
                    {r.attempt > 1 ? ` · attempt ${r.attempt}` : ""} · {formatDate(r.scheduled_at)}{" "}
                    {r.outcome && <StatusBadge status={r.outcome} />}
                  </p>
                  {sc ? <ScorecardView scorecard={sc} /> : <p className="text-muted text-sm">Feedback not shared.</p>}
                </div>
              );
            })}
          </CardBody>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Upcoming reviews" />
          <CardBody className="space-y-3 text-sm">
            {upcoming.length === 0 && <p className="text-muted">None scheduled.</p>}
            {upcoming.map((r) => (
              <div key={r.id}>
                <p className="font-medium">Week {r.week_number}</p>
                <p className="text-muted">{formatDateTime(r.scheduled_at)}</p>
                {safeHref(r.meeting_url) && (
                  <a
                    href={safeHref(r.meeting_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand-700 hover:underline"
                  >
                    Join meeting
                  </a>
                )}
              </div>
            ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Payments" />
          <ul className="divide-line divide-y">
            {(payments ?? []).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 px-5 py-3 text-sm">
                <div>
                  <p>{describePayment(p)}</p>
                  <p className="text-muted text-xs">{formatINR(p.amount_paise)}</p>
                </div>
                {p.status === "paid" ? (
                  <a href={`/api/receipts/${p.id}`} className={buttonClasses("ghost", "sm")}>
                    Receipt
                  </a>
                ) : (
                  <StatusBadge status={p.status} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
