import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

export const getAppSettings = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("app_settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return data;
});
