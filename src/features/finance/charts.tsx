import { EmptyState } from "@/components/ui/primitives";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

import { monthLabel, type FinanceReport } from "./report";

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const axisLabel = (paise: number) => `₹${compact.format(paise / 100)}`;

/** Rounds up to 1, 2 or 5 × 10^n so gridlines land on readable values. */
export function niceCeiling(value: number) {
  if (value <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}

function Legend() {
  return (
    <ul className="text-muted flex gap-4 text-xs" aria-label="Legend">
      <li className="flex items-center gap-1.5">
        <span className="bg-series-income size-2.5 rounded-sm" aria-hidden />
        Income
      </li>
      <li className="flex items-center gap-1.5">
        <span className="bg-series-expense size-2.5 rounded-sm" aria-hidden />
        Expenses
      </li>
    </ul>
  );
}

/** Grouped bars per month: income and expenses on one shared axis. */
export function MonthlyChart({ months }: { months: FinanceReport["months"] }) {
  const max = niceCeiling(Math.max(0, ...months.flatMap((m) => [m.income_paise, m.expense_paise])));
  if (max === 0) {
    return <EmptyState title="No income or expenses in this period" />;
  }
  const spansYears = new Set(months.map((m) => m.month.slice(0, 4))).size > 1;
  const pct = (v: number) => `${(v / max) * 100}%`;
  const labelEvery = months.length > 18 ? 3 : months.length > 9 ? 2 : 1;

  return (
    <div className="px-6 pb-6">
      <div className="mb-4 flex justify-end">
        <Legend />
      </div>
      <div className="flex gap-3">
        <div className="text-muted relative w-12 shrink-0 text-right text-[11px]" aria-hidden>
          {[1, 0.5, 0].map((f) => (
            <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
              {axisLabel(max * f)}
            </span>
          ))}
          <div className="h-56" />
        </div>
        <div className="relative min-w-0 flex-1">
          {[0, 0.5, 1].map((f) => (
            <span
              key={f}
              aria-hidden
              className={cn(
                "absolute inset-x-0 border-t",
                f === 1 ? "border-slate-300" : "border-line/80 border-dashed",
              )}
              style={{ top: `${f * 100}%` }}
            />
          ))}
          <ol className="relative flex h-56 items-end gap-1" aria-label="Income and expenses by month">
            {months.map((m, i) => {
              const net = m.income_paise - m.expense_paise;
              // Keep the tooltip inside the card at both ends of the axis.
              const anchor = i < 2 ? "left-0" : i >= months.length - 2 ? "right-0" : "left-1/2 -translate-x-1/2";
              const label = monthLabel(m.month, spansYears);
              return (
                <li
                  key={m.month}
                  tabIndex={0}
                  aria-label={`${label}: income ${formatINR(m.income_paise)}, expenses ${formatINR(m.expense_paise)}`}
                  className="group hover:bg-brand-50/60 focus-visible:bg-brand-50/60 relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-lg px-0.5 outline-none"
                >
                  <span
                    className="bg-series-income w-full max-w-6 rounded-t-[4px]"
                    style={{ height: pct(m.income_paise) }}
                    aria-hidden
                  />
                  <span
                    className="bg-series-expense w-full max-w-6 rounded-t-[4px]"
                    style={{ height: pct(m.expense_paise) }}
                    aria-hidden
                  />
                  <div
                    role="tooltip"
                    className={cn(
                      "ring-line pointer-events-none absolute bottom-full z-10 mb-2 hidden w-44 rounded-2xl bg-white p-3 text-xs shadow-lg ring-1 group-hover:block group-focus-visible:block",
                      anchor,
                    )}
                  >
                    <p className="text-ink mb-1.5 font-semibold">{monthLabel(m.month, true)}</p>
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-muted flex items-center gap-1.5">
                        <span className="bg-series-income size-2 rounded-sm" />
                        Income
                      </span>
                      <span className="text-ink font-medium">{formatINR(m.income_paise)}</span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-muted flex items-center gap-1.5">
                        <span className="bg-series-expense size-2 rounded-sm" />
                        Expenses
                      </span>
                      <span className="text-ink font-medium">{formatINR(m.expense_paise)}</span>
                    </p>
                    <p className="border-line mt-1.5 flex justify-between gap-2 border-t pt-1.5">
                      <span className="text-muted">Net</span>
                      <span className={cn("font-semibold", net < 0 ? "text-danger" : "text-ink")}>
                        {formatINR(net)}
                      </span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
          <ol className="mt-2 flex gap-1" aria-hidden>
            {months.map((m, i) => (
              <li key={m.month} className="text-muted min-w-0 flex-1 truncate text-center text-[11px]">
                {i % labelEvery === 0 ? monthLabel(m.month, spansYears) : ""}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

/** Ranked horizontal bars for one series, with values and share of total. */
export function BreakdownBars({
  items,
  tone,
  empty,
}: {
  items: { key: string; label: string; paise: number }[];
  tone: "income" | "expense";
  empty: string;
}) {
  const total = items.reduce((sum, i) => sum + i.paise, 0);
  const max = Math.max(0, ...items.map((i) => i.paise));
  if (max === 0) return <EmptyState title={empty} />;
  return (
    <ul className="space-y-3.5 px-6 pb-6">
      {items.map((item) => (
        <li key={item.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink truncate">{item.label}</span>
            <span className="text-ink shrink-0 font-medium">
              {formatINR(item.paise)}
              <span className="text-muted ml-1.5 text-xs font-normal">{Math.round((item.paise / total) * 100)}%</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div
              className={cn("h-2 rounded-full", tone === "income" ? "bg-series-income" : "bg-series-expense")}
              style={{ width: `${(item.paise / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
