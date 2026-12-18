"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { databaseError, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { checkbox, optionalHttpsUrl, optionalText, uuid } from "@/lib/validation";

const progressSchema = z.object({
  done: checkbox,
  submission_url: optionalHttpsUrl,
  submission_note: optionalText(2000),
});

/** A student marks a roadmap week done and shares a link to their work. */
export async function saveWeekProgress(moduleId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("student");
    if (!uuid.safeParse(moduleId).success) return { status: "error", message: "Roadmap week not found." };
    const parsed = progressSchema.safeParse({
      done: formData.get("done") ?? "",
      submission_url: formData.get("submission_url") ?? "",
      submission_note: formData.get("submission_note") ?? "",
    });
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    // The function checks ownership and only touches the student's own fields.
    const { error } = await supabase.rpc("submit_module_progress", {
      p_module_id: moduleId,
      p_done: parsed.data.done,
      p_url: parsed.data.submission_url ?? "",
      p_note: parsed.data.submission_note ?? "",
    });
    if (error) return databaseError(error, formData);

    revalidatePath("/dashboard");
    return success(parsed.data.done ? "Saved. Nice work this week!" : "Saved.");
  }, formData);
}
