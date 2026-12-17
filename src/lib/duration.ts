/**
 * Work time is stored as whole minutes. People type it many ways:
 * "2", "1.5", "1:30", "1h 30m", "90m". All of those parse here.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (!text) return null;

  let minutes: number;
  let match: RegExpMatchArray | null;
  if ((match = text.match(/^(\d{1,2}):([0-5]\d)$/))) {
    minutes = Number(match[1]) * 60 + Number(match[2]);
  } else if ((match = text.match(/^(\d{1,2}(?:\.\d{1,2})?)\s*(?:h|hr|hrs|hours?)?$/))) {
    minutes = Math.round(Number(match[1]) * 60);
  } else if ((match = text.match(/^(\d{1,3})\s*(?:m|min|mins|minutes?)$/))) {
    minutes = Number(match[1]);
  } else if ((match = text.match(/^(\d{1,2})\s*h(?:rs?|ours?)?\s*(\d{1,2})\s*m(?:ins?|inutes?)?$/))) {
    minutes = Number(match[1]) * 60 + Number(match[2]);
  } else {
    return null;
  }
  return Number.isSafeInteger(minutes) ? minutes : null;
}

/** 90 -> "1h 30m", 120 -> "2h", 45 -> "45m". */
export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return "0h";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
