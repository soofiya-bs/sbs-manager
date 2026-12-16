import { describe, expect, it } from "vitest";

import { csvCell } from "../csv";

describe("csvCell", () => {
  it("passes numbers through, including negatives", () => {
    expect(csvCell(12)).toBe("12");
    expect(csvCell("-1300.50")).toBe("-1300.50");
  });

  it("neutralises spreadsheet formulas", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+1+1")).toBe("'+1+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("-2+3")).toBe("'-2+3");
  });

  it("quotes commas, quotes and newlines", () => {
    expect(csvCell("Cloud, hosting")).toBe('"Cloud, hosting"');
    expect(csvCell("a\nb")).toBe('"a\nb"');
  });
});
