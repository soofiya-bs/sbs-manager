import {
  Banknote,
  BookOpenCheck,
  ClipboardCheck,
  CalendarOff,
  Compass,
  FolderKanban,
  GraduationCap,
  MapPin,
  Receipt,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";

import { describeAuditEvent, type Activity, type ActivityKind } from "./activity";
import { Timeline } from "./timeline";

const icons: Record<ActivityKind, LucideIcon> = {
  student: GraduationCap,
  lead: UserPlus,
  payment: Banknote,
  review: ClipboardCheck,
  orientation: Compass,
  enrollment: BookOpenCheck,
  payout: Wallet,
  expense: Receipt,
  project: FolderKanban,
  leave: CalendarOff,
  visit: MapPin,
};

const tagTones: Record<ActivityKind, "blue" | "green" | "amber" | "slate"> = {
  student: "blue",
  lead: "slate",
  payment: "green",
  review: "blue",
  orientation: "amber",
  enrollment: "blue",
  payout: "green",
  expense: "amber",
  project: "blue",
  leave: "amber",
  visit: "slate",
};

/** Recent business events across the company, newest first. Admin only (RLS). */
export async function LiveFeed({ limit = 8 }: { limit?: number }) {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("audit_log")
    .select("id, table_name, action, record_id, actor_id, old_data, new_data, created_at")
    .in("table_name", [
      "students",
      "leads",
      "payments",
      "reviews",
      "orientations",
      "enrollments",
      "reviewer_payouts",
      "expenses",
      "projects",
      "milestones",
      "project_billing",
      "leave_requests",
      "client_visits",
    ])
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
    <Timeline
      title="Live feed"
      description="Latest activity across SBS"
      empty="No activity yet"
      emptyHint="New students, payments and reviews appear here."
      className="h-full"
      items={events.map((event) => {
        const actor = event.actorId ? actorName.get(event.actorId) : null;
        return {
          id: event.id,
          icon: icons[event.kind],
          title: event.title,
          detail: event.detail,
          tag: event.tag,
          tagTone: tagTones[event.kind],
          aside: actor ? `by ${actor}` : undefined,
          href: event.href,
          at: event.at,
        };
      })}
    />
  );
}
