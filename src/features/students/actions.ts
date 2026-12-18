"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/action-state";
import { databaseError, failure, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { inviteUser } from "@/features/users/provisioning";
import { uuid } from "@/lib/validation";

import { assessmentSchema, createStudentSchema, studentDetailsSchema, studentUpdateSchema } from "./schemas";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Invites the student to the portal and links the login. Caller must be an admin. */
async function invitePortalUser(
  supabase: Db,
  student: { id: string; full_name: string; email: string },
): Promise<{ ok: true } | { ok: false; message: string }> {
  const invited = await inviteUser({ email: student.email, fullName: student.full_name, role: "student" });
  if (!invited.ok) return invited;
  const { error } = await supabase.from("students").update({ profile_id: invited.userId }).eq("id", student.id);
  return error ? { ok: false, message: "The login was created but could not be linked. Try again." } : { ok: true };
}

export async function createStudent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    await authorize("admin");
    const parsed = createStudentSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);
    const { send_invite: sendInvite, ...row } = parsed.data;

    const supabase = await createClient();
    const { data, error } = await supabase.from("students").insert(row).select("id, full_name, email").single();
    if (error) return databaseError(error, formData);
    id = data.id;

    if (row.lead_id) {
      await supabase.from("leads").update({ status: "converted" }).eq("id", row.lead_id);
      revalidatePath("/leads");
    }
    if (sendInvite) {
      const invited = await invitePortalUser(supabase, data);
      // The student exists either way; the invite can be re-sent from their page.
      if (!invited.ok) return success(`Student created, but the invitation failed: ${invited.message}`);
    }
    return success("Student created.");
  }, formData);

  if (id) {
    revalidatePath("/students");
    redirect(`/students/${id}`);
  }
  return result;
}

export async function updateStudent(studentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  let saved = false;
  const result = await runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(studentId);
    const parsed = studentUpdateSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.from("students").update(parsed.data).eq("id", id);
    if (error) return databaseError(error, formData);
    saved = true;
    return success("Student saved.");
  }, formData);

  if (saved) {
    revalidatePath("/students");
    redirect(`/students/${studentId}`);
  }
  return result;
}

/** The signed-in student updates their own basic details. */
export async function updateMyProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let firstCompletion = false;
  const result = await runAction(async () => {
    const user = await authorize("student");
    const parsed = studentDetailsSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { data: me, error: readError } = await supabase
      .from("students")
      .select("id, profile_completed_at")
      .eq("profile_id", user.id)
      .maybeSingle();
    if (readError) return databaseError(readError, formData);
    if (!me) return failure("Your student record was not found. Please contact SBS.", formData);

    const { error } = await supabase.from("students").update(parsed.data).eq("id", me.id);
    if (error) return databaseError(error, formData);
    firstCompletion = !me.profile_completed_at;
    return success("Profile saved.");
  }, formData);

  if (firstCompletion) {
    revalidatePath("/", "layout");
    redirect("/dashboard?welcome=1");
  }
  revalidatePath("/profile");
  return result;
}

/** SBS's evaluation of the student: admins, or a reviewer assigned to them. */
export async function saveAssessment(studentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin", "reviewer");
    const id = uuid.parse(studentId);
    const parsed = assessmentSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    // RLS limits reviewers to students they review; zero rows means no access.
    const { data, error } = await supabase.from("students").update(parsed.data).eq("id", id).select("id");
    if (error) return databaseError(error, formData);
    if (data.length === 0) return failure("You can assess only students you review.", formData);

    revalidatePath(`/students/${id}`);
    revalidatePath("/reviews", "layout");
    return success("Assessment saved.");
  }, formData);
}

/** Creates (or re-sends) a portal login for the student and links it. */
export async function grantPortalAccess(studentId: string): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const id = uuid.parse(studentId);
    const supabase = await createClient();

    const { data: student, error } = await supabase
      .from("students")
      .select("id, full_name, email, profile_id")
      .eq("id", id)
      .single();
    if (error) return databaseError(error);
    if (student.profile_id) return failure("This student already has portal access.");

    const invited = await invitePortalUser(supabase, student);
    if (!invited.ok) return failure(invited.message);

    revalidatePath(`/students/${id}`);
    return success(`Invitation sent to ${student.email}. They will fill in their profile when they first sign in.`);
  });
}
