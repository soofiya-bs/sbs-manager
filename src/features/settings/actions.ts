"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionState } from "@/lib/action-state";
import { databaseError, runAction, success, validationError } from "@/lib/actions";
import { authorize } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { optionalText, requiredText, rupees } from "@/lib/validation";

const settingsSchema = z.object({
  company_name: requiredText(80, "Company name"),
  upi_vpa: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(
      z
        .string()
        .regex(/^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,64}$/, {
          error: "Enter a valid UPI ID, e.g. name@okhdfcbank.",
        })
        .nullable(),
    ),
  upi_payee_name: optionalText(60),
  bank_details: optionalText(1000),
  default_orientation_fee_paise: rupees({ label: "Orientation fee" }),
  default_reviewer_rate_paise: rupees({ label: "Reviewer rate" }),
  receipt_prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, { error: "2–10 letters or digits." }),
});

export async function updateSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(async () => {
    await authorize("admin");
    const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return validationError(parsed.error, formData);

    const supabase = await createClient();
    const { error } = await supabase.from("app_settings").update(parsed.data).eq("id", 1);
    if (error) return databaseError(error, formData);
    revalidatePath("/settings");
    return success("Settings saved.");
  }, formData);
}
