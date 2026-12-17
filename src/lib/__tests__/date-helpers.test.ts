import { describe, expect, it } from "vitest";

import { addDaysIso, daysInclusive, startOfWeekIst } from "../dates";

describe("date helpers", () => {
  it("shifts dates across month and year ends", () => {
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysIso("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("finds the Monday of a week", () => {
    expect(startOfWeekIst("2026-12-17")).toBe("2026-12-14"); // Thursday
    expect(startOfWeekIst("2026-12-20")).toBe("2026-12-14"); // Sunday
    expect(startOfWeekIst("2026-12-14")).toBe("2026-12-14"); // Monday
  });
  it("counts days inclusively", () => {
    expect(daysInclusive("2026-12-17", "2026-12-17")).toBe(1);
    expect(daysInclusive("2026-12-30", "2027-01-02")).toBe(4);
  });
});
