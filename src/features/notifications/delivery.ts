import "server-only";

import { after } from "next/server";

import { buildIcs, parseCalendarEvent } from "@/lib/email/ics";
import { describeMailError, senderAddress, sendEmail } from "@/lib/email/mailer";
import { renderEmail } from "@/lib/email/template";
import { env, mailConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const ACTION_LABELS: Partial<Record<string, string>> = {
  payment_due: "Pay online",
  payment_received: "View receipt",
  feedback_published: "Read feedback",
  review_scheduled: "View review",
  review_updated: "View review",
  review_reminder: "View review",
  work_submitted: "Open review",
  task_assigned: "Open task",
};

type ClaimedEmail = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  data: unknown;
  email: string;
  full_name: string;
};

async function deliverOne(row: ClaimedEmail): Promise<boolean> {
  const admin = createAdminClient();
  try {
    const actionUrl = row.href ? new URL(row.href, env.NEXT_PUBLIC_SITE_URL).toString() : null;
    const { html, text } = renderEmail({
      greetingName: row.full_name,
      title: row.title,
      body: row.body,
      actionUrl,
      actionLabel: ACTION_LABELS[row.kind],
    });
    const event = parseCalendarEvent(row.data);
    const organizer = senderAddress();
    await sendEmail({
      to: { email: row.email, name: row.full_name },
      subject: row.title,
      html,
      text,
      calendar: event
        ? {
            method: event.method,
            content: buildIcs(event, {
              organizerEmail: organizer.email,
              organizerName: organizer.name,
              attendeeEmail: row.email,
              attendeeName: row.full_name,
            }),
          }
        : undefined,
    });
    await admin.rpc("complete_notification_email", { p_id: row.id, p_ok: true });
    return true;
  } catch (error) {
    const reason = describeMailError(error);
    console.error("[email] send failed", row.id, reason);
    await admin.rpc("complete_notification_email", { p_id: row.id, p_ok: false, p_error: reason });
    return false;
  }
}

/**
 * Sends pending notification emails until the outbox is empty, the batch cap
 * is hit or the time budget runs out. Safe to run concurrently: rows are
 * claimed with SKIP LOCKED.
 */
export async function deliverPendingEmails({
  maxBatches = 4,
  budgetMs = 20_000,
}: { maxBatches?: number; budgetMs?: number } = {}): Promise<{ sent: number; failed: number }> {
  if (!mailConfigured) return { sent: 0, failed: 0 };
  const admin = createAdminClient();
  const started = Date.now();
  let sent = 0;
  let failed = 0;

  for (let batch = 0; batch < maxBatches && Date.now() - started < budgetMs; batch++) {
    const { data, error } = await admin.rpc("claim_notification_emails", { p_limit: 25 });
    if (error) {
      console.error("[email] claim failed", error.code, error.message);
      break;
    }
    if (!data?.length) break;
    const results = await Promise.all((data as ClaimedEmail[]).map(deliverOne));
    for (const ok of results) {
      if (ok) sent += 1;
      else failed += 1;
    }
    if (data.length < 25) break;
  }
  return { sent, failed };
}

/**
 * Sends the emails a request just queued, after the response has gone out.
 * Best effort: anything left over is picked up by the scheduled job.
 */
export function deliverEmailsAfterResponse() {
  if (!mailConfigured) return;
  after(async () => {
    try {
      await deliverPendingEmails({ maxBatches: 2, budgetMs: 10_000 });
    } catch (error) {
      console.error("[email] background delivery failed", error);
    }
  });
}
