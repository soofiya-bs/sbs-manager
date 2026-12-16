/**
 * Builds a UPI deep link (NPCI "upi://pay" spec). Any UPI app (GPay, PhonePe,
 * Paytm, BHIM) can scan the QR of this URI and pre-fill the payment.
 */
export type UpiRequest = {
  vpa: string;
  payeeName: string;
  amountPaise: number;
  note: string;
  reference?: string;
};

const VPA_PATTERN = /^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,64}$/;

export function isValidVpa(vpa: string) {
  return VPA_PATTERN.test(vpa);
}

export function buildUpiUri({ vpa, payeeName, amountPaise, note, reference }: UpiRequest): string {
  if (!isValidVpa(vpa)) throw new Error("Invalid UPI ID");
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error("Invalid amount");

  const params = new URLSearchParams({
    pa: vpa,
    pn: payeeName.slice(0, 60),
    am: (amountPaise / 100).toFixed(2),
    cu: "INR",
    tn: note.slice(0, 80),
  });
  if (reference) params.set("tr", reference.slice(0, 35));

  // UPI apps expect %20 rather than '+' for spaces.
  return `upi://pay?${params.toString().replaceAll("+", "%20")}`;
}
