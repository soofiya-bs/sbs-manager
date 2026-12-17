"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

import {
  billingSchema,
  clientSchema,
  memberSchema,
  milestoneSchema,
  projectSchema,
  receiveSchema,
  taskSchema,
  taskStatusSchema,
  visitSchema,
} from "./schemas";

const input = (formData: FormData) => Object.fromEntries(formData);

function refreshProject(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

// -----------------------------------------------------------------------------
// Clients (admin)
// -----------------------------------------------------------------------------
export async function createClientRecord(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    await authorize("admin");
    const parsed = clientSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { data, error } = await supabase.from("clients").insert(parsed.data).select("id").single();
    if (error) return databaseError(error, formData);
    id = data.id;
    return success("Client added.");
  }, formData);
  if (id) {
    revalidatePath("/clients");
    redirect(`/clients/${id}`);
  }
  return result;
}

export async function updateClientRecord(
  clientId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let saved = false;
  const result = await runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(clientId);
    const parsed = clientSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { error } = await supabase.from("clients").update(parsed.data).eq("id", id);
    if (error) return databaseError(error, formData);
    saved = true;
    return success("Client saved.");
  }, formData);
  if (saved) {
    revalidatePath("/clients");
    redirect(`/clients/${clientId}`);
  }
  return result;
}

// -----------------------------------------------------------------------------
// Projects (admin)
// -----------------------------------------------------------------------------
export async function createProject(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    await authorize("admin");
    const parsed = projectSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { data, error } = await supabase.from("projects").insert(parsed.data).select("id").single();
    if (error) return databaseError(error, formData);
    id = data.id;
    return success("Project created.");
  }, formData);
  if (id) {
    revalidatePath("/projects");
    redirect(`/projects/${id}`);
  }
  return result;
}

export async function updateProject(projectId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  let saved = false;
  const result = await runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(projectId);
    const parsed = projectSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { error } = await supabase.from("projects").update(parsed.data).eq("id", id);
    if (error) return databaseError(error, formData);
    saved = true;
    return success("Project saved.");
  }, formData);
  if (saved) {
    refreshProject(projectId);
    redirect(`/projects/${projectId}`);
  }
  return result;
}

export async function addMember(projectId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(projectId);
    const parsed = memberSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { error } = await supabase.from("project_members").insert({ project_id: id, ...parsed.data });
    if (error) {
      return error.code === "23505"
        ? failure("They are already on this project.", formData)
        : databaseError(error, formData);
    }
    refreshProject(id);
    return success("Added to the project.");
  }, formData);
}

export async function removeMember(projectId: string, employeeId: string): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const project = uuid.parse(projectId);
    const employee = uuid.parse(employeeId);
    const supabase = await createClient();
    // Their open tasks go back to the unassigned pile.
    const { error: unassignError } = await supabase
      .from("tasks")
      .update({ assignee_id: null })
      .eq("project_id", project)
      .eq("assignee_id", employee)
      .neq("status", "done");
    if (unassignError) return databaseError(unassignError);
    const { error } = await supabase
      .from("project_members")
      .delete()
      .eq("project_id", project)
      .eq("employee_id", employee);
    if (error) return databaseError(error);
    refreshProject(project);
    return success("Removed from the project.");
  });
}

// -----------------------------------------------------------------------------
// Milestones (admin)
// -----------------------------------------------------------------------------
export async function createMilestone(projectId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(projectId);
    const parsed = milestoneSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { count } = await supabase
      .from("milestones")
      .select("id", { count: "exact", head: true })
      .eq("project_id", id);
    const { error } = await supabase
      .from("milestones")
      .insert({ project_id: id, ...parsed.data, sort_order: ((count ?? 0) + 1) * 10 });
    if (error) return databaseError(error, formData);
    refreshProject(id);
    return success("Milestone added.");
  }, formData);
}

export async function setMilestoneStatus(
  projectId: string,
  milestoneId: string,
  status: "planned" | "in_progress" | "completed",
): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const project = uuid.parse(projectId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("milestones")
      .update({ status })
      .eq("id", uuid.parse(milestoneId))
      .eq("project_id", project);
    if (error) return databaseError(error);
    refreshProject(project);
    return success(status === "completed" ? "Milestone completed." : "Milestone updated.");
  });
}

export async function deleteMilestone(projectId: string, milestoneId: string): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const project = uuid.parse(projectId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("milestones")
      .delete()
      .eq("id", uuid.parse(milestoneId))
      .eq("project_id", project);
    if (error) return databaseError(error);
    refreshProject(project);
    return success("Milestone removed.");
  });
}

// -----------------------------------------------------------------------------
// Tasks (admin and project members; RLS decides who may touch which)
// -----------------------------------------------------------------------------
async function nextPosition(supabase: Awaited<ReturnType<typeof createClient>>, projectId: string, status: string) {
  const { data } = await supabase
    .from("tasks")
    .select("position")
    .eq("project_id", projectId)
    .eq("status", status as "todo")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.position ?? 0) + 1;
}

