import type { Metadata } from "next";
import PaymentSuccessClient from "../payment-success/PaymentSuccessClient";

export const metadata: Metadata = {
  title: "Payment Successful | LeadLens",
  description:
    "Your payment has been received successfully. Your organization verification is in progress.",
};

export default function PaymentPage() {
  return <PaymentSuccessClient />;
}
