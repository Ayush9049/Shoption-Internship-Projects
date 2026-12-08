"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { CouponReferralsView } from "@/components/Coupon/CouponReferralsView";

export default function CouponReferralsPage() {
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
        <CouponReferralsView showHeaderBar={false} />
      </div>
    </AppShell>
  );
}
