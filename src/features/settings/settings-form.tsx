"use client";

import { useActionState } from "react";

import { Field, FormMessage, Input, SubmitButton, Textarea } from "@/components/ui/form";
import { initialActionState } from "@/lib/action-state";
import { paiseToRupeesInput } from "@/lib/money";
import type { Tables } from "@/lib/supabase/database.types";

import { updateSettings } from "./actions";

export function SettingsForm({ settings }: { settings: Tables<"app_settings"> }) {
  const [state, action] = useActionState(updateSettings, initialActionState);
  return (
    <form action={action} className="space-y-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Company</legend>
        <Field label="Company name" name="company_name" state={state} required hint="Shown on receipts.">
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? settings.company_name} required />}
        </Field>
        <Field
          label="Receipt prefix"
          name="receipt_prefix"
          state={state}
          required
          hint="Receipts look like SBS-2026-000001."
        >
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? settings.receipt_prefix} required />}
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Collecting payments</legend>
        <Field label="UPI ID" name="upi_vpa" state={state} hint="Used to generate payment QR codes.">
          {(p) => (
            <Input {...p} placeholder="name@okhdfcbank" defaultValue={p.defaultValue ?? settings.upi_vpa ?? ""} />
          )}
        </Field>
        <Field label="UPI payee name" name="upi_payee_name" state={state}>
          {(p) => <Input {...p} defaultValue={p.defaultValue ?? settings.upi_payee_name ?? ""} maxLength={60} />}
        </Field>
        <Field
          label="Bank transfer details"
          name="bank_details"
          state={state}
          className="sm:col-span-2"
          hint="Account name, number, IFSC — shown on payment pages."
        >
          {(p) => (
            <Textarea {...p} rows={3} defaultValue={p.defaultValue ?? settings.bank_details ?? ""} maxLength={1000} />
          )}
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="text-brand-800 mb-2 text-sm font-semibold">Defaults</legend>
        <Field label="Orientation fee (₹)" name="default_orientation_fee_paise" state={state} required>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? paiseToRupeesInput(settings.default_orientation_fee_paise)}
              required
            />
          )}
        </Field>
        <Field
          label="External reviewer rate (₹/hour)"
          name="default_reviewer_rate_paise"
          state={state}
          required
          hint="Applied to newly invited reviewers."
        >
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              defaultValue={p.defaultValue ?? paiseToRupeesInput(settings.default_reviewer_rate_paise)}
              required
            />
          )}
        </Field>
      </fieldset>

      <FormMessage state={state} />
      <SubmitButton>Save settings</SubmitButton>
    </form>
  );
}
