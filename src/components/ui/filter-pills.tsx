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
            "rounded-full px-3 py-1 text-sm ring-1 ring-inset",
            item.active ? "bg-navy-900 ring-navy-900 text-white" : "ring-line hover:bg-brand-50 bg-white",
          )}
        >
          {item.label}
          {item.count ? ` (${item.count})` : ""}
        </Link>
      ))}
    </nav>
  );
}
