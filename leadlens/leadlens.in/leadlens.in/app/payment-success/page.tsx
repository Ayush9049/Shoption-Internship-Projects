import { Suspense } from "react";
import type { Metadata } from "next";
import PaymentSuccessClient from "./PaymentSuccessClient";

export const metadata: Metadata = {
  title: "Payment Successful | LeadLens",
  description:
    "Your payment has been received successfully. Your organization verification is in progress.",
};

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#030A16]" />}>
      <PaymentSuccessClient />
    </Suspense>
  );
}
