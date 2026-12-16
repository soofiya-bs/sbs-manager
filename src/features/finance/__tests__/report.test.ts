import { describe, expect, it } from "vitest";

import { financialYearStart, monthLabel, parseFinanceReport, presetRange, resolveRange } from "../report";

describe("finance report ranges", () => {
  it("uses the Indian financial year (April to March)", () => {
    expect(financialYearStart("2026-12-16")).toBe("2026-04-01");
    expect(financialYearStart("2027-03-31")).toBe("2026-04-01");
    expect(financialYearStart("2027-04-01")).toBe("2027-04-01");
  });

  it("computes month-based presets across year boundaries", () => {
    expect(presetRange("month", "2026-12-16")).toEqual({ from: "2026-12-01", to: "2026-12-16" });
    expect(presetRange("last3", "2027-01-10")).toEqual({ from: "2026-11-01", to: "2027-01-10" });
    expect(presetRange("last12", "2026-12-16")).toEqual({ from: "2026-01-01", to: "2026-12-16" });
  });

  it("accepts a valid custom range and falls back otherwise", () => {
    expect(resolveRange({ from: "2026-05-01", to: "2026-06-30" }, "2026-12-16")).toMatchObject({
      from: "2026-05-01",
      to: "2026-06-30",
      preset: null,
    });
    expect(resolveRange({ from: "2026-06-30", to: "2026-05-01" }, "2026-12-16").preset).toBe("fy");
    expect(resolveRange({ from: "2020-01-01", to: "2026-01-01" }, "2026-12-16").preset).toBe("fy");
    expect(resolveRange({ from: "2026-02-31", to: "2026-03-01" }, "2026-12-16").preset).toBe("fy");
    expect(resolveRange({ range: "last3" }, "2026-12-16")).toMatchObject({ from: "2026-10-01", preset: "last3" });
    expect(resolveRange({ range: "bogus" }, "2026-12-16").preset).toBe("fy");
  });

  it("formats month labels", () => {
    expect(monthLabel("2026-04", false)).toBe("Apr");
    expect(monthLabel("2026-04", true)).toMatch(/Apr.*26/);
  });

  it("parses the database payload defensively", () => {
    const report = parseFinanceReport({ from: "2026-04-01", to: "2026-12-16", income_paise: "1500", months: null });
    expect(report.income_paise).toBe(1500);
    expect(report.expense_paise).toBe(0);
    expect(report.months).toEqual([]);
  });
});
