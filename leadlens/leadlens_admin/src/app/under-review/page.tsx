"use client";

import React from "react";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";

export default function UnderReviewPage() {
  return (
    <OnboardingWrapper
      initialSection="plan_assignment"
      initialPlanAssignmentMode="pending"
    />
  );
}
