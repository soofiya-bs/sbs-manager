import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/ui/action-button";
import { FilterPills } from "@/components/ui/filter-pills";
import {
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  PageHeader,
  StatusBadge,
  Table,
  Td,
  Th,
} from "@/components/ui/primitives";
import { cancelLeave, requestLeave, reviewLeave } from "@/features/people/actions";
import { LeaveForm, LeaveReviewForm } from "@/features/people/forms";
import { LEAVE_TYPE_LABELS } from "@/features/projects/labels";
import { requireRole } from "@/lib/auth/dal";
import { daysInclusive, formatDate, todayIst } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Leave" };

function range(start: string, end: string) {
  const n = daysInclusive(start, end);
  return `${formatDate(start)}${end !== start ? ` – ${formatDate(end)}` : ""} · ${n} day${n === 1 ? "" : "s"}`;
}

export default async function LeavePage({ searchParams }: PageProps<"/leave">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const { view } = await searchParams;
  const today = todayIst();
  const supabase = await createClient();

  if (!isAdmin) {
    const { data: mine, error } = await supabase
      .from("leave_requests")
      .select("*")
      .eq("employee_id", user.id)
      .order("start_on", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (
      <>
        <PageHeader title="My leave" description="Request time off. An admin approves it." />
        <Card className="mb-6">
          <CardHeader title="Request leave" />
          <CardBody>
            <LeaveForm action={requestLeave} today={today} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="My requests" />
          {mine.length === 0 ? (
            <EmptyState title="No leave requested yet" />
          ) : (
            <ul className="divide-line divide-y px-6 pb-4">
              {mine.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-ink text-sm font-medium">{range(l.start_on, l.end_on)}</p>
                    <p className="text-muted text-xs">
                      {LEAVE_TYPE_LABELS[l.leave_type]}
                      {l.reason && ` · ${l.reason}`}
                    </p>
                    {l.status === "rejected" && l.review_note && (
                      <p className="mt-1 text-xs text-rose-700">Reason: {l.review_note}</p>
                    )}
                  </div>
                  <StatusBadge status={l.status} />
                  {(l.status === "pending" || (l.status === "approved" && l.start_on > today)) && (
                    <ActionButton
                      action={cancelLeave.bind(null, l.id)}
                      confirm="Cancel this leave request?"
                      variant="ghost"
                    >
                      Cancel
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </>
    );
  }

  const showAll = view === "all";
  let query = supabase
    .from("leave_requests")
    .select("*, profiles!leave_requests_employee_id_fkey(id, full_name)")
    .order("start_on", { ascending: !showAll });
  if (!showAll) query = query.or(`status.eq.pending,and(status.eq.approved,end_on.gte.${today})`);
  const { data: requests, error } = await query.limit(500);
  if (error) throw error;
  const pending = requests.filter((r) => r.status === "pending");
  const rest = requests.filter((r) => r.status !== "pending");

  return (
    <>
      <PageHeader title="Leave" description="Requests to review and who is away." />
      <div className="mb-4">
        <FilterPills
          label="Leave view"
          items={[
            {
              href: "/leave",
              label: "Pending & upcoming",
              active: !showAll,
              count: showAll ? undefined : pending.length,
            },
            { href: "/leave?view=all", label: "History", active: showAll },
          ]}
        />
      </div>
      {!showAll && (
        <Card className="mb-6">
          <CardHeader title="To review" description={pending.length ? `${pending.length} waiting` : undefined} />
          {pending.length === 0 ? (
            <EmptyState title="No leave waiting for you" />
          ) : (
            <ul className="divide-line divide-y px-6 pb-4">
              {pending.map((l) => (
                <li key={l.id} className="space-y-2 py-4">
                  <div>
                    <Link
                      href={`/employees/${l.employee_id}`}
                      className="text-brand-700 text-sm font-semibold hover:underline"
                    >
                      {l.profiles?.full_name ?? "Employee"}
                    </Link>
                    <p className="text-ink text-sm">
                      {LEAVE_TYPE_LABELS[l.leave_type]} · {range(l.start_on, l.end_on)}
                    </p>
                    {l.reason && <p className="text-muted text-sm">{l.reason}</p>}
                  </div>
                  <LeaveReviewForm action={reviewLeave.bind(null, l.id)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <Card>
        <CardHeader title={showAll ? "All leave" : "Approved, upcoming or ongoing"} />
        {(showAll ? requests : rest).length === 0 ? (
          <EmptyState title="Nothing here" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Employee</Th>
                <Th>Dates</Th>
                <Th>Type</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {(showAll ? requests : rest).map((l) => (
                <tr key={l.id}>
                  <Td>{l.profiles?.full_name ?? "—"}</Td>
                  <Td className="whitespace-nowrap">{range(l.start_on, l.end_on)}</Td>
                  <Td>{LEAVE_TYPE_LABELS[l.leave_type]}</Td>
                  <Td>
                    <StatusBadge status={l.status} />
                  </Td>
                  <Td className="text-right">
                    {l.status === "approved" && (
                      <ActionButton
                        action={cancelLeave.bind(null, l.id)}
                        confirm="Cancel this approved leave?"
                        variant="ghost"
                      >
                        Cancel
                      </ActionButton>
                    )}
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
