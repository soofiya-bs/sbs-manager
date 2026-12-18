import Link from "next/link";
import { notFound } from "next/navigation";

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
import { getAppSettings } from "@/features/settings/queries";
import { formatDate, formatDateTime } from "@/lib/dates";
import { razorpayConfigured } from "@/lib/env";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

import { describePayment, paymentMethodLabel } from "./describe";
import { PayOnlineButton } from "./pay-online-button";
import { upiQrFor } from "./upi-qr";

/** A student's own payment: pay online, or by UPI/bank, and get the receipt. */
export async function StudentPaymentView({ paymentId }: { paymentId: string }) {
  const supabase = await createClient();
  // RLS: students only ever read their own payments.
  const [{ data: payment }, settings] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, purpose, description, amount_paise, status, method, transaction_ref, receipt_number, paid_at, created_at, review_id, reviews(week_number, attempt), students(full_name)",
      )
      .eq("id", paymentId)
      .maybeSingle(),
    getAppSettings(),
  ]);
  if (!payment || !payment.students) notFound();

  const description = describePayment(payment);
  const amount = formatINR(payment.amount_paise);
  const pending = payment.status === "pending";
  const upi = pending ? await upiQrFor(payment, settings, `${description} - ${payment.students.full_name}`) : null;

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow={
          <Link href="/dashboard#payments" className="hover:underline">
            My payments
          </Link>
        }
        title={`${amount} · ${description}`}
        actions={<StatusBadge status={payment.status} />}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            <DescriptionList
              items={[
                { label: "For", value: description },
                { label: "Amount", value: amount },
                { label: "Raised on", value: formatDateTime(payment.created_at) },
                { label: "Paid on", value: payment.paid_at ? formatDate(payment.paid_at) : null },
                { label: "Paid by", value: payment.method ? paymentMethodLabel(payment.method) : null },
                { label: "Reference", value: payment.transaction_ref },
                { label: "Receipt no.", value: payment.receipt_number },
              ]}
            />
            <div className="mt-6 flex flex-wrap gap-2">
              {(payment.status === "paid" || payment.status === "refunded") && (
                <a href={`/api/receipts/${payment.id}`} className={buttonClasses("secondary", "sm")}>
                  Download receipt (PDF)
                </a>
              )}
              {payment.review_id && (
                <Link href={`/reviews/${payment.review_id}`} className={buttonClasses("ghost", "sm")}>
                  View the review
                </Link>
              )}
            </div>
          </CardBody>
        </Card>

        {pending && (
          <div className="space-y-6">
            <Card>
              <CardHeader
                title="Pay now"
                description="Your receipt is issued automatically once the payment succeeds."
              />
              <CardBody>
                {razorpayConfigured ? (
                  <PayOnlineButton paymentId={payment.id} amountLabel={amount} />
                ) : (
                  <Notice tone="slate">
                    {upi || settings.bank_details
                      ? "Online payment is coming soon. Please pay by UPI or bank transfer below."
                      : "Online payment is coming soon. SBS will share how to pay; this page updates once it's received."}
                  </Notice>
                )}
              </CardBody>
            </Card>

            {(upi || settings.bank_details) && (
              <Card>
                <CardHeader
                  title="Or pay by UPI / bank transfer"
                  description="SBS confirms these by hand, usually within a working day."
                />
                <CardBody>
                  {upi && (
                    <div className="flex flex-col items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
                      <img src={upi.qrDataUrl} alt={`UPI QR code for ${amount}`} width={200} height={200} />
                      <p className="text-muted text-center text-sm">
                        Pay to <span className="text-ink font-medium">{settings.upi_vpa}</span>
                        <br />
                        Add reference <span className="text-ink font-medium">{upi.reference}</span>
                      </p>
                      <a href={upi.uri} className={buttonClasses("secondary", "sm", "sm:hidden")}>
                        Open UPI app
                      </a>
                    </div>
                  )}
                  {settings.bank_details && (
                    <div className="mt-4 text-sm">
                      <p className="font-medium">Bank transfer</p>
                      <p className="text-muted whitespace-pre-line">{settings.bank_details}</p>
                    </div>
                  )}
                </CardBody>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
