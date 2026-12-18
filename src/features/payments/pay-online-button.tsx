"use client";

import { CreditCard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { confirmOnlinePayment, startOnlinePayment } from "./online";

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

type RazorpaySuccess = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayInstance = { open(): void; on(event: string, handler: (response: unknown) => void): void };
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let loader: Promise<RazorpayConstructor> | null = null;

/** Loads Razorpay Checkout once, on first use. */
function loadCheckout(): Promise<RazorpayConstructor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loader ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Checkout unavailable")));
    script.onerror = () => {
      loader = null;
      script.remove();
      reject(new Error("Checkout unavailable"));
    };
    document.head.appendChild(script);
  });
  return loader;
}

type Status = { tone: "info" | "error" | "success"; text: string } | null;

export function PayOnlineButton({ paymentId, amountLabel }: { paymentId: string; amountLabel: string }) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [status, setStatus] = useState<Status>(null);

  function confirm(response: RazorpaySuccess) {
    setStatus({ tone: "info", text: "Confirming your payment…" });
    startTransition(async () => {
      const result = await confirmOnlinePayment({
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
        signature: response.razorpay_signature,
      });
      if (result.ok) {
        setStatus({ tone: "success", text: "Payment received. Your receipt is ready." });
        router.refresh();
      } else {
        setStatus({ tone: "error", text: result.message });
      }
    });
  }

  function pay() {
    setStatus(null);
    startTransition(async () => {
      const started = await startOnlinePayment(paymentId);
      if (!started.ok) {
        setStatus({ tone: "error", text: started.message });
        return;
      }
      let Razorpay: RazorpayConstructor;
      try {
        Razorpay = await loadCheckout();
      } catch {
        setStatus({ tone: "error", text: "Could not load the payment window. Check your connection and try again." });
        return;
      }
      const order = started.data;
      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amountPaise,
        currency: "INR",
        name: "SBS",
        description: order.description,
        prefill: { name: order.name, email: order.email, contact: order.phone ?? undefined },
        notes: { payment_id: paymentId },
        theme: { color: "#0b1b3f" },
        handler: confirm,
        modal: {
          confirm_close: true,
          ondismiss: () => setStatus({ tone: "info", text: "Payment window closed. You can try again any time." }),
        },
      });
      checkout.on("payment.failed", () =>
        setStatus({ tone: "error", text: "The payment did not go through. No money was taken; please try again." }),
      );
      checkout.open();
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button type="button" onClick={pay} disabled={busy} className={buttonClasses("primary", "md")}>
        <CreditCard className="size-4" aria-hidden />
        {busy ? "Please wait…" : `Pay ${amountLabel} online`}
      </button>
      <p className="text-muted text-xs">UPI, cards or netbanking · secured by Razorpay</p>
      {status && (
        <p
          role={status.tone === "error" ? "alert" : "status"}
          className={cn(
            "text-sm",
            status.tone === "error" ? "text-danger" : status.tone === "success" ? "text-success" : "text-muted",
          )}
        >
          {status.text}
        </p>
      )}
    </div>
  );
}
