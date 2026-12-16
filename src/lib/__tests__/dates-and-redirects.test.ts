import { describe, expect, it } from "vitest";

import { safeNextPath } from "../auth/redirect";
import { isoToIstLocal, istLocalToIso } from "../dates";
import { safeHref } from "../utils";

describe("IST conversion", () => {
  it("treats datetime-local input as IST", () => {
    expect(istLocalToIso("2026-12-16T10:00")).toBe("2026-12-16T04:30:00.000Z");
  });
  it("round-trips", () => expect(isoToIstLocal(istLocalToIso("2026-01-31T23:45")!)).toBe("2026-01-31T23:45"));
  it("rejects garbage", () => expect(istLocalToIso("tomorrow")).toBeNull());
});

describe("safeNextPath (open-redirect protection)", () => {
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "/auth/callback", ""])("rejects %s", (v) =>
    expect(safeNextPath(v)).toBe("/dashboard"),
  );
  it("allows in-app paths", () => expect(safeNextPath("/students/1?tab=a")).toBe("/students/1?tab=a"));
});

describe("safeHref", () => {
  it("blocks script URLs", () => expect(safeHref("javascript:alert(1)")).toBeUndefined());
  it("allows https", () => expect(safeHref("https://github.com/x")).toBe("https://github.com/x"));
});
