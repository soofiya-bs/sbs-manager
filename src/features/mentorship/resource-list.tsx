import { ExternalLink } from "lucide-react";

import type { Json } from "@/lib/supabase/database.types";
import { safeHref } from "@/lib/utils";

/** Renders stored roadmap resources; only http(s) links become anchors. */
export function ResourceList({ resources }: { resources: Json }) {
  if (!Array.isArray(resources) || resources.length === 0) return null;
  const items = resources.flatMap((r) => {
    if (!r || typeof r !== "object" || Array.isArray(r)) return [];
    const href = safeHref(typeof r.url === "string" ? r.url : null);
    if (!href) return [];
    return [{ href, label: typeof r.label === "string" && r.label ? r.label : href }];
  });
  if (items.length === 0) return null;

  return (
    <ul className="mt-2 space-y-1">
      {items.map((item) => (
        <li key={item.href}>
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-700 inline-flex items-center gap-1 text-sm hover:underline"
          >
            <ExternalLink className="size-3" aria-hidden />
            {item.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