export async function createTask(projectId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin", "employee");
    const id = uuid.parse(projectId);
    const parsed = taskSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const position = await nextPosition(supabase, id, parsed.data.status);
    const { error } = await supabase.from("tasks").insert({ project_id: id, ...parsed.data, position });
    if (error) return databaseError(error, formData);
    refreshProject(id);
    return success("Task added.");
  }, formData);
}

export async function updateTask(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  let projectId: string | undefined;
  const result = await runAction(async () => {
    await authorize("admin", "employee");
    const id = uuid.parse(taskId);
    const parsed = taskSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { data, error } = await supabase.from("tasks").update(parsed.data).eq("id", id).select("project_id");
    if (error) return databaseError(error, formData);
    if (!data[0]) return failure("This task no longer exists.", formData);
    projectId = data[0].project_id;
    return success("Task saved.");
  }, formData);
  if (projectId) {
    refreshProject(projectId);
    revalidatePath(`/tasks/${taskId}`);
    redirect(`/projects/${projectId}/board`);
  }
  return result;
}

/** Moves a card to another column (to the bottom of it). */
export async function moveTask(taskId: string, status: string): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin", "employee");
    const id = uuid.parse(taskId);
    const target = taskStatusSchema.parse(status);
    const supabase = await createClient();
    const { data: task } = await supabase.from("tasks").select("project_id, status").eq("id", id).maybeSingle();
    if (!task) return failure("This task no longer exists.");
    if (task.status === target) return success("No change.");
    const position = await nextPosition(supabase, task.project_id, target);
    const { data, error } = await supabase.from("tasks").update({ status: target, position }).eq("id", id).select("id");
    if (error) return databaseError(error);
    if (!data.length) return failure("You cannot move this task.");
    refreshProject(task.project_id);
    return success("Task moved.");
  });
}

export async function deleteTask(taskId: string): Promise<ActionState> {
  let projectId: string | undefined;
  const result = await runAction(async () => {
    await authorize("admin", "employee");
    const supabase = await createClient();
    const { data, error } = await supabase.from("tasks").delete().eq("id", uuid.parse(taskId)).select("project_id");
    if (error) return databaseError(error);
    if (!data[0]) return failure("Only the person who created a task (or an admin) can delete it.");
    projectId = data[0].project_id;
    return success("Task deleted.");
  });
  if (projectId) {
    refreshProject(projectId);
    redirect(`/projects/${projectId}/board`);
  }
  return result;
}

// -----------------------------------------------------------------------------
// Billing (admin)
// -----------------------------------------------------------------------------
export async function createBilling(projectId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(projectId);
    const parsed = billingSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { error } = await supabase.from("project_billing").insert({ project_id: id, ...parsed.data });
    if (error) return databaseError(error, formData);
    refreshProject(id);
    revalidatePath("/reports");
    return success("Billing line added.");
  }, formData);
}

export async function receiveBilling(
  projectId: string,
  billingId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const project = uuid.parse(projectId);
    const parsed = receiveSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("project_billing")
      .update({ status: "received", ...parsed.data })
      .eq("id", uuid.parse(billingId))
      .eq("project_id", project)
      .eq("status", "due")
      .select("id");
    if (error) return databaseError(error, formData);
    if (!data.length) return failure("This line is no longer due.", formData);
    refreshProject(project);
    revalidatePath("/reports");
    return success("Payment recorded.");
  }, formData);
}

export async function cancelBilling(projectId: string, billingId: string): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const project = uuid.parse(projectId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("project_billing")
      .update({ status: "cancelled" })
      .eq("id", uuid.parse(billingId))
      .eq("project_id", project);
    if (error) return databaseError(error);
    refreshProject(project);
    revalidatePath("/reports");
    return success("Billing line cancelled.");
  });
}

// -----------------------------------------------------------------------------
// Client visits (admin and employees)
// -----------------------------------------------------------------------------
export async function createVisit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    const user = await authorize("admin", "employee");
    const parsed = visitSchema.safeParse(input(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("client_visits")
      .insert({ ...parsed.data, employee_id: user.id })
      .select("id")
      .single();
    if (error) return databaseError(error, formData);
    id = data.id;
    return success("Visit recorded.");
  }, formData);
  if (id) {
    revalidatePath("/visits");
    redirect(`/visits/${id}`);
  }
  return result;
}

export async function deleteVisit(visitId: string): Promise<ActionState> {
  let deleted = false;
  const result = await runAction(async () => {
    await authorize("admin", "employee");
    const supabase = await createClient();
    const { data, error } = await supabase.from("client_visits").delete().eq("id", uuid.parse(visitId)).select("id");
    if (error) return databaseError(error);
    if (!data.length) return failure("You can only delete your own visits.");
    deleted = true;
    return success("Visit deleted.");
  });
  if (deleted) {
    revalidatePath("/visits");
    redirect("/visits");
  }
  return result;
}
