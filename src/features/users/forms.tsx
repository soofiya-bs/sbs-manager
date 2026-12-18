"use client";

import { useActionState } from "react";
import { ROLE_LABELS } from "@/lib/auth/role-labels";

import { Field, FormMessage, Input, Select, SubmitButton } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { cn, humanize } from "@/lib/utils";

import { inviteStaff } from "./actions";

export function InviteForm({ defaultRole }: { defaultRole?: string }) {
  const [state, action] = useActionState(inviteStaff, initialActionState);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-[1fr_1fr_160px_auto] sm:items-end">
      <Field label="Full name" name="full_name" state={state} required>
        {(p) => <Input {...p} required maxLength={120} />}
      </Field>
      <Field label="Email" name="email" state={state} required>
        {(p) => <Input {...p} type="email" required />}
      </Field>
      <Field label="Role" name="role" state={state} required>
        {(p) => (
          <Select {...p} defaultValue={p.defaultValue ?? defaultRole ?? "reviewer"}>
            <option value="reviewer">Reviewer</option>
            <option value="employee">Employee</option>
            <option value="admin">CEO (full access)</option>
          </Select>
        )}
      </Field>
      <SubmitButton pendingText="Sending…">Send invite</SubmitButton>
      <div className="sm:col-span-4">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function UserAccessForm({
  action,
  role,
  isActive,
  roles,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  role: string;
  isActive: boolean;
  roles: readonly string[];
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <Select name="role" defaultValue={role} className="h-8 w-32 text-xs" aria-label="Role">
        {roles.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r as keyof typeof ROLE_LABELS] ?? humanize(r)}
          </option>
        ))}
      </Select>
      <Select name="is_active" defaultValue={String(isActive)} className="h-8 w-28 text-xs" aria-label="Status">
        <option value="true">Active</option>
        <option value="false">Disabled</option>
      </Select>
      <button type="submit" disabled={pending} className="text-brand-700 text-xs font-medium hover:underline">
        {pending ? "Saving…" : "Save"}
      </button>
      {state.message && (
        <span className={cn("text-xs", state.status === "error" ? "text-danger" : "text-success")}>
          {state.message}
        </span>
      )}
    </form>
  );
}
