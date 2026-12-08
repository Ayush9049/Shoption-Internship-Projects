"use client";

import React, { Suspense } from "react";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070D19]" />}>
      <OnboardingWrapper initialSection="checkout" />
    </Suspense>
  );
}
