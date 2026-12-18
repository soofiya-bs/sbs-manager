import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Card, PageHeader, StatCard } from "@/components/ui/primitives";
import { parseSummary } from "@/features/dashboard/summary";
import { EXPENSE_ROW_SELECT, ExpenseTable, type ExpenseRow } from "@/features/expenses/expense-table";
import { listExpenseCategories } from "@/features/expenses/queries";
import { requireRole } from "@/lib/auth/dal";
import { formatINR } from "@/lib/money";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Expenses" };

const VIEWS = {
  all: "All",
  review: "Claims to review",
  reimburse: "To reimburse",
  company: "Company",
} as const;
type View = keyof typeof VIEWS;

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  await requireRole("admin");
  const params = await searchParams;
  const view: View = typeof params.view === "string" && params.view in VIEWS ? (params.view as View) : "all";
  const page = parsePage(params.page);
  const categories = await listExpenseCategories();
  const category =
    typeof params.category === "string" && categories.some((c) => c.id === params.category)
      ? params.category
      : undefined;
  const month = typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month) ? params.month : undefined;

  const supabase = await createClient();
  let query = supabase.from("expenses").select(EXPENSE_ROW_SELECT, { count: "exact" });
  if (view === "review") query = query.eq("status", "pending");
  if (view === "reimburse") query = query.eq("status", "approved");
  if (view === "company") query = query.is("claimant_id", null);
  if (category) query = query.eq("category_id", category);
  if (month) {
    const [y, m] = month.split("-").map(Number) as [number, number];
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    query = query.gte("spent_on", `${month}-01`).lt("spent_on", next);
  }

  const [{ data: rows, count, error }, { data: summary }] = await Promise.all([
    query
      .order("spent_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(...pageRange(page)),
    supabase.rpc("admin_dashboard_summary"),
  ]);
  if (error) throw error;
  const s = parseSummary(summary);
  const filters = { view: view === "all" ? undefined : view, category, month };

  return (
    <>
      <PageHeader
        title="Expenses"
        description="Company spend and team expense claims."
        actions={
          <>
            <LinkButton href="/reports" variant="secondary">
              Reports
            </LinkButton>
            <LinkButton href="/expenses/new">Record expense</LinkButton>
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Spent this month" value={formatINR(s.spent_month_paise)} hint="Company + approved claims" />
        <StatCard
          label="Claims to review"
          value={s.claims_pending}
          hint="Waiting for your decision"
          tone={s.claims_pending ? "amber" : "blue"}
        />
        <StatCard
          label="To reimburse"
          value={formatINR(s.claims_to_reimburse_paise)}
          hint="Approved, not yet paid back"
          tone="green"
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <Link
              key={v}
              href={`/expenses${v === "all" ? "" : `?view=${v}`}`}
              aria-current={v === view ? "page" : undefined}
              className={cn(
                "rounded-full px-3 py-1 text-sm ring-1 ring-inset",
                v === view
                  ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
                  : "text-ink ring-line hover:bg-tile-sky/50 bg-white",
              )}
            >
              {VIEWS[v]}
              {v === "review" && s.claims_pending > 0 && ` (${s.claims_pending})`}
            </Link>
          ))}
        </div>
        <form className="flex flex-wrap gap-2">
          {view !== "all" && <input type="hidden" name="view" value={view} />}
          <select
            name="category"
            defaultValue={category ?? ""}
            aria-label="Category"
            className="border-line h-9 rounded-full border bg-white px-3 text-sm"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="month"
            name="month"
            defaultValue={month ?? ""}
            aria-label="Month"
            className="border-line h-9 rounded-full border bg-white px-3 text-sm"
          />
          <button type="submit" className="border-line hover:bg-brand-50 h-9 rounded-full border bg-white px-4 text-sm">
            Filter
          </button>
        </form>
      </div>

      <Card>
        <ExpenseTable
          rows={rows as unknown as ExpenseRow[]}
          showClaimant
          emptyTitle="No expenses here"
          emptyHint={view === "all" ? "Record company spend, or wait for team members to submit claims." : undefined}
        />
      </Card>
      <Pagination basePath="/expenses" filters={filters} page={page} totalPages={totalPages(count)} />
    </>
  );
}
