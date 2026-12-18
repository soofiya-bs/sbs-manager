"use client";

import { useActionState, useState } from "react";

import { Field, FormMessage, Input, Select, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action-state";
import type { Tables } from "@/lib/supabase/database.types";
import { isoToIstLocal } from "@/lib/dates";
import { humanize } from "@/lib/utils";

import { CONSULTATION_MODES, CONSULTATION_STATUSES, DURATIONS, MODE_LABELS } from "./schemas";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;
type Option = { id: string; name: string };

export function ConsultationForm({
  action,
  clients,
  projects,
  hosts,
  consultation,
  defaultClientId,
  submitLabel,
}: {
  action: Action;
  clients: Option[];
  projects: (Option & { clientId: string | null })[];
  /** Only for admins; employees always host their own. */
  hosts?: Option[];
  consultation?: Tables<"consultations">;
  defaultClientId?: string;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const v = state.values;
  const [clientId, setClientId] = useState(v?.client_id ?? consultation?.client_id ?? defaultClientId ?? "");
  const [mode, setMode] = useState(v?.mode ?? consultation?.mode ?? "online");
  const clientProjects = projects.filter((p) => p.clientId === clientId);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Topic" name="topic" state={state} required className="sm:col-span-2">
          {(p) => (
            <Input
              {...p}
              defaultValue={p.defaultValue ?? consultation?.topic ?? ""}
              placeholder="e.g. Discovery call for an AI chatbot"
              required
              maxLength={300}
            />
          )}
        </Field>

        <Field label="Client" name="client_id" state={state} hint="Leave empty for a prospect who is not a client yet.">
          {(p) => (
            <Select {...p} defaultValue={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Prospect (not a client yet)</option>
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
              defaultValue={
                p.defaultValue ?? (clientId === consultation?.client_id ? (consultation?.project_id ?? "") : "")
              }
              disabled={!clientProjects.length}
            >
              <option value="">{clientProjects.length ? "Not for a specific project" : "No projects"}</option>
              {clientProjects.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field
          label="Contact person"
          name="contact_name"
          state={state}
          required={!clientId}
          hint={clientId ? "Optional: who you will speak to." : undefined}
        >
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? consultation?.contact_name ?? ""} maxLength={120} />}
        </Field>
        <Field label="Mobile number" name="contact_phone" state={state}>
          {(p) => (
            <Input
              {...p}
              type="tel"
              defaultValue={p.defaultValue ?? consultation?.contact_phone ?? ""}
              placeholder="+91 98765 43210"
              maxLength={20}
            />
          )}
        </Field>
        <Field label="Email" name="contact_email" state={state}>
          {(p) => (
            <Input
              {...p}
              type="email"
              defaultValue={p.defaultValue ?? consultation?.contact_email ?? ""}
              maxLength={254}
            />
          )}
        </Field>
        {hosts && (
          <Field label="Host" name="host_id" state={state} hint="Who will take the consultation.">
            {(p) => (
              <Select {...p} defaultValue={p.defaultValue ?? consultation?.host_id ?? ""}>
                <option value="">Me</option>
                {hosts.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}

        <Field label="Date and time (IST)" name="scheduled_at" state={state} required>
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              defaultValue={p.defaultValue ?? isoToIstLocal(consultation?.scheduled_at)}
              required
            />
          )}
        </Field>
        <Field label="Duration" name="duration_minutes" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={p.defaultValue ?? String(consultation?.duration_minutes ?? 60)} required>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d < 60 ? `${d} minutes` : `${d / 60} hour${d === 60 ? "" : "s"}`}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="How" name="mode" state={state} required>
          {(p) => (
            <Select {...p} defaultValue={mode} onChange={(e) => setMode(e.target.value)} required>
              {CONSULTATION_MODES.map((m) => (
                <option key={m} value={m}>
                  {MODE_LABELS[m]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {mode === "online" && (
          <Field label="Meeting link" name="meeting_link" state={state} hint="Google Meet, Zoom or Teams link.">
            {(p) => (
              <Input
                {...p}
                type="url"
                defaultValue={p.defaultValue ?? consultation?.meeting_link ?? ""}
                placeholder="https://meet.google.com/…"
                maxLength={500}
              />
            )}
          </Field>
        )}
        {mode === "in_person" && (
          <Field label="Where" name="location" state={state}>
            {(p) => (
              <Input
                {...p}
                defaultValue={p.defaultValue ?? consultation?.location ?? ""}
                placeholder="Office address or area"
                maxLength={200}
              />
            )}
          </Field>
        )}

        {consultation && (
          <Field label="Status" name="status" state={state} required>
            {(p) => (
              <Select {...p} defaultValue={p.defaultValue ?? consultation.status} required>
                {CONSULTATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {humanize(s)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}

        <Field label="Notes" name="notes" state={state} className="sm:col-span-2" hint="Agenda, or what was agreed.">
          {(p) => (
            <Textarea {...p} rows={4} defaultValue={p.defaultValue ?? consultation?.notes ?? ""} maxLength={4000} />
          )}
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}
