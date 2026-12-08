import { Suspense } from "react";
import type { Metadata } from "next";
import PaymentFailedClient from "./PaymentFailedClient";

export const metadata: Metadata = {
  title: "Payment Unsuccessful | LeadLens",
  description:
    "Your payment could not be processed. Review your order details or track your verification status.",
};

export default function PaymentFailedPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#040814]" />}>
      <PaymentFailedClient />
    </Suspense>
  );
}

