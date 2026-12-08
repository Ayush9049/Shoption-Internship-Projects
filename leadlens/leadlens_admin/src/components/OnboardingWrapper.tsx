"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { getStoredToken, clearStoredToken } from "@/lib/api";
import { AuthenticatedDashboard } from "@/components/AuthenticatedDashboard";
import { ResetPasswordModal } from "@/components/ResetPasswordModal";
import { LoginSuccessResponse } from "@/types/auth";
import { Loader2 } from "lucide-react";

interface OnboardingWrapperProps {
  initialSection?: "getting_started" | "permissions" | "designations" | "add_designation" | "add_user" | "tree_view" | "plans" | "teams" | "plan_assignment" | "overview" | "organization_profile" | "autodialer_settings" | "cart" | "checkout";
  initialTeamsTabMode?: "leaders" | "active_plans";
  initialPlanAssignmentMode?: "pending" | "activated";
  embedded?: boolean;
}

export function OnboardingWrapper({
  initialSection,
  initialTeamsTabMode,
  initialPlanAssignmentMode,
  embedded = false,
}: OnboardingWrapperProps = {}) {
  const router = useRouter();
  const { session, loading, refetchSession } = useSession();
  const token = getStoredToken();
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const DEFAULT_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";

  if (loading) {
    if (embedded) {
      return (
        <div className="py-20 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          <div className="text-xs text-slate-400">Loading...</div>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-[#070D19] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
        <div className="text-sm font-semibold text-slate-300">Loading Management Console…</div>
      </div>
    );
  }

  const authData: LoginSuccessResponse = {
    access_token: token || "",
    token_type: "bearer",
    user: {
      id: String(session?.user?.id || 1),
      full_name: session?.user?.full_name || "Test Super Admin",
      email: session?.user?.email || "admin@leadlens.ai",
      role: session?.user?.designation?.title || "Super Admin",
      company_name: session?.organization?.name || "LeadLens Analytics",
    },
    company_name: session?.organization?.name || "LeadLens Analytics",
    must_change_password: session?.must_change_password || false,
  };

  const handleLogout = () => {
    clearStoredToken();
    router.push("/login");
  };

  return (
    <div className={embedded ? "w-full text-slate-100 font-['Plus_Jakarta_Sans'] antialiased" : "min-h-screen bg-[#070D19] text-slate-100 font-['Plus_Jakarta_Sans'] antialiased"}>
      <AuthenticatedDashboard
        data={authData}
        baseUrl={DEFAULT_BASE_URL}
        onLogout={handleLogout}
        onOpenResetModal={() => setIsResetModalOpen(true)}
        initialSection={initialSection}
        initialTeamsTabMode={initialTeamsTabMode}
        initialPlanAssignmentMode={initialPlanAssignmentMode}
        embedded={embedded}
      />
      <ResetPasswordModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        accessToken={token || undefined}
        baseUrl={DEFAULT_BASE_URL}
        mockMode={process.env.NEXT_PUBLIC_USE_MOCKS === "true"}
        onPasswordChangedSuccess={() => {
          refetchSession();
          setIsResetModalOpen(false);
        }}
      />
    </div>
  );
}
