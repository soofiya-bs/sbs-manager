"use client";

import { useActionState, useState } from "react";

import { Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { Constants, type Tables } from "@/lib/supabase/database.types";
import { humanize } from "@/lib/utils";

import { PRIORITY_LABELS, PROJECT_STATUS_LABELS, SERVICE_LABELS, TASK_STATUS_LABELS } from "./labels";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;
type Option = { id: string; name: string };

const E = Constants.public.Enums;

export function ClientForm({
  action,
  client,
  submitLabel,
}: {
  action: Action;
  client?: Tables<"clients">;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Contact name" name="name" state={state} required>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? client?.name ?? ""} required maxLength={120} />}
        </Field>
        <Field label="Company" name="company" state={state}>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? client?.company ?? ""} maxLength={120} />}
        </Field>
        <Field label="Email" name="email" state={state}>
          {(p) => <Input {...p} type="email" defaultValue={p.defaultValue ?? client?.email ?? ""} />}
        </Field>
        <Field label="Phone" name="phone" state={state}>
          {(p) => <Input {...p} type="tel" defaultValue={p.defaultValue ?? client?.phone ?? ""} />}
        </Field>
        <Field label="City" name="city" state={state}>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? client?.city ?? ""} maxLength={80} />}
        </Field>
        <Field label="Notes" name="notes" state={state} className="sm:col-span-2">
          {(p) => <Textarea {...p} defaultValue={p.defaultValue ?? client?.notes ?? ""} maxLength={2000} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}

