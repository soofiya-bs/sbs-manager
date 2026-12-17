import { formatINR } from "@/lib/money";
import { humanize } from "@/lib/utils";

export type AuditRow = {
  id: number;
  table_name: string;
  action: string;
  record_id: string;
  actor_id: string | null;
  old_data: unknown;
  new_data: unknown;
  created_at: string;
};

export type ActivityKind =
  | "student"
  | "lead"
  | "payment"
  | "review"
  | "orientation"
  | "enrollment"
  | "payout"
  | "expense"
  | "project"
  | "leave"
  | "visit";

export type Activity = {
  id: number;
  kind: ActivityKind;
  title: string;
  detail: string | null;
  tag: string;
  href: string;
  at: string;
  actorId: string | null;
};

type Json = Record<string, unknown>;

/** "agentic_ai" → "Agentic AI". */
export const trackLabel = (id: string | null) => (id ? humanize(id).replace(/\bai\b/gi, "AI") : "Track");

const asObject = (value: unknown): Json =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
const str = (value: unknown) => (typeof value === "string" && value ? value : null);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/**
 * Turns an audit-log row into a human feed entry, or null for changes that are
 * not interesting on a dashboard (edits, internal bookkeeping).
 */
export function describeAuditEvent(row: AuditRow): Activity | null {
  const next = asObject(row.new_data);
  const prev = asObject(row.old_data);
  const base = { id: row.id, at: row.created_at, actorId: row.actor_id };
  const becameStatus = (status: string) => row.action === "UPDATE" && next.status === status && prev.status !== status;

  switch (row.table_name) {
    case "students":
      if (row.action !== "INSERT") return null;
      return {
        ...base,
        kind: "student",
        title: str(next.full_name) ?? "New student",
        detail: str(next.goal),
        tag: "New student",
        href: `/students/${row.record_id}`,
      };
    case "leads":
      if (row.action === "INSERT") {
        return {
          ...base,
          kind: "lead",
          title: str(next.full_name) ?? "New lead",
          detail: str(next.source) ? `Source: ${humanize(str(next.source)!)}` : null,
          tag: "New lead",
          href: `/leads/${row.record_id}`,
        };
      }
      if (becameStatus("converted")) {
        return {
          ...base,
          kind: "lead",
          title: str(next.full_name) ?? "Lead",
          detail: "Converted to student",
          tag: "Converted",
          href: `/leads/${row.record_id}`,
        };
      }
      return null;
    case "payments": {
      const amount = num(next.amount_paise);
      const detail = [amount !== null ? formatINR(amount) : null, str(next.description)].filter(Boolean).join(" · ");
      if (becameStatus("paid")) {
        return {
          ...base,
          kind: "payment",
          title: "Payment received",
          detail: detail || null,
          tag: str(next.receipt_number) ?? "Paid",
          href: `/payments/${row.record_id}`,
        };
      }
      if (row.action === "INSERT") {
        return {
          ...base,
          kind: "payment",
          title: "Payment raised",
          detail: detail || null,
          tag: humanize(str(next.purpose) ?? "payment"),
          href: `/payments/${row.record_id}`,
        };
      }
      return null;
    }
    case "reviews": {
      const week = num(next.week_number);
      const weekLabel = week !== null ? `Week ${week}` : "Review";
      if (row.action === "INSERT") {
        const attempt = num(next.attempt);
        return {
          ...base,
          kind: "review",
          title: "Review scheduled",
          detail: attempt && attempt > 1 ? `${weekLabel} · attempt ${attempt}` : weekLabel,
          tag: "Scheduled",
          href: `/reviews/${row.record_id}`,
        };
      }
      if (becameStatus("completed")) {
        return {
          ...base,
          kind: "review",
          title: "Review completed",
          detail: weekLabel,
          tag: humanize(str(next.outcome) ?? "completed"),
          href: `/reviews/${row.record_id}`,
        };
      }
      return null;
    }
    case "orientations": {
      const student = str(next.student_id);
      if (!student) return null;
      if (row.action === "INSERT") {
        return {
          ...base,
          kind: "orientation",
          title: "Orientation scheduled",
          detail: null,
          tag: "Orientation",
          href: `/students/${student}`,
        };
      }
      if (becameStatus("completed")) {
        return {
          ...base,
          kind: "orientation",
          title: "Orientation completed",
          detail: null,
          tag: "Orientation",
          href: `/students/${student}`,
        };
      }
      return null;
    }
    case "enrollments": {
      const student = str(next.student_id);
      if (row.action !== "INSERT" || !student) return null;
      return {
        ...base,
        kind: "enrollment",
        title: "Enrolled in a track",
        detail: trackLabel(str(next.track_id)),
        tag: next.fresher_override === true ? "Override" : "Enrolled",
        href: `/students/${student}`,
      };
    }
    case "reviewer_payouts": {
      const reviewer = str(next.reviewer_id);
      const amount = num(next.amount_paise);
      if (row.action !== "INSERT" || !reviewer) return null;
      return {
        ...base,
        kind: "payout",
        title: "Reviewer paid",
        detail: amount !== null ? formatINR(amount) : null,
        tag: "Payout",
        href: `/reviewers/${reviewer}`,
      };
    }
    case "expenses": {
      const amount = num(next.amount_paise);
      const detail = [amount !== null ? formatINR(amount) : null, str(next.title)].filter(Boolean).join(" · ") || null;
      const href = `/expenses/${row.record_id}`;
      const isClaim = str(next.claimant_id) !== null;
      if (row.action === "INSERT") {
        return isClaim
          ? { ...base, kind: "expense", title: "Expense claim submitted", detail, tag: "Claim", href }
          : { ...base, kind: "expense", title: "Expense recorded", detail, tag: "Company", href };
      }
      for (const [status, title] of [
        ["approved", "Claim approved"],
        ["rejected", "Claim rejected"],
        ["reimbursed", "Claim reimbursed"],
      ] as const) {
        if (becameStatus(status)) return { ...base, kind: "expense", title, detail, tag: humanize(status), href };
      }
      return null;
    }
    case "projects": {
      const href = `/projects/${row.record_id}`;
      const name = str(next.name);
      if (row.action === "INSERT")
        return { ...base, kind: "project", title: "Project created", detail: name, tag: "Project", href };
      if (becameStatus("completed"))
        return { ...base, kind: "project", title: "Project completed", detail: name, tag: "Completed", href };
      return null;
    }
    case "milestones": {
      if (!becameStatus("completed")) return null;
      const projectId = str(next.project_id);
      return {
        ...base,
        kind: "project",
        title: "Milestone completed",
        detail: str(next.title),
        tag: "Milestone",
        href: projectId ? `/projects/${projectId}` : "/projects",
      };
    }
    case "project_billing": {
      if (!becameStatus("received")) return null;
      const amount = num(next.amount_paise);
      const projectId = str(next.project_id);
      return {
        ...base,
        kind: "payment",
        title: "Client payment received",
        detail: [amount !== null ? formatINR(amount) : null, str(next.title)].filter(Boolean).join(" · ") || null,
        tag: "Project",
        href: projectId ? `/projects/${projectId}` : "/projects",
      };
    }
    case "leave_requests": {
      if (row.action !== "INSERT") return null;
      const start = str(next.start_on);
      const end = str(next.end_on);
      return {
        ...base,
        kind: "leave",
        title: "Leave requested",
        detail: start ? (end && end !== start ? `${start} to ${end}` : start) : null,
        tag: humanize(str(next.leave_type) ?? "leave"),
        href: "/leave",
      };
    }
    case "client_visits": {
      if (row.action !== "INSERT") return null;
      return {
        ...base,
        kind: "visit",
        title: "Client visit recorded",
        detail: str(next.purpose),
        tag: "Visit",
        href: `/visits/${row.record_id}`,
      };
    }
    default:
      return null;
  }
}
