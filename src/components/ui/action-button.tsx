"use client";

import { useActionState } from "react";

import { initialActionState, type ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

import { buttonClasses } from "./button";

/**
 * A single-button form that invokes a (pre-bound) Server Action, with an
 * optional confirmation prompt for destructive operations.
 */
export function ActionButton({
  action,
  children,
  confirm,
  variant = "secondary",
  size = "sm",
  className,
}: {
  action: () => Promise<ActionState>;
  children: React.ReactNode;
  confirm?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(() => action(), initialActionState);

  return (
    <form
      action={formAction}
      className={cn("inline-flex flex-col items-start gap-1", className)}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      <button type="submit" disabled={pending} className={buttonClasses(variant, size)}>
        {pending ? "Working…" : children}
      </button>
      {state.status !== "idle" && state.message && (
        <span
          role={state.status === "error" ? "alert" : "status"}
          className={cn("text-xs", state.status === "error" ? "text-danger" : "text-success")}
        >
          {state.message}
        </span>
      )}
    </form>
  );
}
