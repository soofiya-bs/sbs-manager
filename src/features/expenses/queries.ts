import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

export const listExpenseCategories = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expense_categories")
    .select("id, name, is_active")
    .order("sort_order")
    .order("name");
  if (error) throw error;
  return data;
});
