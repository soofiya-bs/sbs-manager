import "server-only";

import { createClient } from "@/lib/supabase/server";

export async function listActiveTracks() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tracks")
    .select("id, name, allows_freshers")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw error;
  return data;
}
