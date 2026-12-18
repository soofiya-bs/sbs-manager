import { describe, expect, it } from "vitest";

import { monthBounds, monthLabel, parseMonth, shiftMonth } from "../ledger-period";

describe("ledger months", () => {
  it("falls back to the current month for missing or bad values", () => {
    expect(parseMonth(undefined, "2026-12-18")).toBe("2026-12");
    expect(parseMonth("2026-13", "2026-12-18")).toBe("2026-12");
    expect(parseMonth("1900-01", "2026-12-18")).toBe("2026-12");
    expect(parseMonth(["2026-01"], "2026-12-18")).toBe("2026-12");
    expect(parseMonth("2026-02", "2026-12-18")).toBe("2026-02");
  });

  it("knows month lengths, including leap years", () => {
    expect(monthBounds("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(monthBounds("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("moves across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("labels months", () => {
    expect(monthLabel("2026-12")).toBe("December 2026");
  });
});
