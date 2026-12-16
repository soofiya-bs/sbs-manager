import Link from "next/link";
import type { ReactNode } from "react";

import { Card, CardHeader, EmptyState } from "@/components/ui/primitives";

export type Task = { id: string; href: string; title: ReactNode; meta: ReactNode; urgent?: boolean };

export function TaskList({
  title,
  tasks,
  empty,
  action,
}: {
  title: string;
  tasks: Task[];
  empty: string;
  action?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader title={`${title}${tasks.length ? ` (${tasks.length})` : ""}`} actions={action} />
      {tasks.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <ul className="space-y-1.5 px-3 pb-4">
          {tasks.map((t) => (
            <li key={t.id}>
              <Link
                href={t.href}
                className="ring-line/60 hover:ring-brand-200 flex items-center justify-between gap-4 rounded-2xl bg-white/70 px-4 py-3 ring-1 transition-colors hover:bg-white"
              >
                <span className="text-ink text-sm font-medium">{t.title}</span>
                <span className={t.urgent ? "text-danger text-xs font-medium" : "text-muted text-xs"}>{t.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
