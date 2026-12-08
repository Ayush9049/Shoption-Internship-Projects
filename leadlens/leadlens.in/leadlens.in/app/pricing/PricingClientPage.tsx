"use client";

import React, { useState, useEffect } from "react";
import ChoosePlanClient from "../choose-plan/ChoosePlanClient";
import PublicPricingView from "./PublicPricingView";
import { isUserRegistered } from "../lib/user";
import { LEADLENS_AUTH_EVENT } from "../lib/auth";

export default function PricingClientPage() {
  const [mounted, setMounted] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsRegistered(isUserRegistered());

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }

    const handleAuthChange = () => {
      setIsRegistered(isUserRegistered());
    };

    window.addEventListener("leadlens_user_updated", handleAuthChange);
    window.addEventListener(LEADLENS_AUTH_EVENT, handleAuthChange);
    window.addEventListener("storage", handleAuthChange);

    return () => {
      window.removeEventListener("leadlens_user_updated", handleAuthChange);
      window.removeEventListener(LEADLENS_AUTH_EVENT, handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
    };
  }, []);

  // During SSR or before mount, render the public pricing view to ensure consistent HTML
  if (!mounted) {
    return <PublicPricingView />;
  }

  // If user is logged in, show the interactive configuration & subscription tool
  if (isRegistered) {
    return <ChoosePlanClient useNavbar={true} showFaqAndFooter={true} />;
  }

  // When signed out, show the clean Public Pricing Page (Figma node 147:346) with NO add-to-cart or seat steppers
  return <PublicPricingView />;
}
