/** Prevents open redirects: only same-origin absolute paths are allowed. */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (next.startsWith("/auth/") || next.startsWith("/login")) return fallback;
  return next;
}
