import { Check, Download, ExternalLink, FileText } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { buttonClasses, LinkButton } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import {
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { deleteExpense, reimburseClaim, reviewClaim } from "@/features/expenses/actions";
import { ReimburseForm, ReviewClaimForm } from "@/features/expenses/forms";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, formatDateTime, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { cn, humanize } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Expense" };

function Steps({ status }: { status: string }) {
  const steps = [
    { key: "pending", label: "Submitted" },
    { key: "approved", label: status === "rejected" ? "Rejected" : "Approved" },
    { key: "reimbursed", label: "Reimbursed" },
  ];
  const reached = { pending: 1, approved: 2, rejected: 2, reimbursed: 3 }[status] ?? 1;
  return (
    <ol className="flex items-center gap-2" aria-label="Claim progress">
      {steps.map((step, i) => {
        const done = i < reached;
        const failed = status === "rejected" && i === 1;
        return (
          <li key={step.key} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                failed
                  ? "bg-rose-100 text-rose-700"
                  : done
                    ? "bg-navy-900 text-white"
                    : "text-muted ring-line bg-white ring-1",
              )}
            >
              {done && !failed ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-sm", done ? "text-ink font-medium" : "text-muted")}>{step.label}</span>
            {i < steps.length - 1 && <span className="bg-line h-px flex-1" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

export default async function ExpensePage({ params }: PageProps<"/expenses/[id]">) {
  const user = await requireRole("admin", "employee");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: e } = await supabase
    .from("expenses")
    .select(
      "*, expense_categories(name), claimant:profiles!expenses_claimant_id_fkey(full_name, email), reviewer:profiles!expenses_reviewed_by_fkey(full_name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!e) notFound();

  const isAdmin = user.role === "admin";
  const isClaim = e.claimant_id !== null;
  const isOwnPending = e.claimant_id === user.id && e.status === "pending";
  const canEdit = isOwnPending || (isAdmin && !isClaim);
  const receiptUrl = `/api/expenses/${e.id}/receipt`;
  const isImage = e.receipt_path ? !e.receipt_path.endsWith(".pdf") : false;

  return (
    <>
      <PageHeader
        eyebrow={isClaim ? "Expense claim" : "Company expense"}
        title={e.title}
        description={`${formatINR(e.amount_paise)} · ${e.expense_categories?.name ?? ""} · ${formatDate(e.spent_on)}`}
        actions={
          <>
            <StatusBadge status={e.status} />
            {canEdit && (
              <LinkButton href={`/expenses/${e.id}/edit`} variant="secondary">
                Edit
              </LinkButton>
            )}
            {canEdit && (
              <ActionButton
                action={deleteExpense.bind(null, e.id)}
                confirm={`Delete "${e.title}"? This cannot be undone.`}
                variant="danger"
                size="md"
              >
                Delete
              </ActionButton>
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {isClaim && (
            <Card className="p-6">
              <Steps status={e.status} />
              {e.status === "rejected" && e.review_note && (
                <div className="mt-4">
                  <Notice tone="red">
                    <span className="font-semibold">Reason: </span>
                    {e.review_note}
                  </Notice>
                </div>
              )}
              {e.status === "approved" && !isAdmin && (
                <p className="text-muted mt-4 text-sm">Approved. You will be paid back soon.</p>
              )}
            </Card>
          )}

          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <DescriptionList
                items={[
                  { label: "Amount", value: formatINR(e.amount_paise) },
                  { label: "Date spent", value: formatDate(e.spent_on) },
                  { label: "Category", value: e.expense_categories?.name },
                  { label: "Vendor", value: e.vendor },
                  {
                    label: "Paid with",
                    value: e.payment_method ? (e.payment_method === "upi" ? "UPI" : humanize(e.payment_method)) : null,
                  },
                  { label: isClaim ? "Claimed by" : "Paid by", value: isClaim ? e.claimant?.full_name : "Company" },
                  { label: isClaim ? "Submitted" : "Recorded", value: formatDateTime(e.created_at) },
                  ...(e.reviewed_at
                    ? [
                        {
                          label: e.status === "rejected" ? "Rejected" : "Approved",
                          value: `${formatDateTime(e.reviewed_at)}${e.reviewer?.full_name ? ` by ${e.reviewer.full_name}` : ""}`,
                        },
                      ]
                    : []),
                  ...(e.review_note && e.status !== "rejected"
                    ? [{ label: "Reviewer note", value: e.review_note }]
                    : []),
                  ...(e.reimbursed_on
                    ? [
                        {
                          label: "Reimbursed",
                          value: `${formatDate(e.reimbursed_on)}${e.reimbursement_ref ? ` · ref ${e.reimbursement_ref}` : ""}`,
                        },
                      ]
                    : []),
                  ...(e.notes ? [{ label: "Notes", value: e.notes }] : []),
                ]}
              />
            </CardBody>
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          {isAdmin && e.status === "pending" && (
            <Card>
              <CardHeader title="Review claim" description="Check the receipt before approving." />
              <CardBody>
                <ReviewClaimForm action={reviewClaim.bind(null, e.id)} />
              </CardBody>
            </Card>
          )}
          {isAdmin && e.status === "approved" && (
            <Card>
              <CardHeader
                title="Reimburse"
                description={`Pay ${formatINR(e.amount_paise)} to ${e.claimant?.full_name ?? "the claimant"}, then record it.`}
              />
              <CardBody>
                <ReimburseForm action={reimburseClaim.bind(null, e.id)} today={todayIst()} />
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Receipt" />
            <CardBody>
              {!e.receipt_path ? (
                <p className="text-muted text-sm">No receipt attached.</p>
              ) : (
                <div className="space-y-3">
                  {isImage ? (
                    <a href={receiptUrl} target="_blank" rel="noopener" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file */}
                      <img
                        src={receiptUrl}
                        alt={`Receipt for ${e.title}`}
                        className="ring-line max-h-[28rem] w-full rounded-2xl bg-white object-contain ring-1"
                      />
                    </a>
                  ) : (
                    <div className="ring-line flex items-center gap-3 rounded-2xl bg-white p-4 ring-1">
                      <FileText className="text-brand-700 size-8" aria-hidden />
                      <div>
                        <p className="text-ink text-sm font-medium">PDF receipt</p>
                        <p className="text-muted text-xs">Opens in a new tab</p>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <a href={receiptUrl} target="_blank" rel="noopener" className={buttonClasses("secondary", "sm")}>
                      <ExternalLink className="size-3.5" aria-hidden />
                      Open
                    </a>
                    <a href={`${receiptUrl}?download=1`} className={buttonClasses("secondary", "sm")}>
                      <Download className="size-3.5" aria-hidden />
                      Download
                    </a>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>
    </>
  );
}
