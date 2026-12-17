import { NextResponse, type NextRequest } from "next/server";

import { csvCell } from "@/features/finance/csv";
import { INCOME_SOURCE_LABELS, monthLabel, parseFinanceReport, resolveRange } from "@/features/finance/report";
import { getCurrentUser } from "@/lib/auth/dal";
import { todayIst } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const rupees = (paise: number) => (paise / 100).toFixed(2);

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const params = Object.fromEntries(request.nextUrl.searchParams);
  const range = resolveRange(params, todayIst());
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finance_report", { p_from: range.from, p_to: range.to });
  if (error) return NextResponse.json({ error: "Could not build the report" }, { status: 400 });
  const report = parseFinanceReport(data);

  const rows: (string | number)[][] = [
    ["SBS finance report", `${range.from} to ${range.to}`],
    [],
    ["Month", "Income (INR)", "Expenses (INR)", "Net (INR)"],
    ...report.months.map((m) => [
      monthLabel(m.month, true),
      rupees(m.income_paise),
      rupees(m.expense_paise),
      rupees(m.income_paise - m.expense_paise),
    ]),
    [
      "Total",
      rupees(report.income_paise),
      rupees(report.expense_paise),
      rupees(report.income_paise - report.expense_paise),
    ],
    [],
    ["Expense category", "Amount (INR)"],
    ...report.expenses_by_category.map((c) => [c.name, rupees(c.paise)]),
    [],
    ["Income source", "Amount (INR)"],
    ...report.income_by_source.map((s) => [INCOME_SOURCE_LABELS[s.key] ?? s.key, rupees(s.paise)]),
  ];
  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");

  return new NextResponse(`﻿${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sbs-finance-${range.from}-to-${range.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
