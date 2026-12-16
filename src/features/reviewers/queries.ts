import "server-only";

import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

/** Active reviewers as select options (admin only via RLS). */
export async function listReviewerOptions() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviewers")
    .select("profile_id, is_external, hourly_rate_paise, profiles!inner(full_name, is_active)")
    .eq("is_active", true)
    .eq("profiles.is_active", true);
  if (error) throw error;

  return data
    .map((r) => ({
      id: r.profile_id,
      name: r.profiles.full_name,
      rate: r.is_external ? `${formatINR(r.hourly_rate_paise)}/hr` : "internal",
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
