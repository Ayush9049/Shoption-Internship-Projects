"use client";

import React, { Suspense } from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { AutodialerReportPage } from "@/components/AutodialerReport/AutodialerReportPage";
import { Loader2 } from "lucide-react";

export default function CallingPerformancePage() {
  return (
    <AppShell
      title="Auto Dialer Reports"
      subtitle="Analyze individual warrior performance and productivity."
    >
      <Suspense
        fallback={
          <div className="py-24 flex items-center justify-center space-x-2 text-xs font-semibold text-blue-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading Warrior Performance Reports…</span>
          </div>
        }
      >
        <AutodialerReportPage initialTab="warrior_performance" />
      </Suspense>
    </AppShell>
  );
}

