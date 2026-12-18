/** Month handling for the money ledger. Months are "YYYY-MM" in IST. */

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** A valid "YYYY-MM" from the URL, or the month containing `today`. */
export function parseMonth(value: unknown, today: string): string {
  if (typeof value === "string" && MONTH.test(value)) {
    const year = Number(value.slice(0, 4));
    if (year >= 2015 && year <= 2100) return value;
  }
  return today.slice(0, 7);
}

/** First and last calendar day of a month, as ISO dates. */
export function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}
