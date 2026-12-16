import { describe, expect, it } from "vitest";

import { buildUpiUri, isValidVpa } from "../upi";

describe("UPI", () => {
  it("validates VPAs", () => {
    expect(isValidVpa("sbs.mentor@okhdfcbank")).toBe(true);
    expect(isValidVpa("no-at-sign")).toBe(false);
    expect(isValidVpa("a@b c")).toBe(false);
  });

  it("builds an NPCI pay URI with rupee amount and encoded spaces", () => {
    const uri = buildUpiUri({
      vpa: "sbs@upi",
      payeeName: "SBS Mentorship",
      amountPaise: 150050,
      note: "Week 1 review",
    });
    const params = new URL(uri.replace("upi://", "https://x/")).searchParams;
    expect(uri.startsWith("upi://pay?")).toBe(true);
    expect(uri).not.toContain("+");
    expect(params.get("pa")).toBe("sbs@upi");
    expect(params.get("am")).toBe("1500.50");
    expect(params.get("cu")).toBe("INR");
  });

  it("refuses invalid input", () => {
    expect(() => buildUpiUri({ vpa: "bad", payeeName: "x", amountPaise: 100, note: "" })).toThrow();
    expect(() => buildUpiUri({ vpa: "a@upi", payeeName: "x", amountPaise: 0, note: "" })).toThrow();
  });
});
