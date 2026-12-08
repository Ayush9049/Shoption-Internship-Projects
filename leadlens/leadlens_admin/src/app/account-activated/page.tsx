"use client";

import React from "react";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";

export default function AccountActivatedPage() {
  return (
    <OnboardingWrapper
      initialSection="plan_assignment"
      initialPlanAssignmentMode="activated"
    />
  );
}
