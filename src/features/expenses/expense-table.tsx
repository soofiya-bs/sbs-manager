import { Download, Eye, Paperclip } from "lucide-react";
import Link from "next/link";

import { EmptyState, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { formatDate } from "@/lib/dates";
import { formatINR } from "@/lib/money";

export type ExpenseRow = {
  id: string;
  title: string;
  vendor: string | null;
  amount_paise: number;
  spent_on: string;
  status: string;
  receipt_path: string | null;
  claimant_id: string | null;
  expense_categories: { name: string } | null;
  claimant: { full_name: string } | null;
};

/** Columns needed by ExpenseTable, including the claimant's name. */
export const EXPENSE_ROW_SELECT =
  "id, title, vendor, amount_paise, spent_on, status, receipt_path, claimant_id, expense_categories(name), claimant:profiles!expenses_claimant_id_fkey(full_name)";

export function ExpenseTable({
  rows,
  showClaimant,
  emptyTitle,
  emptyHint,
}: {
  rows: ExpenseRow[];
  showClaimant: boolean;
  emptyTitle: string;
  emptyHint?: string;
}) {
  if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyHint} />;
  return (
    <Table>
      <thead>
        <tr>
          <Th>Date</Th>
          <Th>Expense</Th>
          <Th>Category</Th>
          {showClaimant && <Th>Paid by</Th>}
          <Th className="text-right">Amount</Th>
          <Th>Status</Th>
          <Th>Invoice</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((e) => (
          <tr key={e.id} className="hover:bg-brand-50/50">
            <Td className="whitespace-nowrap">{formatDate(e.spent_on)}</Td>
            <Td>
              <Link href={`/expenses/${e.id}`} className="text-brand-700 font-medium hover:underline">
                {e.title}
              </Link>
              <p className="text-muted flex items-center gap-1 text-xs">
                {e.receipt_path && <Paperclip className="size-3" aria-label="Has receipt" />}
                {e.vendor ?? ""}
              </p>
            </Td>
            <Td>{e.expense_categories?.name ?? "—"}</Td>
            {showClaimant && <Td>{e.claimant_id ? (e.claimant?.full_name ?? "Team member") : "Company"}</Td>}
            <Td className="text-right font-medium whitespace-nowrap">{formatINR(e.amount_paise)}</Td>
            <Td>
              <StatusBadge status={e.status} />
            </Td>
            <Td>
              {e.receipt_path ? (
                <div className="flex items-center gap-1.5">
                  <a
                    href={`/api/expenses/${e.id}/receipt`}
                    target="_blank"
                    rel="noopener"
                    className="bg-tile-sky text-navy-900 hover:bg-brand-200 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold"
                    title={`View the invoice for ${e.title}`}
                  >
                    <Eye className="size-3.5" aria-hidden />
                    View
                  </a>
                  <a
                    href={`/api/expenses/${e.id}/receipt?download=1`}
                    download
                    className="text-navy-900 ring-line hover:bg-brand-50 grid size-8 place-items-center rounded-full bg-white ring-1 ring-inset"
                    aria-label={`Download the invoice for ${e.title}`}
                    title="Download"
                  >
                    <Download className="size-3.5" aria-hidden />
                  </a>
                </div>
              ) : (
                <span className="text-muted text-xs">Not attached</span>
              )}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
