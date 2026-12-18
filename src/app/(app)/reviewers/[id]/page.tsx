import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  EmptyState,
  Notice,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/ui/primitives";
import { recordPayout, updateReviewer } from "@/features/reviewers/actions";
import { getReviewerLedger } from "@/features/reviewers/earnings";
import { PayoutForm, ReviewerSettingsForm } from "@/features/reviewers/forms";
import { slotLabels } from "@/features/reviewers/slots";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { humanize } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Reviewer" };

export default async function ReviewerPage({ params, searchParams }: PageProps<"/reviewers/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  const { added } = await searchParams;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: reviewer } = await supabase
    .from("reviewers")
    .select("*, profiles(full_name, email, phone)")
    .eq("profile_id", id)
    .maybeSingle();
  if (!reviewer) notFound();

  const ledger = await getReviewerLedger(id);

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/reviewers" className="hover:underline">
            Reviewers
          </Link>
        }
        title={reviewer.profiles?.full_name ?? "Reviewer"}
        description={[reviewer.profiles?.email, reviewer.profiles?.phone].filter(Boolean).join(" · ")}
      />
      {added === "1" && (
        <div className="mb-6">
          <Notice tone="green">
            Reviewer added. An invitation to sign in was emailed to {reviewer.profiles?.email}.
          </Notice>
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              title="Unpaid reviews"
              description={`${formatINR(ledger.unpaid.reduce((t, e) => t + e.amount_paise, 0))} owed`}
            />
            <CardBody>
              {ledger.unpaid.length === 0 ? (
                <EmptyState title="Nothing owed" description="Completed reviews by external reviewers appear here." />
              ) : (
                <PayoutForm action={recordPayout.bind(null, id)} earnings={ledger.unpaid} today={todayIst()} />
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Payout history" />
            {ledger.payouts.length === 0 ? (
              <CardBody>
                <p className="text-muted text-sm">No payouts yet.</p>
              </CardBody>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Method</Th>
                    <Th>Reference</Th>
                    <Th className="text-right">Amount</Th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.payouts.map((p) => (
                    <tr key={p.id}>
                      <Td>{formatDate(p.paid_on)}</Td>
                      <Td>{humanize(p.method)}</Td>
                      <Td>{p.reference ?? "—"}</Td>
                      <Td className="text-right">{formatINR(p.amount_paise)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Background" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: "Qualification", value: reviewer.qualification },
                  {
                    label: "Experience",
                    value:
                      reviewer.experience_years != null
                        ? `${reviewer.experience_years} year${reviewer.experience_years === 1 ? "" : "s"}`
                        : null,
                  },
                  {
                    label: "Companies",
                    value: reviewer.companies && <span className="whitespace-pre-line">{reviewer.companies}</span>,
                  },
                  {
                    label: "Projects",
                    value: reviewer.projects && <span className="whitespace-pre-line">{reviewer.projects}</span>,
                  },
                  { label: "Expertise", value: reviewer.expertise.join(", ") || null },
                  {
                    label: "Available slots (IST)",
                    value: reviewer.available_slots.length ? slotLabels(reviewer.available_slots).join("\n") : null,
                  },
                ]}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Edit" />
            <CardBody>
              <ReviewerSettingsForm action={updateReviewer.bind(null, id)} reviewer={reviewer} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
