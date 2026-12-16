import { describe, expect, it } from "vitest";

import { pageHref, pageRange, parsePage, totalPages } from "../pagination";

describe("pagination", () => {
  it("parses page numbers defensively", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("3")).toBe(3);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-4")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage(["2", "5"])).toBe(1);
    expect(parsePage("999999999")).toBe(10_000);
  });

  it("computes inclusive ranges", () => {
    expect(pageRange(1)).toEqual([0, 49]);
    expect(pageRange(3, 20)).toEqual([40, 59]);
  });

  it("computes page counts", () => {
    expect(totalPages(null)).toBe(1);
    expect(totalPages(0)).toBe(1);
    expect(totalPages(50)).toBe(1);
    expect(totalPages(51)).toBe(2);
  });

  it("keeps filters and drops page 1", () => {
    expect(pageHref("/payments", { status: "paid" }, 1)).toBe("/payments?status=paid");
    expect(pageHref("/payments", { status: "paid", q: undefined }, 2)).toBe("/payments?status=paid&page=2");
  });
});
