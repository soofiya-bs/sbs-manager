/**
 * Minimal RFC 5545 calendar invites (iMIP). Gmail, Google Calendar, Outlook
 * and Apple Calendar all add, update and remove events from these: the UID
 * identifies the session, a higher SEQUENCE replaces an earlier invite and
 * METHOD:CANCEL removes it.
 */

export type CalendarEvent = {
  uid: string;
  title: string;
  /** ISO timestamp. */
  start: string;
  minutes: number;
  url?: string | null;
  method: "REQUEST" | "CANCEL";
  sequence: number;
};

export type CalendarPeople = {
  organizerEmail: string;
  organizerName?: string;
  attendeeEmail: string;
  attendeeName?: string;
};

/** Escapes TEXT values (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Quoted parameter values may not contain DQUOTE or control characters. */
function paramValue(value: string): string {
  return `"${value.replace(/["\r\n\t\\;,:]/g, " ").trim()}"`;
}

/** Folds lines longer than 75 octets (RFC 5545 §3.1) without splitting characters. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const charSize = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (size + charSize > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += charSize;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** 2026-12-18T16:30:00.000Z -> 20261218T163000Z */
export function icsDate(value: Date): string {
  return value
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function mailto(email: string): string {
  if (!/^[^\s@<>"]+@[^\s@<>"]+$/.test(email)) throw new Error("Invalid calendar address.");
  return `mailto:${email}`;
}

export function buildIcs(event: CalendarEvent, people: CalendarPeople, now = new Date()): string {
  const start = new Date(event.start);
  if (Number.isNaN(start.getTime())) throw new Error("Invalid event start.");
  const minutes = Math.min(Math.max(Math.round(event.minutes), 5), 24 * 60);
  const end = new Date(start.getTime() + minutes * 60_000);
  const cancelled = event.method === "CANCEL";
  const url = event.url && /^https:\/\/[^\s]+$/.test(event.url) ? event.url : null;
  const description = [url ? `Join: ${url}` : null, "Sent by SBS Manager."].filter(Boolean).join("\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//SBS//SBS Manager//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    `METHOD:${event.method}`,
    "BEGIN:VEVENT",
    `UID:${escapeText(event.uid)}`,
    `SEQUENCE:${Math.max(0, Math.trunc(event.sequence))}`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${escapeText(event.title)}`,
    `DESCRIPTION:${escapeText(description)}`,
    ...(url ? [`LOCATION:${escapeText(url)}`, `URL:${url}`] : []),
    `ORGANIZER;CN=${paramValue(people.organizerName ?? "SBS")}:${mailto(people.organizerEmail)}`,
    `ATTENDEE;CN=${paramValue(people.attendeeName ?? people.attendeeEmail)};ROLE=REQ-PARTICIPANT;` +
      `PARTSTAT=${cancelled ? "DECLINED" : "NEEDS-ACTION"};RSVP=FALSE:${mailto(people.attendeeEmail)}`,
    `STATUS:${cancelled ? "CANCELLED" : "CONFIRMED"}`,
    "TRANSP:OPAQUE",
    ...(cancelled ? [] : ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "TRIGGER:-PT15M", "END:VALARM"]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

/** Validates the `event` object stored on a notification. */
export function parseCalendarEvent(data: unknown): CalendarEvent | null {
  if (!data || typeof data !== "object") return null;
  const event = (data as { event?: unknown }).event;
  if (!event || typeof event !== "object") return null;
  const e = event as Record<string, unknown>;
  if (
    typeof e.uid !== "string" ||
    typeof e.title !== "string" ||
    typeof e.start !== "string" ||
    typeof e.minutes !== "number" ||
    (e.method !== "REQUEST" && e.method !== "CANCEL") ||
    typeof e.sequence !== "number"
  ) {
    return null;
  }
  return {
    uid: e.uid,
    title: e.title,
    start: e.start,
    minutes: e.minutes,
    url: typeof e.url === "string" ? e.url : null,
    method: e.method,
    sequence: e.sequence,
  };
}
