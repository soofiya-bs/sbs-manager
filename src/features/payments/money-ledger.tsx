import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, StatCard, Table, Td, Th } from "@/components/ui/primitives";
import { formatDate, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { pageRange, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { monthBounds, monthLabel, shiftMonth } from "./ledger-period";

export type LedgerFilter = "all" | "credit" | "debit";

const SOURCE_LABELS: Record<string, string> = {
  student_payment: "Student fee",
  refund: "Refund to student",
  project_billing: "Project billing",
  expense: "Company expense",
  reimbursement: "Claim reimbursed",
  reviewer_payout: "Reviewer payout",
};

/** Where each kind of row opens, when it has a page of its own. */
function rowHref(source: string, id: string) {
  if (source === "student_payment" || source === "refund") return `/payments/${id}`;
  if (source === "expense" || source === "reimbursement") return `/expenses/${id}`;
  return null;
}

/** Money in (credited) and out (debited) for one month. Admin only (RLS). */
export async function MoneyLedger({ month, filter, page }: { month: string; filter: LedgerFilter; page: number }) {
  const { from, to } = monthBounds(month);
  const supabase = await createClient();

  let query = supabase
    .from("money_ledger")
    .select("id, direction, source, occurred_on, amount_paise, title, party, reference", { count: "exact" })
    .gte("occurred_on", from)
    .lte("occurred_on", to)
    .order("occurred_on", { ascending: false })
    .order("id")
    .range(...pageRange(page));
  if (filter !== "all") query = query.eq("direction", filter);

  const [{ data: rows, count, error }, totalsResult] = await Promise.all([
    query,
    supabase.rpc("money_ledger_totals", { p_from: from, p_to: to }).single(),
  ]);
  if (error) throw error;
  if (totalsResult.error) throw totalsResult.error;
  const totals = totalsResult.data;
  const net = totals.credited_paise - totals.debited_paise;

  const href = (next: { month?: string; filter?: LedgerFilter }) => {
    const params = new URLSearchParams({ view: "ledger" });
    const m = next.month ?? month;
    const f = next.filter ?? filter;
    if (m !== todayIst().slice(0, 7)) params.set("month", m);
    if (f !== "all") params.set("type", f);
    return `/payments?${params}`;
  };
  const isCurrentMonth = month >= todayIst().slice(0, 7);

  return (
    <>
      <div className="mb-4 flex items-center gap-2">
        <Link
          href={href({ month: shiftMonth(month, -1) })}
          className="ring-line hover:bg-tile-sky/50 grid size-9 place-items-center rounded-full bg-white ring-1 ring-inset"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <p className="text-navy-900 min-w-40 text-center font-semibold">{monthLabel(month)}</p>
        {isCurrentMonth ? (
          <span className="size-9" aria-hidden />
        ) : (
          <Link
            href={href({ month: shiftMonth(month, 1) })}
            className="ring-line hover:bg-tile-sky/50 grid size-9 place-items-center rounded-full bg-white ring-1 ring-inset"
            aria-label="Next month"
          >
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Credited"
          value={<span className="text-emerald-700">+{formatINR(totals.credited_paise)}</span>}
          hint={`${totals.credit_count} received`}
        />
        <StatCard
          label="Debited"
          value={`−${formatINR(totals.debited_paise)}`}
          hint={`${totals.debit_count} paid out`}
          tone="red"
        />
        <StatCard
          label="Net"
          value={
            <span className={net < 0 ? "text-rose-700" : "text-emerald-700"}>
              {net < 0 ? "−" : "+"}
              {formatINR(Math.abs(net))}
            </span>
          }
          hint={net < 0 ? "More paid than received" : "Received minus paid"}
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Credited or debited">
        {(
          [
            ["all", "All", undefined],
            ["credit", "Credited", "bg-emerald-400"],
            ["debit", "Debited", "bg-rose-400"],
          ] as const
        ).map(([value, label, dot]) => (
          <Link
            key={value}
            href={href({ filter: value })}
            role="tab"
            aria-selected={filter === value}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ring-inset",
              filter === value
                ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
                : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
            )}
          >
            {dot && <span aria-hidden className={cn("size-2 rounded-full", dot)} />}
            {label}
          </Link>
        ))}
      </div>

      <Card>
        {rows.length === 0 ? (
          <EmptyState
            title="No transactions"
            description={`Nothing ${filter === "debit" ? "paid out" : filter === "credit" ? "received" : "recorded"} in ${monthLabel(month)}.`}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Details</Th>
                <Th>From / to</Th>
                <Th>Type</Th>
                <Th className="text-right">Amount</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const credit = r.direction === "credit";
                const link = r.id && r.source ? rowHref(r.source, r.id) : null;
                return (
                  <tr key={`${r.source}-${r.id}`} className="relative">
                    <Td className="whitespace-nowrap">{formatDate(r.occurred_on)}</Td>
                    <Td>
                      {link ? (
                        <Link
                          href={link}
                          className="text-brand-700 font-medium after:absolute after:inset-0 hover:underline"
                        >
                          {r.title}
                        </Link>
                      ) : (
                        <span className="text-ink font-medium">{r.title}</span>
                      )}
                      <p className="text-muted text-xs">
                        {SOURCE_LABELS[r.source ?? ""] ?? r.source}
                        {r.reference && ` · ${r.reference}`}
                      </p>
                    </Td>
                    <Td>{r.party ?? "—"}</Td>
                    <Td>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                          credit
                            ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                            : "bg-tile-rose text-rose-800 ring-rose-200",
                        )}
                      >
                        {credit ? (
                          <ArrowDownLeft className="size-3" aria-hidden />
                        ) : (
                          <ArrowUpRight className="size-3" aria-hidden />
                        )}
                        {credit ? "Credited" : "Debited"}
                      </span>
                    </Td>
                    <Td
                      className={cn(
                        "text-right font-semibold whitespace-nowrap",
                        credit ? "text-emerald-700" : "text-rose-700",
                      )}
                    >
                      {credit ? "+" : "−"}
                      {formatINR(r.amount_paise)}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      <Pagination
        basePath="/payments"
        filters={{
          view: "ledger",
          month: month === todayIst().slice(0, 7) ? undefined : month,
          type: filter === "all" ? undefined : filter,
        }}
        page={page}
        totalPages={totalPages(count)}
      />
    </>
  );
}
