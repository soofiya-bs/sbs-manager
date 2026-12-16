export const DEFAULT_PAGE_SIZE = 50;

/** Reads a 1-based `page` search param; anything invalid becomes page 1. */
export function parsePage(value: string | string[] | undefined): number {
  const n = Number.parseInt(typeof value === "string" ? value : "1", 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 10_000) : 1;
}

/** Inclusive row range for PostgREST `.range(from, to)`. */
export function pageRange(page: number, pageSize = DEFAULT_PAGE_SIZE): [from: number, to: number] {
  const from = (page - 1) * pageSize;
  return [from, from + pageSize - 1];
}

export function totalPages(count: number | null, pageSize = DEFAULT_PAGE_SIZE): number {
  return Math.max(1, Math.ceil((count ?? 0) / pageSize));
}

/** Builds a list URL keeping the current filters, with `page` replaced. */
export function pageHref(basePath: string, filters: Record<string, string | undefined>, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
