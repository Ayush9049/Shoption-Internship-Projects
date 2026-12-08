"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell/AppShell";
import { ReferralDetailsView } from "@/components/Coupon/ReferralDetailsView";

function ReferralDetailsContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") || undefined;
  return <ReferralDetailsView referralId={id} />;
}

export default function ReferralViewDetailsPage() {
  return (
    <AppShell
      breadcrumbs={
        <div className="flex items-center space-x-2">
          <span className="w-1.5 h-3.5 bg-[#2F80ED] rounded-full" />
          <span className="text-[11px] font-bold uppercase tracking-widest text-blue-400 font-sans">
            LEADLENS CONSOLE
          </span>
        </div>
      }
    >
      <div className="p-4 sm:p-6 lg:p-7 max-w-7xl mx-auto">
        <Suspense fallback={<div className="text-slate-400 text-xs py-8">Loading referral details...</div>}>
          <ReferralDetailsContent />
        </Suspense>
      </div>
    </AppShell>
  );
}
