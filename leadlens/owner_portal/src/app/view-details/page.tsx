"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell/AppShell";
import { CouponDetailsView } from "@/components/Coupon/CouponDetailsView";
import { ReferralDetailsView } from "@/components/Coupon/ReferralDetailsView";

function ViewDetailsContent() {
  const searchParams = useSearchParams();
  const type = searchParams.get("type");
  const id = searchParams.get("id") || searchParams.get("referral_id") || undefined;

  if (type === "referral" || searchParams.has("referral_id")) {
    return <ReferralDetailsView referralId={id} />;
  }

  return <CouponDetailsView couponId={id} />;
}

export default function ViewDetailsPage() {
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
        <Suspense fallback={<div className="text-slate-400 text-xs py-8">Loading details...</div>}>
          <ViewDetailsContent />
        </Suspense>
      </div>
    </AppShell>
  );
}
