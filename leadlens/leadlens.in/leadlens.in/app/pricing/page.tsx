import type { Metadata } from "next";
import { Suspense } from "react";
import PricingClientPage from "./PricingClientPage";

export const metadata: Metadata = {
  title: "Pricing Plans & Packages | LeadLens",
  description:
    "Simple and transparent pricing for high-performing sales teams. Choose a plan that fits your team's calling operations. Upgrade anytime as you grow.",
};

export default function PricingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#030714]" />}>
      <PricingClientPage />
    </Suspense>
  );
}
