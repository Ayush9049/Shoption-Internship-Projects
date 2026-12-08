"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { setStoredToken } from "@/lib/api";
import { useSession } from "@/lib/session";
import { Loader2 } from "lucide-react";
import { getNextStepPath } from "@/lib/guards";
import { isPendingApprovalResponse } from "@/types/auth";

function VerifyOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const { refetchSession } = useSession();

  const DEFAULT_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";
  const DEFAULT_LOGIN_URL = `${DEFAULT_BASE_URL.replace(/\/$/, "")}/auth/login`;
  const isMockMode = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

  const handleLoginSuccess = async (data: any) => {
    // Scenario 0: Pending onboarding / waiting for company approval -> DO NOT redirect to change-password!
    if (isPendingApprovalResponse(data)) {
      return;
    }

    // Scenario 1: First-time user / setup_token provided for setting password
    if (data.first_time_login && data.setup_token) {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("leadlens_setup_token", data.setup_token);
        localStorage.setItem("leadlens_setup_token", data.setup_token);
      }
      router.push("/change-password");
      return;
    }

    // Scenario 2: Existing user with access_token
    if (data.access_token) {
      setStoredToken(data.access_token);
      if (data.refresh_token && typeof window !== "undefined") {
        localStorage.setItem("leadlens_refresh_token", data.refresh_token);
      }

      // First-time users and accounts with password_set=false must set password
      if (data.must_change_password || data.is_initial_login) {
        router.push("/change-password");
        return;
      }

      const sessionData = await refetchSession();

      if (
        sessionData &&
        (sessionData.must_change_password || sessionData.next_step === "change_password")
      ) {
        router.push("/change-password");
        return;
      }

      if (sessionData) {
        router.push(getNextStepPath(sessionData.next_step));
      } else {
        router.push("/dashboard");
      }
    }
  };

  return (
    <main className="min-h-screen relative flex items-center justify-center bg-[#030712] text-slate-100 p-4 sm:p-6 overflow-x-hidden font-['Plus_Jakarta_Sans']">
      {/* Background ambient lighting */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,102,255,0.08)_0%,rgba(3,7,18,0.95)_70%)] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="relative z-10 w-full flex flex-col items-center justify-center my-auto">
        <LoginForm
          apiUrl={DEFAULT_LOGIN_URL}
          mockMode={isMockMode}
          initialStep="otp"
          initialEmail={emailParam}
          initialOrgCode={searchParams.get("org") || ""}
          onSuccess={handleLoginSuccess}
        />
      </div>
    </main>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#030712] flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
          <div className="text-sm font-semibold text-slate-300">Loading Verification...</div>
        </div>
      }
    >
      <VerifyOtpContent />
    </Suspense>
  );
}
