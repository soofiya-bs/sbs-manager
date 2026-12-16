import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export type TimelineItem = {
  id: string | number;
  icon: LucideIcon;
  title: ReactNode;
  detail?: ReactNode;
  tag?: string;
  tagTone?: "blue" | "green" | "amber" | "red" | "slate";
  aside?: ReactNode;
  href?: string;
  footer?: ReactNode;
  at: string;
};

const weekdayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const cardClasses = "min-w-0 flex-1 rounded-2xl bg-white p-3.5 ring-1 ring-line/80";

/** Feed column: date stamp and icon on the left, an event card on the right. */
export function Timeline({
  title,
  description,
  items,
  empty,
  emptyHint,
  className,
}: {
  title: string;
  description?: string;
  items: TimelineItem[];
  empty: string;
  emptyHint?: string;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader title={title} description={description} />
      {items.length === 0 ? (
        <EmptyState title={empty} description={emptyHint} />
      ) : (
        <ol className="space-y-3 px-4 pb-5">
          {items.map((item) => {
            const Icon = item.icon;
            const at = new Date(item.at);
            const body = (
              <>
                <p className="text-ink truncate text-sm font-semibold">{item.title}</p>
                {item.detail && <p className="text-muted mt-0.5 truncate text-xs">{item.detail}</p>}
                {(item.tag || item.aside) && (
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {item.tag ? <Badge tone={item.tagTone ?? "slate"}>{item.tag}</Badge> : <span />}
                    {item.aside && <span className="text-muted truncate text-xs">{item.aside}</span>}
                  </div>
                )}
              </>
            );
            return (
              <li key={item.id} className="flex gap-3">
                <div className="flex w-14 shrink-0 flex-col items-center pt-1 text-center">
                  <span className="text-ink ring-line grid size-10 place-items-center rounded-full bg-white ring-1">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="text-ink mt-1.5 text-[11px] font-medium">{weekdayFormat.format(at)}</span>
                  <span className="text-ink text-[11px] font-medium whitespace-nowrap">{dayFormat.format(at)}</span>
                  <span className="text-muted text-[11px]">{timeFormat.format(at)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  {item.href ? (
                    <Link
                      href={item.href}
                      className={cn(cardClasses, "hover:ring-brand-200 block transition-shadow hover:shadow-md")}
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className={cardClasses}>{body}</div>
                  )}
                  {item.footer && <div className="mt-2 px-1">{item.footer}</div>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
