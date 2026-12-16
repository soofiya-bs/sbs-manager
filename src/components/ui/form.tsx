"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps, ReactNode } from "react";

import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

import { Button } from "./button";

const controlClasses =
  "block w-full rounded-xl border border-line bg-white/90 px-3.5 py-2 text-sm text-ink placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100 disabled:bg-slate-50 aria-invalid:border-danger aria-invalid:ring-red-100";

type FieldProps = {
  label: string;
  name: string;
  state?: ActionState;
  hint?: string;
  required?: boolean;
  className?: string;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
    defaultValue?: string;
  }) => ReactNode;
};

/** Label + control + hint/error wiring with accessible attributes. */
export function Field({ label, name, state, hint, required, className, children }: FieldProps) {
  const id = `field-${name}`;
  const errors = state?.fieldErrors?.[name];
  const describedBy = errors?.length ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const echoed = state?.values?.[name];

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="text-ink block text-sm font-medium">
        {label}
        {required && <span className="text-danger ml-0.5">*</span>}
      </label>
      {children({
        id,
        name,
        "aria-invalid": errors?.length ? true : undefined,
        "aria-describedby": describedBy,
        defaultValue: echoed,
      })}
      {errors?.length ? (
        <p id={`${id}-error`} className="text-danger text-xs">
          {errors[0]}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(controlClasses, "h-10", className)} {...props} />;
}

export function Textarea({ className, rows = 3, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={rows} className={cn(controlClasses, className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select
      // React resets forms after a Server Action, but an uncontrolled <select> keeps
      // its first defaultValue. Remount when the restored value changes so a failed
      // submission shows what the user picked instead of the original default.
      key={props.defaultValue === undefined ? undefined : String(props.defaultValue)}
      className={cn(controlClasses, "h-10 pr-8", className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function Checkbox({ label, className, ...props }: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className={cn("text-ink flex items-start gap-2 text-sm", className)}>
      <input type="checkbox" className="border-line text-brand-700 accent-brand-700 mt-0.5 size-4 rounded" {...props} />
      <span>{label}</span>
    </label>
  );
}

export function SubmitButton({
  children,
  pendingText = "Saving…",
  ...props
}: ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} aria-disabled={pending} {...props}>
      {pending ? pendingText : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        "rounded-2xl border px-4 py-2.5 text-sm",
        isError ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800",
      )}
    >
      {state.message}
    </p>
  );
}
