"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import type { TablesInsert } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

import { consultationSchema, type ConsultationStatus } from "./schemas";

const input = (formData: FormData) => Object.fromEntries(formData);

/** Admins pick the host; employees always host their own (the database enforces it too). */
type Parsed = { ok: true; row: TablesInsert<"consultations"> } | { ok: false; state: ActionState };

async function parse(formData: FormData): Promise<Parsed> {
  const user = await authorize("admin", "employee");
  const parsed = consultationSchema.safeParse(input(formData));
  if (!parsed.success) return { ok: false, state: validationError(parsed.error, formData) };
  const { host_id, ...rest } = parsed.data;
  return { ok: true, row: { ...rest, host_id: user.role === "admin" && host_id ? host_id : user.id } };
}

export async function createConsultation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    const parsed = await parse(formData);
    if (!parsed.ok) return parsed.state;
    const supabase = await createClient();
    const { data, error } = await supabase.from("consultations").insert(parsed.row).select("id").single();
    if (error) return databaseError(error, formData);
    id = data.id;
    return success("Consultation booked.");
  }, formData);
  if (id) {
    revalidatePath("/consultations");
    redirect(`/consultations/${id}?saved=1`);
  }
  return result;
}

export async function updateConsultation(
  consultationId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    const parsed = await parse(formData);
    if (!parsed.ok) return parsed.state;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("consultations")
      .update(parsed.row)
      .eq("id", uuid.parse(consultationId))
      .select("id");
    if (error) return databaseError(error, formData);
    if (!data.length) return failure("You can only change consultations you host.");
    id = data[0].id;
    return success("Consultation saved.");
  }, formData);
  if (id) {
    revalidatePath("/consultations");
    redirect(`/consultations/${id}?saved=1`);
  }
  return result;
}

/** Quick status buttons on the detail page (completed, cancelled, no show). */
export async function setConsultationStatus(consultationId: string, status: ConsultationStatus): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin", "employee");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("consultations")
      .update({ status })
      .eq("id", uuid.parse(consultationId))
      .select("id");
    if (error) return databaseError(error);
    if (!data.length) return failure("You can only change consultations you host.");
    revalidatePath("/consultations");
    revalidatePath(`/consultations/${consultationId}`);
    return success("Status updated.");
  });
}

export async function deleteConsultation(consultationId: string): Promise<ActionState> {
  let deleted = false;
  const result = await runAction(async () => {
    await authorize("admin", "employee");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("consultations")
      .delete()
      .eq("id", uuid.parse(consultationId))
      .select("id");
    if (error) return databaseError(error);
    if (!data.length) return failure("You can only delete consultations you host.");
    deleted = true;
    return success("Consultation deleted.");
  });
  if (deleted) {
    revalidatePath("/consultations");
    redirect("/consultations");
  }
  return result;
}
