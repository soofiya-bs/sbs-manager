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
        <ul className="divide-line divide-y">
          {tasks.map((t) => (
            <li key={t.id}>
              <Link href={t.href} className="hover:bg-brand-50/60 flex items-center justify-between gap-4 px-5 py-3">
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
