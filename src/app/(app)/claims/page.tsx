import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Card, PageHeader } from "@/components/ui/primitives";
import { EXPENSE_ROW_SELECT, ExpenseTable, type ExpenseRow } from "@/features/expenses/expense-table";
import { requireRole } from "@/lib/auth/dal";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "My claims" };

const FILTERS = ["pending", "approved", "reimbursed", "rejected"] as const;

export default async function ClaimsPage({ searchParams }: PageProps<"/claims">) {
  const user = await requireRole("employee");
  const params = await searchParams;
  const status =
    typeof params.status === "string" && (FILTERS as readonly string[]).includes(params.status)
      ? (params.status as (typeof FILTERS)[number])
      : undefined;
  const page = parsePage(params.page);

  const supabase = await createClient();
  let query = supabase.from("expenses").select(EXPENSE_ROW_SELECT, { count: "exact" }).eq("claimant_id", user.id);
  if (status) query = query.eq("status", status);
  const {
    data: rows,
    count,
    error,
  } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(...pageRange(page));
  if (error) throw error;

  return (
    <>
      <PageHeader
        title="My claims"
        description="Expenses you paid for SBS and want reimbursed."
        actions={<LinkButton href="/claims/new">New claim</LinkButton>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {[undefined, ...FILTERS].map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `/claims?status=${s}` : "/claims"}
            aria-current={s === status ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1 text-sm ring-1 ring-inset",
              s === status
                ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
                : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
            )}
          >
            {s ? humanize(s) : "All"}
          </Link>
        ))}
      </div>
      <Card>
        <ExpenseTable
          rows={rows as unknown as ExpenseRow[]}
          showClaimant={false}
          emptyTitle="No claims yet"
          emptyHint="Submit a claim with the bill attached to get reimbursed."
        />
      </Card>
      <Pagination basePath="/claims" filters={{ status }} page={page} totalPages={totalPages(count)} />
    </>
  );
}
