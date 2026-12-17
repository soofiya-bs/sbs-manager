import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

/** Active employee profiles, for team pickers (admin). */
export const listEmployeeOptions = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "employee")
    .eq("is_active", true)
    .order("full_name")
    .limit(1000);
  if (error) throw error;
  return data.map((p) => ({ id: p.id, name: p.full_name }));
});

/** Clients for pickers; RLS limits employees to their projects' clients. */
export const listClientOptions = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("clients").select("id, name, company").order("name").limit(1000);
  if (error) throw error;
  return data.map((c) => ({ id: c.id, name: c.company ? `${c.company} · ${c.name}` : c.name }));
});

/** Projects visible to the caller (all for admins, their own for employees). */
export const listProjectOptions = cache(async (opts: { openOnly?: boolean } = {}) => {
  const supabase = await createClient();
  let query = supabase.from("projects").select("id, name, client_id, status").order("name").limit(1000);
  if (opts.openOnly) query = query.in("status", ["proposed", "active", "on_hold"]);
  const { data, error } = await query;
  if (error) throw error;
  return data.map((p) => ({ id: p.id, name: p.name, clientId: p.client_id }));
});

/** A project with its team and milestones, or null if the caller cannot see it. */
export const getProject = cache(async (id: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select(
      "*, clients(id, name, company), project_members(employee_id, role, profiles(full_name, email)), milestones(id, title, due_on, status, completed_on, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  data.milestones.sort((a, b) => a.sort_order - b.sort_order);
  data.project_members.sort((a, b) => (a.profiles?.full_name ?? "").localeCompare(b.profiles?.full_name ?? ""));
  return data;
});

export function projectTeam(project: NonNullable<Awaited<ReturnType<typeof getProject>>>) {
  return project.project_members.map((m) => ({ id: m.employee_id, name: m.profiles?.full_name ?? "Team member" }));
}
