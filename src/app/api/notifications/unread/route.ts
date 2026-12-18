import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Polled by the header bell so the badge stays current between navigations.
 * Kept to one verified-session check plus one indexed count; RLS limits the
 * count to the caller's own notifications.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  return NextResponse.json({ count: count ?? 0 }, { headers: { "Cache-Control": "private, no-store" } });
}
