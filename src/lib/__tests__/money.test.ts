import { describe, expect, it } from "vitest";

import { formatINR, paiseToRupeesInput, rupeesToPaise } from "../money";

describe("rupeesToPaise", () => {
  it.each([
    ["1500", 150000],
    ["1,500", 150000],
    ["₹500", 50000],
    ["1500.5", 150050],
    ["1500.05", 150005],
    ["0", 0],
  ])("parses %s", (input, expected) => expect(rupeesToPaise(input)).toBe(expected));

  it.each(["", "abc", "-5", "1.234", "1e3", "12.3.4"])("rejects %s", (input) =>
    expect(rupeesToPaise(input)).toBeNull(),
  );
});

describe("formatting", () => {
  it("formats paise as INR with Indian grouping", () => expect(formatINR(15000000)).toBe("₹1,50,000"));
  it("always shows two decimals when there are paise", () => {
    expect(formatINR(45050)).toBe("₹450.50");
    expect(formatINR(-45005)).toBe("-₹450.05");
  });
  it("round-trips input values", () => {
    expect(paiseToRupeesInput(150000)).toBe("1500");
    expect(paiseToRupeesInput(150050)).toBe("1500.50");
  });
});
