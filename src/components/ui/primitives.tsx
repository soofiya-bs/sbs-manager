import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cn, humanize } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-card shadow-soft bg-white/85 ring-1 ring-white backdrop-blur-sm", className)}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 px-6 pt-5 pb-3", className)}>
      <div>
        <h2 className="text-ink text-lg font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-muted mt-0.5 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-6 pt-2 pb-6", className)} {...props} />;
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="text-muted mb-1 text-sm">{eyebrow}</div>}
        <h1 className="text-ink text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        {description && <p className="text-muted mt-1 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

type Tone = "blue" | "cyan" | "indigo" | "green" | "amber" | "red" | "slate";

const tones: Record<Tone, string> = {
  // Blue and red share the dashboard's pastel tile colours.
  blue: "bg-tile-sky text-brand-800 ring-brand-200/60",
  cyan: "bg-tile-cyan text-cyan-900 ring-cyan-200/70",
  indigo: "bg-tile-indigo text-indigo-800 ring-indigo-200/70",
  green: "bg-emerald-100/70 text-emerald-800 ring-emerald-200/60",
  amber: "bg-tile-amber text-amber-900 ring-amber-200/70",
  red: "bg-tile-rose text-rose-800 ring-rose-200/60",
  slate: "bg-slate-100 text-slate-700 ring-slate-200/70",
};

const statusTones: Record<string, Tone> = {
  // generic
  active: "blue",
  scheduled: "blue",
  new: "blue",
  in_progress: "blue",
  completed: "green",
  paid: "green",
  approved: "blue",
  reimbursed: "green",
  rejected: "red",
  pass: "green",
  converted: "green",
  // lead temperature: the dashboard's tile colours
  hot: "red",
  warm: "indigo",
  cold: "blue",
  future: "amber",
  unqualified: "cyan",
  junk: "slate",
  pending: "amber",
  orientation_pending: "amber",
  orientation_booked: "amber",
  contacted: "amber",
  paused: "amber",
  repeat: "amber",
  not_started: "slate",
  switched: "slate",
  cancelled: "slate",
  refunded: "slate",
  dropped: "red",
  lost: "red",
  no_show: "red",
  // projects & people
  proposed: "slate",
  on_hold: "amber",
  planned: "slate",
  todo: "slate",
  review: "amber",
  done: "green",
  due: "amber",
  received: "green",
};

const statusLabels: Record<string, string> = {
  todo: "To do",
  review: "In review",
  on_hold: "On hold",
};

export function Badge({
  tone = "slate",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTones[status] ?? "slate"}>{statusLabels[status] ?? humanize(status)}</Badge>;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <p className="text-ink text-sm font-medium">{title}</p>
      {description && <p className="text-muted mt-1 max-w-sm text-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto px-2 pb-2">
      <table
        className={cn(
          // Pastel header band (rounded at both ends) and a soft row hover, as on the dashboard.
          "w-full text-left text-sm",
          "[&_thead_th]:bg-brand-50/80 [&_thead_th:first-child]:rounded-l-xl [&_thead_th:last-child]:rounded-r-xl",
          "[&_tbody_tr:hover]:bg-brand-50/60 [&_tbody_tr]:transition-colors",
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function Th({ className, ...props }: ComponentProps<"th">) {
  return <th scope="col" className={cn("text-navy-900/70 px-4 py-3 text-xs font-semibold", className)} {...props} />;
}

export function Td({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("border-line/70 text-ink border-b px-4 py-3.5 align-top", className)} {...props} />;
}

export function DescriptionList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-muted text-xs font-medium">{item.label}</dt>
          <dd className="text-ink mt-1 text-sm [overflow-wrap:anywhere] whitespace-pre-line">{item.value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Stat cards take the dashboard's pastel tile fills. Cards that need attention
 * are rose; the rest cycle sky -> cyan -> indigo by position, so neighbours
 * always differ and a row reads like the dashboard summary.
 */
const statFills: Partial<Record<Tone, string>> = {
  red: "bg-tile-rose",
  amber: "bg-tile-rose",
};
const cycledFill = "[&:nth-child(3n+1)]:bg-tile-sky [&:nth-child(3n+2)]:bg-tile-cyan [&:nth-child(3n)]:bg-tile-indigo";

export function StatCard({
  label,
  value,
  hint,
  tone = "blue",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
}) {
  return (
    <Card className={cn("p-5 ring-white/60", statFills[tone] ?? cycledFill)}>
      <p className="text-navy-900/70 text-sm font-medium">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-2xl font-semibold tracking-tight",
          tone === "red" ? "text-rose-700" : "text-navy-900",
        )}
      >
        {value}
      </p>
      {hint && <p className="text-navy-900/60 mt-0.5 text-xs">{hint}</p>}
    </Card>
  );
}

export function Notice({ tone = "blue", children }: { tone?: Tone; children: ReactNode }) {
  return <div className={cn("rounded-2xl px-4 py-3 text-sm ring-1 ring-inset", tones[tone])}>{children}</div>;
}

/** Round icon button/link, as used in the card corners of the design. */
export function IconLink({ href, label, children }: { href: string; label: string; children?: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="text-ink ring-line grid size-9 shrink-0 place-items-center rounded-full bg-white/90 ring-1 transition-colors ring-inset hover:bg-white"
    >
      {children ?? <ArrowUpRight className="size-4" aria-hidden />}
    </Link>
  );
}

const avatarColours = [
  "bg-brand-100 text-brand-800",
  "bg-cyan-100 text-cyan-800",
  "bg-indigo-100 text-indigo-800",
  "bg-sky-100 text-sky-800",
];

/** Initials avatar with a colour picked deterministically from the name. */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const colour = avatarColours[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % avatarColours.length];
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold",
        colour,
        size === "sm" && "size-8 text-xs",
        size === "md" && "size-10 text-sm",
        size === "lg" && "size-24 rounded-[1.75rem] text-3xl",
      )}
    >
      {initials || "?"}
    </span>
  );
}

export type TileTone = "sky" | "cyan" | "indigo" | "rose" | "amber";

const tileTones: Record<TileTone, string> = {
  sky: "bg-tile-sky",
  cyan: "bg-tile-cyan",
  indigo: "bg-tile-indigo",
  rose: "bg-tile-rose",
  amber: "bg-tile-amber",
};

/** Pastel summary tile: title, count bubble and a link into the detail. */
export function SummaryTile({
  title,
  count,
  hint,
  href,
  tone,
}: {
  title: string;
  count: number;
  hint: string;
  href: string;
  tone: TileTone;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex min-h-32 flex-col justify-between rounded-3xl p-4 transition-transform hover:-translate-y-0.5",
        tileTones[tone],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-navy-900 max-w-[9rem] text-sm leading-snug font-semibold">{title}</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/55 transition-colors group-hover:bg-white/90">
          <ArrowUpRight className="text-navy-900 size-4" aria-hidden />
        </span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <p className="text-navy-900/60 text-xs">{hint}</p>
        <span className="text-navy-900 grid size-10 place-items-center rounded-full bg-white/50 text-sm font-semibold">
          {count}
        </span>
      </div>
    </Link>
  );
}
