import type { Metadata } from "next";
import CheckoutClient from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout | LeadLens",
  description:
    "Add your billing details, choose a payment method, and complete your subscription.",
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
