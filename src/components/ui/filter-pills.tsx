import Link from "next/link";

import { cn } from "@/lib/utils";

/** A row of link "tabs" for list filters; the active one is marked for assistive tech. */
export function FilterPills({
  items,
  label,
}: {
  items: { href: string; label: string; active: boolean; count?: number }[];
  label: string;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 transition-colors ring-inset",
            item.active
              ? "bg-tile-sky text-navy-900 ring-brand-200 font-semibold"
              : "ring-line text-ink hover:bg-tile-sky/50 bg-white",
          )}
        >
          {item.label}
          {item.count ? (
            <span className="text-navy-900 rounded-full bg-white/80 px-1.5 text-xs font-semibold">{item.count}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
