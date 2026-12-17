import { z } from "zod";

const paise = z.coerce.number().int().catch(0);

const reportSchema = z.object({
  from: z.string(),
  to: z.string(),
  income_paise: paise,
  expense_paise: paise,
  income_by_source: z.array(z.object({ key: z.string(), paise })).catch([]),
  expenses_by_category: z.array(z.object({ key: z.string(), name: z.string(), paise })).catch([]),
  months: z.array(z.object({ month: z.string(), income_paise: paise, expense_paise: paise })).catch([]),
});

export type FinanceReport = z.infer<typeof reportSchema>;

/** Validates the jsonb returned by finance_report(). */
export function parseFinanceReport(raw: unknown): FinanceReport {
  return reportSchema.parse(raw);
}

export const INCOME_SOURCE_LABELS: Record<string, string> = {
  orientation: "Orientation fees",
  review: "Review fees",
  projects: "Project payments",
  other: "Other income",
};

export const RANGE_PRESETS = {
  month: "This month",
  last3: "Last 3 months",
  fy: "This financial year",
  last12: "Last 12 months",
} as const;
export type RangePreset = keyof typeof RANGE_PRESETS;

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** First day of the month `back` months before the month of `today` (YYYY-MM-DD). */
function monthStart(today: string, back: number) {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const index = y * 12 + (m - 1) - back;
  return iso(Math.floor(index / 12), (index % 12) + 1, 1);
}

/** Indian financial year: 1 April to 31 March. */
export function financialYearStart(today: string) {
  const [y, m] = today.split("-").map(Number) as [number, number];
  return iso(m >= 4 ? y : y - 1, 4, 1);
}

export function presetRange(preset: RangePreset, today: string): { from: string; to: string } {
  switch (preset) {
    case "month":
      return { from: monthStart(today, 0), to: today };
    case "last3":
      return { from: monthStart(today, 2), to: today };
    case "fy":
      return { from: financialYearStart(today), to: today };
    case "last12":
      return { from: monthStart(today, 11), to: today };
  }
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
/** Strict YYYY-MM-DD: rejects impossible dates such as 2026-02-31, which Date would roll over. */
const validDate = (v: unknown): v is string => {
  if (typeof v !== "string" || !isoDate.test(v)) return false;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === v;
};

/**
 * Resolves the report range from search params: a custom from/to (if valid,
 * ordered and at most three years) or else a preset (default: financial year).
 */
export function resolveRange(params: Record<string, string | string[] | undefined>, today: string) {
  const { from, to } = params;
  if (validDate(from) && validDate(to) && from <= to) {
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (days <= 366 * 3) return { from, to, preset: null as RangePreset | null };
  }
  const preset: RangePreset =
    typeof params.range === "string" && params.range in RANGE_PRESETS ? (params.range as RangePreset) : "fy";
  return { ...presetRange(preset, today), preset };
}

export function monthLabel(month: string, withYear: boolean) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    ...(withYear ? { year: "2-digit" } : {}),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}
