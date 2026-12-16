import {
  Banknote,
  BookOpenCheck,
  ClipboardCheck,
  Compass,
  GraduationCap,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";

import { describeAuditEvent, type Activity, type ActivityKind } from "./activity";

const icons: Record<ActivityKind, LucideIcon> = {
  student: GraduationCap,
  lead: UserPlus,
  payment: Banknote,
  review: ClipboardCheck,
  orientation: Compass,
  enrollment: BookOpenCheck,
  payout: Wallet,
};

const tagTones: Record<ActivityKind, "blue" | "green" | "amber" | "slate"> = {
  student: "blue",
  lead: "slate",
  payment: "green",
  review: "blue",
  orientation: "amber",
  enrollment: "blue",
  payout: "green",
};

const weekdayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Recent business events across the company, newest first. Admin only (RLS). */
export async function LiveFeed({ limit = 8 }: { limit?: number }) {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("audit_log")
    .select("id, table_name, action, record_id, actor_id, old_data, new_data, created_at")
    .in("table_name", ["students", "leads", "payments", "reviews", "orientations", "enrollments", "reviewer_payouts"])
    .order("created_at", { ascending: false })
    .limit(limit * 5);
  if (error) throw error;

  const events = rows
    .map(describeAuditEvent)
    .filter((event): event is Activity => event !== null)
    .slice(0, limit);

  const actorIds = [...new Set(events.map((e) => e.actorId).filter((id): id is string => !!id))];
  const { data: actors } = actorIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", actorIds)
    : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, a.full_name]));

  return (
    <Card className="h-full">
      <CardHeader title="Live feed" description="Latest activity across SBS" />
      {events.length === 0 ? (
        <EmptyState title="No activity yet" description="New students, payments and reviews appear here." />
      ) : (
        <ol className="space-y-3 px-4 pb-5">
          {events.map((event) => {
            const Icon = icons[event.kind];
            const at = new Date(event.at);
            const actor = event.actorId ? actorName.get(event.actorId) : null;
            return (
              <li key={event.id} className="flex gap-3">
                <div className="flex w-14 shrink-0 flex-col items-center pt-1 text-center">
                  <span className="text-ink ring-line grid size-10 place-items-center rounded-full bg-white ring-1">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="text-ink mt-1.5 text-[11px] font-medium">{weekdayFormat.format(at)}</span>
                  <span className="text-ink text-[11px] font-medium whitespace-nowrap">{dayFormat.format(at)}</span>
                  <span className="text-muted text-[11px]">{timeFormat.format(at)}</span>
                </div>
                <Link
                  href={event.href}
                  className="hover:ring-brand-200 ring-line/80 min-w-0 flex-1 rounded-2xl bg-white p-3.5 ring-1 transition-shadow hover:shadow-md"
                >
                  <p className="text-ink truncate text-sm font-semibold">{event.title}</p>
                  {event.detail && <p className="text-muted mt-0.5 truncate text-xs">{event.detail}</p>}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <Badge tone={tagTones[event.kind]}>{event.tag}</Badge>
                    {actor && <span className="text-muted truncate text-xs">by {actor}</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
