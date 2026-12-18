import { CalendarClock, Video } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader, EmptyState, StatusBadge, SummaryTile } from "@/components/ui/primitives";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { safeHref } from "@/lib/utils";

import { saveWeekProgress } from "../mentorship/progress-actions";
import { ResourceList } from "../mentorship/resource-list";
import { ScorecardView } from "../mentorship/scorecard-view";
import { WeekProgressForm } from "../mentorship/week-progress-form";
import { describePayment } from "../payments/describe";
import { ProfileHero, updatedLabel } from "./profile-hero";
import { Timeline } from "./timeline";

/** Read-only portal view. Row Level Security limits every query to the student's own data. */
export async function StudentDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  const [{ data: me }, { data: enrollment }, { data: payments }] = await Promise.all([
    supabase.from("students").select("profile_completed_at").eq("profile_id", user.id).maybeSingle(),
    supabase
      .from("enrollments")
      .select("id, current_week, started_on, tracks(name), roadmap_modules(*)")
      .eq("status", "active")
      .maybeSingle(),
    supabase
      .from("payments")
      .select("id, purpose, description, amount_paise, status, receipt_number, paid_at, reviews(week_number, attempt)")
      .in("status", ["pending", "paid"])
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  // New students tell us about themselves before anything else.
  if (me && !me.profile_completed_at) redirect("/profile");

  const { data: reviews } = enrollment
    ? await supabase
        .from("reviews")
        .select("id, week_number, attempt, scheduled_at, status, outcome, meeting_url, review_scorecards(*)")
        .eq("enrollment_id", enrollment.id)
        .order("scheduled_at", { ascending: false })
    : { data: [] };

  const now = new Date();
  const nowIso = now.toISOString();
  const modules = [...(enrollment?.roadmap_modules ?? [])].sort((a, b) => a.week_number - b.week_number);
  const weeksDone = modules.filter((m) => m.status === "completed").length;
  const upcoming = (reviews ?? []).filter((r) => r.status === "scheduled" && r.scheduled_at >= nowIso).reverse();
  const feedback = (reviews ?? []).filter((r) => r.status === "completed");
  const due = (payments ?? []).filter((p) => p.status === "pending");
  const dueTotal = due.reduce((sum, p) => sum + p.amount_paise, 0);
  const paidTotal = (payments ?? []).filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount_paise, 0);
  const updated = updatedLabel(now);

  const hero = (
    <ProfileHero
      name={user.fullName}
      email={user.email}
      subtitle={
        enrollment ? (
          <>
            <span className="text-ink font-medium">{enrollment.tracks?.name}</span>
            {` · started ${formatDate(enrollment.started_on)}`}
          </>
        ) : (
          <span className="text-ink font-medium">Student</span>
        )
      }
      stats={[
        { label: "Current week", value: enrollment?.current_week ?? "—", hint: "On your roadmap", bar: "bg-brand-300" },
        { label: "Weeks completed", value: weeksDone, hint: `of ${modules.length} planned`, bar: "bg-cyan-300" },
        { label: "Amount due", value: formatINR(dueTotal), hint: `${due.length} payments`, bar: "bg-rose-300" },
        { label: "Paid to date", value: formatINR(paidTotal), hint: "Receipts below", bar: "bg-indigo-300" },
      ]}
    />
  );

  const paymentsCard = (
    <Card id="payments">
      <CardHeader title="Payments" description="Pay online and download receipts" />
      {(payments ?? []).length === 0 ? (
        <EmptyState title="No payments yet" />
      ) : (
        <ul className="space-y-1.5 px-3 pb-4">
          {(payments ?? []).map((p) => (
            <li
              key={p.id}
              className="ring-line/60 flex items-center justify-between gap-2 rounded-2xl bg-white/70 px-4 py-3 text-sm ring-1"
            >
              <Link href={`/payments/${p.id}`} className="min-w-0 hover:underline">
                <p className="text-ink truncate font-medium">{describePayment(p)}</p>
                <p className="text-muted text-xs">{formatINR(p.amount_paise)}</p>
              </Link>
              {p.status === "paid" ? (
                <a href={`/api/receipts/${p.id}`} className={buttonClasses("secondary", "sm")}>
                  Receipt
                </a>
              ) : p.status === "pending" ? (
                <Link href={`/payments/${p.id}`} className={buttonClasses("primary", "sm")}>
                  Pay now
                </Link>
              ) : (
                <StatusBadge status={p.status} />
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  if (!enrollment) {
    return (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {hero}
          <Card>
            <EmptyState
              title="You're not enrolled in a track yet"
              description="Your mentor will set up your roadmap after orientation."
            />
          </Card>
        </div>
        <aside className="min-w-0">{paymentsCard}</aside>
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        {hero}

        <Card>
          <CardHeader title="My summary" description="Your progress at a glance" />
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 2xl:grid-cols-4">
            <SummaryTile title="Upcoming reviews" count={upcoming.length} hint={updated} href="#upcoming" tone="sky" />
            <SummaryTile title="Weeks on roadmap" count={modules.length} hint={updated} href="#roadmap" tone="indigo" />
            <SummaryTile
              title="Feedback received"
              count={feedback.length}
              hint={updated}
              href="#feedback"
              tone="cyan"
            />
            <SummaryTile title="Payments due" count={due.length} hint={updated} href="#payments" tone="rose" />
          </div>
        </Card>

        <Card id="roadmap">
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
                  <li
                    key={m.id}
                    className={
                      m.week_number === enrollment.current_week
                        ? "ring-brand-200 rounded-2xl bg-white p-4 ring-2"
                        : "ring-line/60 rounded-2xl bg-white/70 p-4 ring-1"
                    }
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-ink font-semibold">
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
                    {safeHref(m.submission_url) && (
                      <p className="mt-2 truncate text-sm">
                        <span className="text-ink font-medium">Your work: </span>
                        <a
                          href={safeHref(m.submission_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-700 hover:underline"
                        >
                          {m.submission_url}
                        </a>
                      </p>
                    )}
                    {m.week_number <= enrollment.current_week && m.status !== "completed" && (
                      <WeekProgressForm moduleId={m.id} progress={m} action={saveWeekProgress.bind(null, m.id)} />
                    )}
                  </li>
                ))}
              </ol>
            )}
          </CardBody>
        </Card>

        <Card id="feedback">
          <CardHeader title="Review feedback" description="Scores and notes from your reviewers" />
          <CardBody className="space-y-4">
            {feedback.length === 0 && <p className="text-muted text-sm">Feedback appears here after each review.</p>}
            {feedback.map((r) => {
              const sc = Array.isArray(r.review_scorecards) ? r.review_scorecards[0] : r.review_scorecards;
              return (
                <div key={r.id} className="ring-line/60 rounded-2xl bg-white/70 p-4 ring-1">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/reviews/${r.id}`} className="text-ink text-sm font-semibold hover:underline">
                      Week {r.week_number}
                      {r.attempt > 1 ? ` · attempt ${r.attempt}` : ""}
                      <span className="text-muted font-normal"> · {formatDate(r.scheduled_at)}</span>
                    </Link>
                    {r.outcome && <StatusBadge status={r.outcome} />}
                  </div>
                  {sc ? <ScorecardView scorecard={sc} /> : <p className="text-muted text-sm">Feedback not shared.</p>}
                </div>
              );
            })}
          </CardBody>
        </Card>
      </div>

      <aside className="min-w-0 space-y-6">
        <div id="upcoming">
          <Timeline
            title="Upcoming reviews"
            description="Be ready with your work for the week"
            empty="None scheduled"
            emptyHint="Your mentor schedules a review at the end of each week."
            items={upcoming.map((r) => {
              const meeting = safeHref(r.meeting_url);
              return {
                id: r.id,
                icon: CalendarClock,
                title: `Week ${r.week_number} review`,
                detail:
                  r.attempt > 1 ? `Attempt ${r.attempt}` : modules.find((m) => m.week_number === r.week_number)?.title,
                tag: "Scheduled",
                tagTone: "blue" as const,
                at: r.scheduled_at,
                footer: (
                  <div className="flex gap-2">
                    {meeting && (
                      <a
                        href={meeting}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClasses("primary", "sm", "flex-1")}
                      >
                        <Video className="size-4" aria-hidden />
                        Join
                      </a>
                    )}
                    <Link href={`/reviews/${r.id}`} className={buttonClasses("secondary", "sm", "flex-1")}>
                      Details
                    </Link>
                  </div>
                ),
              };
            })}
          />
        </div>
        {paymentsCard}
      </aside>
    </div>
  );
}
