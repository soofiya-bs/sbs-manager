import { ReceiptText } from "lucide-react";

import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader, SummaryTile } from "@/components/ui/primitives";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { humanize } from "@/lib/utils";

import { daysSince, ProfileHero, updatedLabel } from "./profile-hero";
import { Timeline } from "./timeline";

const statusTones = { pending: "amber", approved: "blue", reimbursed: "green", rejected: "red" } as const;

export async function EmployeeDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  const now = new Date();
  const [{ data: claims, error }, profileRes] = await Promise.all([
    // RLS limits employees to their own claims; the filter keeps intent explicit.
    supabase
      .from("expenses")
      .select("id, title, amount_paise, status, created_at, expense_categories(name)")
      .eq("claimant_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("profiles").select("created_at").eq("id", user.id).single(),
  ]);
  if (error) throw error;

  const by = (status: string) => claims.filter((c) => c.status === status);
  const sum = (rows: typeof claims) => rows.reduce((total, c) => total + c.amount_paise, 0);
  const pending = by("pending");
  const approved = by("approved");
  const reimbursed = by("reimbursed");
  const rejected = by("rejected");
  const days = daysSince(profileRes.data?.created_at, now);
  const updated = updatedLabel(now);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <ProfileHero
          name={user.fullName}
          email={user.email}
          subtitle={
            <>
              <span className="text-ink font-medium">Team member</span>
              {days && ` · ${days} day${days === 1 ? "" : "s"} on SBS Manager`}
            </>
          }
          stats={[
            {
              label: "Awaiting approval",
              value: formatINR(sum(pending)),
              hint: `${pending.length} claims`,
              bar: "bg-brand-300",
            },
            {
              label: "To be paid back",
              value: formatINR(sum(approved)),
              hint: `${approved.length} approved`,
              bar: "bg-cyan-300",
            },
            { label: "Reimbursed", value: formatINR(sum(reimbursed)), hint: "All time", bar: "bg-indigo-300" },
            { label: "Rejected", value: rejected.length, hint: "Claims", bar: "bg-rose-300" },
          ]}
        />

        <Card>
          <CardHeader
            title="My summary"
            description="Your expense claims at a glance"
            actions={<LinkButton href="/claims/new">New claim</LinkButton>}
          />
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 2xl:grid-cols-4">
            <SummaryTile
              title="Awaiting approval"
              count={pending.length}
              hint={updated}
              href="/claims?status=pending"
              tone="sky"
            />
            <SummaryTile
              title="To be paid back"
              count={approved.length}
              hint={updated}
              href="/claims?status=approved"
              tone="cyan"
            />
            <SummaryTile
              title="Reimbursed"
              count={reimbursed.length}
              hint={updated}
              href="/claims?status=reimbursed"
              tone="indigo"
            />
            <SummaryTile
              title="Rejected"
              count={rejected.length}
              hint={updated}
              href="/claims?status=rejected"
              tone="rose"
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="How claims work" />
          <CardBody>
            <ol className="text-muted grid gap-3 text-sm sm:grid-cols-3">
              <li className="ring-line/60 rounded-2xl bg-white/70 p-4 ring-1">
                <p className="text-ink font-semibold">1. Submit</p>
                Add the amount and attach the bill (photo or PDF).
              </li>
              <li className="ring-line/60 rounded-2xl bg-white/70 p-4 ring-1">
                <p className="text-ink font-semibold">2. Review</p>
                An administrator approves it, or rejects it with a reason.
              </li>
              <li className="ring-line/60 rounded-2xl bg-white/70 p-4 ring-1">
                <p className="text-ink font-semibold">3. Paid back</p>
                You are reimbursed by UPI or bank transfer.
              </li>
            </ol>
          </CardBody>
        </Card>
      </div>

      <aside className="min-w-0">
        <Timeline
          title="Recent claims"
          description="Your latest submissions"
          empty="No claims yet"
          emptyHint="Spent money on SBS work? Submit a claim to get it back."
          className="h-full"
          items={claims.slice(0, 8).map((c) => ({
            id: c.id,
            icon: ReceiptText,
            title: c.title,
            detail: `${formatINR(c.amount_paise)} · ${c.expense_categories?.name ?? ""}`,
            tag: humanize(c.status),
            tagTone: statusTones[c.status as keyof typeof statusTones] ?? "slate",
            href: `/expenses/${c.id}`,
            at: c.created_at,
          }))}
        />
      </aside>
    </div>
  );
}
