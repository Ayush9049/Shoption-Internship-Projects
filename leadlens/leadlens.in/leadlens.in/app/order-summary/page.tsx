import type { Metadata } from "next";
import OrderSummaryClient from "./OrderSummaryClient";

export const metadata: Metadata = {
  title: "Order Summary | LeadLens",
  description:
    "Review your selected plans, monthly breakdown, usage rates and billing details.",
};

export default function OrderSummaryPage() {
  return <OrderSummaryClient />;
}