export function ProjectForm({
  action,
  project,
  clients,
  defaultClientId,
  submitLabel,
}: {
  action: Action;
  project?: Tables<"projects">;
  clients: Option[];
  defaultClientId?: string;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" name="name" state={state} required className="sm:col-span-2">
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? project?.name ?? ""}
              placeholder="e.g. Customer support agent"
              required
              maxLength={120}
            />
          )}
        </Field>
        <Field label="Client" name="client_id" state={state} hint="Leave empty for an internal SBS project">
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? project?.client_id ?? defaultClientId ?? ""}>
              <option value="">Internal (no client)</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Service" name="service" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? project?.service ?? ""} required>
              <option value="" disabled>
                Select…
              </option>
              {E.project_service.map((s) => (
                <option key={s} value={s}>
                  {SERVICE_LABELS[s]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Status" name="status" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? project?.status ?? "active"}>
              {E.project_status.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Start" name="start_on" state={state}>
            {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? project?.start_on ?? ""} />}
          </Field>
          <Field label="Due" name="due_on" state={state}>
            {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? project?.due_on ?? ""} />}
          </Field>
        </div>
        <Field label="Description" name="description" state={state} className="sm:col-span-2">
          {(p) => (
            <Textarea {...p} rows={4} defaultValue={p.defaultValue ?? project?.description ?? ""} maxLength={4000} />
          )}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}

export function MemberForm({ action, employees }: { action: Action; employees: Option[] }) {
  const [state, formAction] = useActionState(action, initialActionState);
  if (employees.length === 0) {
    return <p className="text-muted text-sm">Everyone with the employee role is already on this project.</p>;
  }
  return (
    <form action={formAction} className="space-y-3">
      <Field label="Team member" name="employee_id" state={state} required>
        {(p) => (
          <Select {...p} defaultValue={p.defaultValue ?? ""} required>
            <option value="" disabled>
              Select…
            </option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Role on project" name="role" state={state}>
        {(p) => <Input {...p} defaultValue={p.defaultValue ?? ""} placeholder="e.g. Frontend" maxLength={60} />}
      </Field>
      <FormMessage state={state} />
      <SubmitButton size="sm">Add to project</SubmitButton>
    </form>
  );
}

export function MilestoneForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <Field label="Milestone" name="title" state={state} required>
          {(p) => (
            <Input {...p} defaultValue={p.defaultValue ?? ""} placeholder="e.g. MVP demo" required maxLength={120} />
          )}
        </Field>
        <Field label="Due" name="due_on" state={state}>
          {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? ""} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton size="sm">Add milestone</SubmitButton>
    </form>
  );
}

export function TaskForm({
  action,
  task,
  members,
  milestones,
  defaultStatus = "todo",
  submitLabel,
  compact = false,
}: {
  action: Action;
  task?: Tables<"tasks">;
  members: Option[];
  milestones: Option[];
  defaultStatus?: string;
  submitLabel: string;
  compact?: boolean;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Task" name="title" state={state} required className="sm:col-span-2 lg:col-span-4">
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? task?.title ?? ""}
              placeholder="What needs doing?"
              required
              maxLength={160}
            />
          )}
        </Field>
        <Field label="Assignee" name="assignee_id" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? task?.assignee_id ?? ""}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Priority" name="priority" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? task?.priority ?? "medium"}>
              {E.task_priority.map((s) => (
                <option key={s} value={s}>
                  {PRIORITY_LABELS[s]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Due" name="due_on" state={state}>
          {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? task?.due_on ?? ""} />}
        </Field>
        <Field label={compact ? "Column" : "Status"} name="status" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? task?.status ?? defaultStatus}>
              {E.task_status.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {milestones.length > 0 && (
          <Field label="Milestone" name="milestone_id" state={state} className="sm:col-span-2">
            {(p) => (
              <Select {...p} defaultValue={p.defaultValue ?? task?.milestone_id ?? ""}>
                <option value="">None</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {!compact && (
          <Field label="Details" name="description" state={state} className="sm:col-span-2 lg:col-span-4">
            {(p) => (
              <Textarea {...p} rows={5} defaultValue={p.defaultValue ?? task?.description ?? ""} maxLength={4000} />
            )}
          </Field>
        )}
      </div>
      <FormMessage state={state} />
      <SubmitButton size={compact ? "sm" : "md"}>{submitLabel}</SubmitButton>
    </form>
  );
}

export function BillingForm({ action, milestones }: { action: Action; milestones: Option[] }) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-3">
      <Field label="For" name="title" state={state} required>
        {(p) => (
          <Input {...p} defaultValue={p.defaultValue ?? ""} placeholder="e.g. 40% advance" required maxLength={120} />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (₹)" name="amount_paise" state={state} required>
          {(p) => <Input {...p} inputMode="decimal" defaultValue={p.defaultValue ?? ""} required />}
        </Field>
        <Field label="Due" name="due_on" state={state}>
          {(p) => <Input {...p} type="date" defaultValue={p.defaultValue ?? ""} />}
        </Field>
      </div>
      {milestones.length > 0 && (
        <Field label="Milestone" name="milestone_id" state={state}>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? ""}>
              <option value="">None</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <FormMessage state={state} />
      <SubmitButton size="sm">Add billing line</SubmitButton>
    </form>
  );
}

/** Inline "mark as received" form, revealed by a toggle to keep the list compact. */
export function ReceiveForm({ action, today }: { action: Action; today: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, initialActionState);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-brand-700 text-sm font-medium hover:underline"
      >
        Mark received
      </button>
    );
  }
  return (
    <form action={formAction} className="ring-line mt-2 space-y-3 rounded-2xl bg-white/80 p-3 ring-1">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Received on" name="received_on" state={state} required>
          {(p) => <Input {...p} type="date" max={today} defaultValue={p.defaultValue ?? today} required />}
        </Field>
        <Field label="Method" name="payment_method" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? "bank_transfer"}>
              {E.payment_method.map((m) => (
                <option key={m} value={m}>
                  {m === "upi" ? "UPI" : humanize(m)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="UTR / reference" name="reference" state={state}>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? ""} maxLength={100} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton size="sm">Save payment</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="text-muted text-sm hover:underline">
          Cancel
        </button>
      </div>
    </form>
  );
}

export function VisitForm({
  action,
  clients,
  projects,
  today,
  defaultClientId,
  defaultProjectId,
}: {
  action: Action;
  clients: Option[];
  projects: (Option & { clientId: string | null })[];
  today: string;
  defaultClientId?: string;
  defaultProjectId?: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const [clientId, setClientId] = useState(state.values?.client_id ?? defaultClientId ?? "");
  const clientProjects = projects.filter((p) => p.clientId === clientId);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client" name="client_id" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={clientId} onChange={(e) => setClientId(e.target.value)} required>
              <option value="" disabled>
                Select…
              </option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Project" name="project_id" state={state}>
          {(p) => (
            <Select
              {...p}
              key={clientId}
              defaultValue={p.defaultValue ?? (clientId === defaultClientId ? (defaultProjectId ?? "") : "")}
              disabled={!clientProjects.length}
            >
              <option value="">
                {clientProjects.length ? "Not for a specific project" : "No projects for this client"}
              </option>
              {clientProjects.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Date" name="visited_on" state={state} required>
          {(p) => <Input {...p} type="date" max={today} defaultValue={p.defaultValue ?? today} required />}
        </Field>
        <Field label="Where" name="location" state={state} required>
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? ""}
              placeholder="Office address or area"
              required
              maxLength={200}
            />
          )}
        </Field>
        <Field label="Purpose" name="purpose" state={state} required className="sm:col-span-2">
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? ""}
              placeholder="e.g. Requirements workshop"
              required
              maxLength={300}
            />
          )}
        </Field>
        <Field label="Outcome and notes" name="outcome" state={state} className="sm:col-span-2">
          {(p) => <Textarea {...p} rows={4} defaultValue={p.defaultValue ?? ""} maxLength={4000} />}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Record visit</SubmitButton>
    </form>
  );
}
