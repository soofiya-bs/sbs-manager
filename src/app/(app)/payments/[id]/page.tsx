import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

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
import { describePayment, paymentMethodLabel } from "@/features/payments/describe";
import { RecordPaymentForm } from "@/features/payments/record-payment-form";
import { StudentPaymentView } from "@/features/payments/student-payment-view";
import { upiQrFor } from "@/features/payments/upi-qr";
import { getAppSettings } from "@/features/settings/queries";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, formatDateTime, todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Payment" };

export default async function PaymentPage({ params }: PageProps<"/payments/[id]">) {
  const user = await requireRole("admin", "student");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  if (user.role === "student") return <StudentPaymentView paymentId={id} />;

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
  const upi =
    payment.status === "pending"
      ? await upiQrFor(payment, settings, `${description} - ${payment.students.full_name}`)
      : null;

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
                { label: "Method", value: payment.method ? paymentMethodLabel(payment.method) : null },
                {
                  label: payment.method === "razorpay" ? "Razorpay payment ID" : "Reference (UTR)",
                  value: payment.transaction_ref,
                },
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
                {upi ? (
                  <div className="flex flex-col items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
                    <img
                      src={upi.qrDataUrl}
                      alt={`UPI QR code for ${formatINR(payment.amount_paise)}`}
                      width={240}
                      height={240}
                    />
                    <p className="text-muted text-sm">
                      Pay to <span className="text-ink font-medium">{settings.upi_vpa}</span> · ref {upi.reference}
                    </p>
                    <code className="w-full rounded bg-slate-50 p-2 text-xs break-all">{upi.uri}</code>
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
