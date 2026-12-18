import "server-only";

import type { PostgrestError } from "@supabase/supabase-js";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { deliverEmailsAfterResponse } from "@/features/notifications/delivery";
import type { ActionState } from "@/lib/action-state";
import { AuthorizationError } from "@/lib/auth/dal";

export type { ActionState };

export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string" || key.startsWith("$ACTION")) continue;
    // Repeated keys (checkbox groups) are joined so every ticked option survives.
    values[key] = key in values ? `${values[key]},${value}` : value;
  }
  return values;
}

export function validationError(error: z.ZodError, formData?: FormData): ActionState {
  return {
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]>,
    values: formData ? formValues(formData) : undefined,
  };
}

/**
 * Converts a database error into a safe, user-facing message. Business-rule
 * exceptions raised by our own SQL (SQLSTATE P0001) are written for users;
 * everything else is logged server-side and replaced with a generic message.
 */
export function databaseError(error: PostgrestError, formData?: FormData): ActionState {
  const values = formData ? formValues(formData) : undefined;
  switch (error.code) {
    case "P0001":
      return { status: "error", message: error.message, values };
    case "P0002":
      return { status: "error", message: error.message || "Record not found.", values };
    case "23505":
      return { status: "error", message: duplicateMessage(error), values };
    case "23503":
      return {
        status: "error",
        message: "This record is linked to other data and cannot be changed that way.",
        values,
      };
    case "23514":
      return { status: "error", message: "Some values are not valid. Please check the form.", values };
    case "42501":
      return { status: "error", message: "You do not have permission to do that.", values };
    default:
      console.error("[db]", error.code, error.message, error.details);
      return { status: "error", message: "Something went wrong. Please try again.", values };
  }
}

function duplicateMessage(error: PostgrestError) {
  const text = `${error.message} ${error.details ?? ""}`;
  if (text.includes("email")) return "A record with this email already exists.";
  if (text.includes("one_active")) return "There is already an active record of this kind.";
  if (text.includes("one_open")) return "There is already an open record of this kind.";
  if (text.includes("attempt")) return "A review for this week and attempt already exists.";
  return "This record already exists.";
}

export function success(message: string): ActionState {
  return { status: "success", message };
}

export function failure(message: string, formData?: FormData): ActionState {
  return { status: "error", message, values: formData ? formValues(formData) : undefined };
}

/**
 * Wraps a Server Action body: converts authorization failures and unexpected
 * exceptions into an ActionState, while letting Next.js control-flow errors
 * (redirect, notFound) propagate. Emails the action's changes queued (via
 * database triggers) are sent once the response has gone out.
 */
export async function runAction(body: () => Promise<ActionState>, formData?: FormData): Promise<ActionState> {
  deliverEmailsAfterResponse();
  try {
    return await body();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthorizationError) return failure(error.message, formData);
    console.error("[action]", error);
    return failure("Something went wrong. Please try again.", formData);
  }
}
