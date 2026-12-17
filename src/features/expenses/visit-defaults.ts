import "server-only";

import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

/**
 * Prefill for "claim travel for this visit". Only the caller's own visits
 * qualify (RLS hides others from employees; the check below covers admins).
 */
export async function visitExpenseDefaults(visitParam: unknown, userId: string) {
  if (typeof visitParam !== "string" || !uuid.safeParse(visitParam).success) return undefined;
  const supabase = await createClient();
  const { data: visit } = await supabase
    .from("client_visits")
    .select("id, employee_id, visited_on, clients(name, company)")
    .eq("id", visitParam)
    .maybeSingle();
  if (!visit || visit.employee_id !== userId) return undefined;
  const client = visit.clients ? (visit.clients.company ?? visit.clients.name) : "client";
  return {
    title: `Travel: visit to ${client}`.slice(0, 120),
    category_id: "travel",
    spent_on: visit.visited_on,
    client_visit_id: visit.id,
    visitLabel: `your visit to ${client} on ${formatDate(visit.visited_on)}`,
  };
}
