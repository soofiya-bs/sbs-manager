import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Card, CardHeader, PageHeader, StatCard, Table, Td, Th } from "@/components/ui/primitives";
import { BreakdownBars, MonthlyChart } from "@/features/finance/charts";
import {
  monthLabel,
  parseFinanceReport,
  RANGE_PRESETS,
  resolveRange,
  type RangePreset,
} from "@/features/finance/report";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Finance report" };

const SOURCE_LABELS: Record<string, string> = {
  orientation: "Orientation fees",
  review: "Review fees",
  other: "Other income",
};

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  await requireRole("admin");
  const params = await searchParams;
  const today = todayIst();
  const range = resolveRange(params, today);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finance_report", { p_from: range.from, p_to: range.to });
  if (error) throw error;
  const report = parseFinanceReport(data);
  const net = report.income_paise - report.expense_paise;
  const spansYears = new Set(report.months.map((m) => m.month.slice(0, 4))).size > 1;
  const csvHref = `/api/reports/finance?from=${range.from}&to=${range.to}`;

  return (
    <>
      <PageHeader
        title="Finance report"
        description={`${formatDate(range.from)} – ${formatDate(range.to)}`}
        actions={
          <a href={csvHref} className={buttonClasses("secondary")}>
            <Download className="size-4" aria-hidden />
            Export CSV
          </a>
        }
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-2" aria-label="Date range">
          {(Object.keys(RANGE_PRESETS) as RangePreset[]).map((p) => (
            <Link
              key={p}
              href={`/reports?range=${p}`}
              aria-current={p === range.preset ? "page" : undefined}
              className={cn(
                "rounded-full px-3 py-1 text-sm ring-1 ring-inset",
                p === range.preset ? "bg-navy-900 ring-navy-900 text-white" : "ring-line hover:bg-brand-50 bg-white",
              )}
            >
              {RANGE_PRESETS[p]}
            </Link>
          ))}
        </nav>
        <form className="flex flex-wrap items-center gap-2" aria-label="Custom range">
          <Input
            type="date"
            name="from"
            defaultValue={range.from}
            max={today}
            aria-label="From"
            className="h-9 w-auto"
          />
          <span className="text-muted text-sm">to</span>
          <Input type="date" name="to" defaultValue={range.to} max={today} aria-label="To" className="h-9 w-auto" />
          <button type="submit" className="border-line hover:bg-brand-50 h-9 rounded-full border bg-white px-4 text-sm">
            Apply
          </button>
        </form>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Income" value={formatINR(report.income_paise)} hint="Fees received" tone="blue" />
        <StatCard
          label="Expenses"
          value={formatINR(report.expense_paise)}
          hint="Company spend, approved claims, reviewer payouts"
          tone="amber"
        />
        <StatCard
          label={net < 0 ? "Net loss" : "Net profit"}
          value={formatINR(net)}
          hint={
            net < 0
              ? "Expenses exceeded income"
              : report.income_paise > 0
                ? `${Math.round((net / report.income_paise) * 100)}% margin`
                : "Income minus expenses"
          }
          tone={net < 0 ? "red" : "green"}
        />
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Income vs expenses" description="By month — hover or focus a month for details" />
          <MonthlyChart months={report.months} />
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Expenses by category" />
            <BreakdownBars
              tone="expense"
              empty="No expenses in this period"
              items={report.expenses_by_category.map((c) => ({ key: c.key, label: c.name, paise: c.paise }))}
            />
          </Card>
          <Card>
            <CardHeader title="Income by source" />
            <BreakdownBars
              tone="income"
              empty="No income in this period"
              items={report.income_by_source.map((s) => ({
                key: s.key,
                label: SOURCE_LABELS[s.key] ?? s.key,
                paise: s.paise,
              }))}
            />
          </Card>
        </div>

        <Card>
          <CardHeader title="Month by month" description="The same figures as a table" />
          <Table>
            <thead>
              <tr>
                <Th>Month</Th>
                <Th className="text-right">Income</Th>
                <Th className="text-right">Expenses</Th>
                <Th className="text-right">Net</Th>
              </tr>
            </thead>
            <tbody>
              {report.months.map((m) => {
                const monthNet = m.income_paise - m.expense_paise;
                return (
                  <tr key={m.month}>
                    <Td>{monthLabel(m.month, spansYears)}</Td>
                    <Td className="text-right">{formatINR(m.income_paise)}</Td>
                    <Td className="text-right">{formatINR(m.expense_paise)}</Td>
                    <Td className={cn("text-right font-medium", monthNet < 0 && "text-danger")}>
                      {formatINR(monthNet)}
                    </Td>
                  </tr>
                );
              })}
              <tr className="bg-brand-50/50 font-semibold">
                <Td>Total</Td>
                <Td className="text-right">{formatINR(report.income_paise)}</Td>
                <Td className="text-right">{formatINR(report.expense_paise)}</Td>
                <Td className={cn("text-right", net < 0 && "text-danger")}>{formatINR(net)}</Td>
              </tr>
            </tbody>
          </Table>
        </Card>
        <p className="text-muted text-xs">
          Income is counted when a fee is marked paid. Expenses count company spend and approved or reimbursed claims on
          the date spent, and reviewer payouts on the date paid. Pending and rejected claims are excluded.
        </p>
      </div>
    </>
  );
}
