import { NextResponse } from "next/server";

import { deliverPendingEmails } from "@/features/notifications/delivery";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/secure-compare";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

/**
 * Scheduled job: queues review reminders, then sends every pending email.
 * Call every 5–15 minutes with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  const secret = env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: reminders, error } = await admin.rpc("enqueue_review_reminders");
  if (error) console.error("[cron] reminders failed", error.code, error.message);

  const delivery = await deliverPendingEmails({ maxBatches: 20, budgetMs: 45_000 });
  return NextResponse.json({ reminders: reminders ?? 0, ...delivery }, { headers: { "Cache-Control": "no-store" } });
}
