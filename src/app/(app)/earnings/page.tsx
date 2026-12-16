import type { Metadata } from "next";

import { Card, CardHeader, EmptyState, PageHeader, StatCard, Table, Td, Th } from "@/components/ui/primitives";
import { getReviewerLedger } from "@/features/reviewers/earnings";
import { requireRole } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Earnings" };

export default async function EarningsPage() {
  const user = await requireRole("reviewer");
  const ledger = await getReviewerLedger(user.id);
  const owed = ledger.unpaid.reduce((t, e) => t + e.amount_paise, 0);
  const paid = ledger.payouts.reduce((t, p) => t + p.amount_paise, 0);

  return (
    <>
      <PageHeader title="Earnings" description="Your earnings from completed reviews." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard label="Awaiting payout" value={formatINR(owed)} hint={`${ledger.unpaid.length} reviews`} />
        <StatCard label="Paid to date" value={formatINR(paid)} />
      </div>
      <div className="space-y-6">
        <Card>
          <CardHeader title="Completed reviews" />
          {ledger.unpaid.length + ledger.paid.length === 0 ? (
            <EmptyState title="No earnings yet" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Review</Th>
                  <Th>Date</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Amount</Th>
                </tr>
              </thead>
              <tbody>
                {[...ledger.unpaid, ...ledger.paid].map((e) => (
                  <tr key={e.id}>
                    <Td>{e.label}</Td>
                    <Td>{e.date}</Td>
                    <Td>{e.payoutId ? "Paid" : "Awaiting payout"}</Td>
                    <Td className="text-right">{formatINR(e.amount_paise)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        {ledger.payouts.length > 0 && (
          <Card>
            <CardHeader title="Payouts received" />
            <Table>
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
          </Card>
        )}
      </div>
    </>
  );
}
