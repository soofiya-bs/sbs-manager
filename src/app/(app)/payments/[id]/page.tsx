import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";

import { ActionButton } from "@/components/ui/action-button";
import { buttonClasses } from "@/components/ui/button";
import {
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { setPaymentStatus, recordPayment } from "@/features/payments/actions";
import { describePayment } from "@/features/payments/describe";
import { RecordPaymentForm } from "@/features/payments/record-payment-form";
import { getAppSettings } from "@/features/settings/queries";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, formatDateTime, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { buildUpiUri, isValidVpa } from "@/lib/upi";
import { humanize } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Payment" };

export default async function PaymentPage({ params }: PageProps<"/payments/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: payment }, settings] = await Promise.all([
    supabase
      .from("payments")
      .select("*, students(id, full_name, email, phone), reviews(week_number, attempt)")
      .eq("id", id)
      .maybeSingle(),
    getAppSettings(),
  ]);
  if (!payment || !payment.students) notFound();

  const description = describePayment(payment);
  const shortRef = `SBS${payment.id.replaceAll("-", "").slice(0, 10).toUpperCase()}`;

  let upiUri: string | null = null;
  let qrDataUrl: string | null = null;
  if (payment.status === "pending" && settings.upi_vpa && isValidVpa(settings.upi_vpa)) {
    upiUri = buildUpiUri({
      vpa: settings.upi_vpa,
      payeeName: settings.upi_payee_name ?? settings.company_name,
      amountPaise: payment.amount_paise,
      note: `${description} - ${payment.students.full_name}`,
      reference: shortRef,
    });
    qrDataUrl = await QRCode.toDataURL(upiUri, { margin: 1, width: 240, color: { dark: "#1e3a8a", light: "#ffffff" } });
  }

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow={
          <Link href="/payments" className="hover:underline">
            Payments
          </Link>
        }
        title={`${formatINR(payment.amount_paise)} · ${description}`}
        description={
          <Link href={`/students/${payment.students.id}`} className="hover:underline">
            {payment.students.full_name}
          </Link>
        }
        actions={<StatusBadge status={payment.status} />}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            <DescriptionList
              items={[
                { label: "Receipt no.", value: payment.receipt_number },
                { label: "Amount", value: formatINR(payment.amount_paise) },
                { label: "Raised on", value: formatDateTime(payment.created_at) },
                { label: "Paid on", value: payment.paid_at ? formatDate(payment.paid_at) : null },
                { label: "Method", value: payment.method ? humanize(payment.method) : null },
                { label: "Reference (UTR)", value: payment.transaction_ref },
                { label: "Notes", value: payment.notes },
                {
                  label: "Student contact",
                  value: [payment.students.email, payment.students.phone].filter(Boolean).join("\n"),
                },
              ]}
            />
            {(payment.status === "paid" || payment.status === "refunded") && (
              <a href={`/api/receipts/${payment.id}`} className={buttonClasses("secondary", "sm", "mt-6")}>
                Download receipt (PDF)
              </a>
            )}
            {payment.status === "paid" && (
              <div className="mt-4">
                <ActionButton
                  action={setPaymentStatus.bind(null, payment.id, "refunded")}
                  confirm="Mark this payment as refunded? Do this only after the money has been returned."
                  variant="ghost"
                >
                  Mark refunded
                </ActionButton>
              </div>
            )}
          </CardBody>
        </Card>

        {payment.status === "pending" && (
          <div className="space-y-6">
            <Card>
              <CardHeader title="Collect via UPI" description="Share this QR or link with the student." />
              <CardBody>
                {qrDataUrl && upiUri ? (
                  <div className="flex flex-col items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
                    <img
                      src={qrDataUrl}
                      alt={`UPI QR code for ${formatINR(payment.amount_paise)}`}
                      width={240}
                      height={240}
                    />
                    <p className="text-muted text-sm">
                      Pay to <span className="text-ink font-medium">{settings.upi_vpa}</span> · ref {shortRef}
                    </p>
                    <code className="w-full rounded bg-slate-50 p-2 text-xs break-all">{upiUri}</code>
                  </div>
                ) : (
                  <Notice tone="amber">
                    Add your UPI ID in{" "}
                    <Link href="/settings" className="underline">
                      Settings
                    </Link>{" "}
                    to show a payment QR.
                  </Notice>
                )}
                {settings.bank_details && (
                  <div className="mt-4 text-sm">
                    <p className="font-medium">Bank transfer</p>
                    <p className="text-muted whitespace-pre-line">{settings.bank_details}</p>
                  </div>
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Record payment" description="After you see the money in your account." />
              <CardBody className="space-y-4">
                <RecordPaymentForm action={recordPayment.bind(null, payment.id)} today={todayIst()} />
                <div className="border-line border-t pt-4">
                  <ActionButton
                    action={setPaymentStatus.bind(null, payment.id, "cancelled")}
                    confirm="Cancel this payment request?"
                    variant="ghost"
                  >
                    Cancel payment request
                  </ActionButton>
                </div>
              </CardBody>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
