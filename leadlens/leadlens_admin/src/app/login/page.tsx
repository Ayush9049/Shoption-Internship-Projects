"use client";

import React, { useState, Suspense } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { setStoredToken } from "@/lib/api";
import { useSession } from "@/lib/session";
import { Loader2, CheckCircle2 } from "lucide-react";
import { getNextStepPath } from "@/lib/guards";
import { isPendingApprovalResponse } from "@/types/auth";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.get("returnUrl");
  const isResetSuccess = searchParams.get("reset") === "success";
  const { refetchSession } = useSession();

  const isPostReset =
    isResetSuccess ||
    returnUrl === "/getting-started" ||
    (typeof window !== "undefined" &&
      (sessionStorage.getItem("leadlens_post_reset") === "true" ||
        localStorage.getItem("leadlens_post_reset") === "true"));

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

    // Scenario 1: First-Time User / Admin (first_time_login: true)
    if (data.first_time_login && data.setup_token) {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("leadlens_setup_token", data.setup_token);
        localStorage.setItem("leadlens_setup_token", data.setup_token);
      }
      router.push("/change-password");
      return;
    }

    if (data.access_token) {
      setStoredToken(data.access_token);
      if (data.refresh_token && typeof window !== "undefined") {
        localStorage.setItem("leadlens_refresh_token", data.refresh_token);
      }

      // If login response directly flags mandatory password change
      if (data.must_change_password || data.is_initial_login) {
        router.push("/change-password");
        return;
      }

      const sessionData = await refetchSession();

      if (sessionData && (sessionData.must_change_password || sessionData.next_step === "change_password")) {
        router.push("/change-password");
        return;
      }

      // If user reset their password, redirect to next step or dashboard
      if (isPostReset) {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("leadlens_post_reset");
          localStorage.removeItem("leadlens_post_reset");
        }
        router.push(sessionData ? getNextStepPath(sessionData.next_step) : "/dashboard");
        return;
      }

      const decodedReturnUrl = returnUrl ? decodeURIComponent(returnUrl) : null;
      if (
        decodedReturnUrl &&
        !decodedReturnUrl.startsWith("/setup")
      ) {
        router.push(decodedReturnUrl);
        return;
      }

      // Default redirect after login based on next_step
      if (sessionData) {
        router.push(getNextStepPath(sessionData.next_step));
      } else {
        router.push("/dashboard");
      }
    }
  };

  return (
    <main className="min-h-screen relative flex items-center justify-center bg-[#030712] text-slate-100 p-4 sm:p-6 overflow-x-hidden font-['Plus_Jakarta_Sans']">
      {/* Background ambient lighting matching screenshot */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,102,255,0.08)_0%,rgba(3,7,18,0.95)_70%)] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="relative z-10 w-full flex flex-col items-center justify-center my-auto">
        {isResetSuccess && (
          <div className="w-full max-w-[430px] sm:max-w-[450px] mb-4 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-3 shadow-lg shadow-emerald-500/10 animate-in fade-in duration-300">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold text-emerald-200">Password Changed Successfully</p>
              <p className="text-slate-300 text-[11px] mt-0.5">Please sign in to proceed directly to Getting Started.</p>
            </div>
          </div>
        )}

        <LoginForm
          apiUrl={DEFAULT_LOGIN_URL}
          mockMode={isMockMode}
          initialOrgCode={searchParams.get("org") || ""}
          onSuccess={handleLoginSuccess}
        />
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#030712] flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
          <div className="text-sm font-semibold text-slate-300">Loading Login…</div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
