import type { ReactNode } from "react";

import { Avatar, Card } from "@/components/ui/primitives";

export type HeroStat = { label: string; value: ReactNode; hint?: ReactNode; bar: string };

/** Dashboard header card: who you are and the figures that matter to you. */
export function ProfileHero({
  name,
  avatarName,
  subtitle,
  email,
  stats,
}: {
  name: string;
  /** Whose initials to show, when the heading is not a person's name. */
  avatarName?: string;
  subtitle: ReactNode;
  email: string;
  stats: HeroStat[];
}) {
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center gap-5">
        <Avatar name={avatarName ?? name} size="lg" />
        <div className="min-w-0">
          <p className="text-ink text-xl font-semibold tracking-tight">{name}</p>
          <p className="text-muted mt-0.5 text-sm">{subtitle}</p>
          <p className="text-muted mt-2 text-sm">{email}</p>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-muted text-sm">{stat.label}</dt>
            <dd className="text-ink mt-1 text-2xl font-semibold tracking-tight">{stat.value}</dd>
            {stat.hint && <dd className="text-muted text-xs">{stat.hint}</dd>}
            <span className={`mt-3 block h-1.5 rounded-full ${stat.bar}`} aria-hidden />
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** Number of whole days (at least 1) since an ISO timestamp. */
export function daysSince(iso: string | null | undefined, now = new Date()): number | null {
  if (!iso) return null;
  return Math.max(1, Math.ceil((now.getTime() - new Date(iso).getTime()) / 86_400_000));
}

export function updatedLabel(now = new Date()) {
  const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return `Updated ${time.format(now)}`;
}
