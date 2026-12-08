"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { getStoredToken } from "@/lib/api";
import { evaluateRouteGuard, getNextStepPath } from "@/lib/guards";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const router = useRouter();
  const { session, loading } = useSession();
  const token = getStoredToken();

  useEffect(() => {
    if (loading) return;

    const isPostReset =
      typeof window !== "undefined" &&
      (sessionStorage.getItem("leadlens_post_reset") === "true" ||
        localStorage.getItem("leadlens_post_reset") === "true");

    if (isPostReset && token) {
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("leadlens_post_reset");
        localStorage.removeItem("leadlens_post_reset");
      }
      router.replace(session ? getNextStepPath(session.next_step) : "/dashboard");
      return;
    }

    const guardResult = evaluateRouteGuard("/", token, session);

    if (!guardResult.allowed && guardResult.redirectUrl) {
      router.replace(guardResult.redirectUrl);
    } else if (session) {
      router.replace(getNextStepPath(session.next_step));
    } else {
      router.replace("/login");
    }
  }, [loading, session, token, router]);

  return (
    <div className="min-h-screen bg-[#030712] flex flex-col items-center justify-center space-y-4">
      <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
      <div className="text-sm font-semibold text-slate-300">Loading LeadLens Console…</div>
    </div>
  );
}
