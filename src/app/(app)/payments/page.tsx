import type { Metadata } from "next";
import Link from "next/link";

import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, StatCard, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { describePayment } from "@/features/payments/describe";
import { parseSummary } from "@/features/dashboard/summary";
import { requireRole } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { Constants } from "@/lib/supabase/database.types";
import { cn, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments" };

const STATUSES = Constants.public.Enums.payment_status;

export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  await requireRole("admin");
  const params = await searchParams;
  const status =
    typeof params.status === "string" && (STATUSES as readonly string[]).includes(params.status)
      ? (params.status as (typeof STATUSES)[number])
      : "pending";
  const page = parsePage(params.page);

  const supabase = await createClient();
  const [{ data: payments, count, error }, { data: summary }] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, purpose, description, amount_paise, status, receipt_number, created_at, paid_at, students(id, full_name), reviews(week_number, attempt)",
        { count: "exact" },
      )
      .eq("status", status)
      .order(status === "paid" ? "paid_at" : "created_at", { ascending: false })
      .order("id")
      .range(...pageRange(page)),
    supabase.rpc("admin_dashboard_summary"),
  ]);
  if (error) throw error;

  const totals = parseSummary(summary);

  return (
    <>
      <PageHeader title="Payments" description="Orientation and review fees from students." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Collected this month" value={formatINR(totals.collected_month_paise)} />
        <StatCard
          label="Pending"
          value={formatINR(totals.pending_payments_paise)}
          hint={`${totals.pending_payments_count} payments`}
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={`/payments?status=${s}`}
            aria-current={s === status ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1 text-sm ring-1 ring-inset",
              s === status
                ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
                : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
            )}
          >
            {humanize(s)}
          </Link>
        ))}
      </div>
      <Card>
        {payments.length === 0 ? (
          <EmptyState title={`No ${status} payments`} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>For</Th>
                <Th>Amount</Th>
                <Th>{status === "paid" ? "Paid on" : "Raised on"}</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-brand-50/50">
                  <Td>
                    <Link href={`/payments/${p.id}`} className="text-brand-700 font-medium hover:underline">
                      {p.students?.full_name}
                    </Link>
                    {p.receipt_number && <p className="text-muted text-xs">{p.receipt_number}</p>}
                  </Td>
                  <Td>{describePayment(p)}</Td>
                  <Td>{formatINR(p.amount_paise)}</Td>
                  <Td>{formatDate(status === "paid" ? p.paid_at : p.created_at)}</Td>
                  <Td>
                    <StatusBadge status={p.status} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination basePath="/payments" filters={{ status }} page={page} totalPages={totalPages(count)} />
    </>
  );
}
