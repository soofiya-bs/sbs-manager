import "server-only";

import QRCode from "qrcode";

import { buildUpiUri, isValidVpa } from "@/lib/upi";

type Settings = { upi_vpa: string | null; upi_payee_name: string | null; company_name: string };

/** Short reference the payer adds to a UPI or bank transfer so SBS can match it. */
export function paymentReference(paymentId: string) {
  return `SBS${paymentId.replaceAll("-", "").slice(0, 10).toUpperCase()}`;
}

/** UPI deep link + QR for a pending payment, or null when no valid UPI ID is set. */
export async function upiQrFor(
  payment: { id: string; amount_paise: number },
  settings: Settings,
  note: string,
): Promise<{ uri: string; qrDataUrl: string; reference: string } | null> {
  if (!settings.upi_vpa || !isValidVpa(settings.upi_vpa)) return null;
  const reference = paymentReference(payment.id);
  const uri = buildUpiUri({
    vpa: settings.upi_vpa,
    payeeName: settings.upi_payee_name ?? settings.company_name,
    amountPaise: payment.amount_paise,
    note,
    reference,
  });
  const qrDataUrl = await QRCode.toDataURL(uri, {
    margin: 1,
    width: 240,
    color: { dark: "#1e3a8a", light: "#ffffff" },
  });
  return { uri, qrDataUrl, reference };
}
