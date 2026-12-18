"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { databaseError, runAction, success, type ActionState } from "@/lib/actions";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

/** Only same-site paths: never follow a stored link off the site. */
function safeInternalPath(href: string | null): string {
  return href && /^\/[^/\\]/.test(href) ? href : "/notifications";
}

/** Marks one notification read and opens what it points at. */
export async function openNotification(id: string): Promise<void> {
  await requireUser();
  let destination = "/notifications";
  if (uuid.safeParse(id).success) {
    const supabase = await createClient();
    // RLS limits the update to the user's own row.
    const { data, error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .select("href")
      .maybeSingle();
    if (error) console.error("[notifications] open failed", error.code, error.message);
    else destination = safeInternalPath(data?.href ?? null);
  }
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function markAllNotificationsRead(): Promise<ActionState> {
  return runAction(async () => {
    await requireUser();
    const supabase = await createClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .is("read_at", null);
    if (error) return databaseError(error);
    revalidatePath("/", "layout");
    return success("All caught up.");
  });
}
