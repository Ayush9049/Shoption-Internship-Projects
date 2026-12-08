"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { AlertOctagon, Mail } from "lucide-react";
import { useSession } from "@/lib/session";

export default function InactivePage() {
  const { session } = useSession();

  return (
    <AppShell title="Organization Inactive" subtitle="Subscription activation required.">
      <div className="max-w-md mx-auto my-16 p-8 bg-[#080E1E] border border-slate-800 rounded-2xl shadow-2xl text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
          <AlertOctagon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-100">Portal Access Suspended</h2>
        <p className="text-xs text-slate-400">
          Your organization's LeadLens subscription is currently inactive or expired. Please contact your organization administrator to renew the plan.
        </p>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-center space-x-2 text-xs text-blue-400">
          <Mail className="w-4 h-4" />
          <span>Contact support: support@leadlens.ai</span>
        </div>
      </div>
    </AppShell>
  );
}
