"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";

function PlanAssignmentContent() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const mode = statusParam === "activated" ? "activated" : "pending";

  return (
    <OnboardingWrapper
      initialSection="plan_assignment"
      initialPlanAssignmentMode={mode}
    />
  );
}

export default function PlanAssignmentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#070D19]" />}>
      <PlanAssignmentContent />
    </Suspense>
  );
}
