import "server-only";

import { createClient } from "@/lib/supabase/server";

/** Unread count for the signed-in user (RLS limits rows to their own). */
export async function unreadNotificationCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) {
    console.error("[notifications] count failed", error.code, error.message);
    return 0;
  }
  return count ?? 0;
}

export async function listNotifications(limit = 50) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}
