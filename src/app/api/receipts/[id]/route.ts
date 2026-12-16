import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse, type NextRequest } from "next/server";

import { describePayment } from "@/features/payments/describe";
import { ReceiptDocument } from "@/features/payments/receipt-document";
import { getCurrentUser } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { humanize } from "@/lib/utils";
import { uuid } from "@/lib/validation";

/**
 * PDF receipt. Authorization is delegated to RLS: admins can read any
 * payment, students only their own; everyone else gets a 404.
 */
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/receipts/[id]">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!uuid.safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const supabase = await createClient();
  const [{ data: payment }, { data: settings }] = await Promise.all([
    supabase
      .from("payments")
      .select("*, students(full_name, email), reviews(week_number, attempt)")
      .eq("id", id)
      .in("status", ["paid", "refunded"])
      .maybeSingle(),
    supabase.from("app_settings").select("company_name").eq("id", 1).single(),
  ]);

  if (!payment || !payment.students || !payment.receipt_number) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const buffer = await renderToBuffer(
    ReceiptDocument({
      companyName: settings?.company_name ?? "SBS",
      receiptNumber: payment.receipt_number,
      paidOn: formatDate(payment.paid_at),
      studentName: payment.students.full_name,
      studentEmail: payment.students.email,
      description: describePayment(payment),
      amount: formatINR(payment.amount_paise).replace("₹", "Rs. "),
      method: payment.method ? humanize(payment.method) : "—",
      reference: payment.transaction_ref,
      refunded: payment.status === "refunded",
    }),
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="receipt-${payment.receipt_number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
