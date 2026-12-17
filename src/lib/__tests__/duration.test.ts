import { describe, expect, it } from "vitest";

import { formatDuration, parseDuration } from "../duration";

describe("parseDuration", () => {
  it.each([
    ["2", 120],
    ["1.5", 90],
    ["1.25h", 75],
    ["1:30", 90],
    ["0:45", 45],
    ["90m", 90],
    ["45 min", 45],
    ["1h 30m", 90],
    ["2 hours", 120],
  ])("parses %s", (input, expected) => expect(parseDuration(input)).toBe(expected));

  it.each(["", "abc", "1:75", "-1", "1,5", "100:00"])("rejects %s", (input) => expect(parseDuration(input)).toBeNull());
});

describe("formatDuration", () => {
  it("formats minutes", () => {
    expect(formatDuration(90)).toBe("1h 30m");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(0)).toBe("0h");
  });
});
