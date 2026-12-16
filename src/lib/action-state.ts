/** Uniform result shape returned by every Server Action used with useActionState. */
export type ActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Submitted values echoed back so the form keeps them after an error. */
  values?: Record<string, string>;
};

export const initialActionState: ActionState = { status: "idle" };
