/** The company operates in India; all display uses IST regardless of server TZ. */
export const APP_TIME_ZONE = "Asia/Kolkata";

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  return dateFmt.format(typeof value === "string" ? new Date(value) : value);
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return dateTimeFmt.format(typeof value === "string" ? new Date(value) : value);
}

/**
 * Converts a `<input type="datetime-local">` value (interpreted as IST) to an
 * ISO timestamp. IST has no DST, so a fixed +05:30 offset is exact.
 */
export function istLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(local)) return null;
  const withSeconds = local.length === 16 ? `${local}:00` : local;
  const date = new Date(`${withSeconds}+05:30`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** ISO timestamp -> value for `<input type="datetime-local">` in IST. */
export function isoToIstLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const shifted = new Date(new Date(iso).getTime() + 330 * 60_000);
  return shifted.toISOString().slice(0, 16);
}

/** Today's date (YYYY-MM-DD) in IST. */
export function todayIst(): string {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

/** True when `iso` is more than `minutes` in the future. */
export function startsMoreThan(iso: string, minutes: number): boolean {
  return new Date(iso).getTime() - Date.now() > minutes * 60_000;
}
