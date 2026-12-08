"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";

export default function SetupChecklistPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/getting-started");
  }, [router]);

  return <OnboardingWrapper initialSection="getting_started" />;
}
