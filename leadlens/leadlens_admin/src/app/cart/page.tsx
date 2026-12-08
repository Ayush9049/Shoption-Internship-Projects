"use client";

import React, { Suspense } from "react";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";

export default function CartPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070D19]" />}>
      <OnboardingWrapper initialSection="cart" />
    </Suspense>
  );
}
