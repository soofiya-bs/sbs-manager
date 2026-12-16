/**
 * Money is stored as integer paise (1 INR = 100 paise) everywhere. These
 * helpers are the only place conversions happen.
 */

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrPaiseFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "₹1,50,000" for whole rupees, "₹450.50" (never "₹450.5") when there are paise. */
export function formatINR(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "—";
  return (paise % 100 === 0 ? inrFormatter : inrPaiseFormatter).format(paise / 100);
}

/** Parses a user-entered rupee amount ("1,500", "1500.50") into paise. */
export function rupeesToPaise(input: string | number): number | null {
  const text = String(input).replaceAll(",", "").replace(/^₹/, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(paise) ? paise : null;
}

export function paiseToRupeesInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "";
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}
