import React, { Suspense } from "react";
import { Metadata } from "next";
import { AppShell } from "@/components/AppShell/AppShell";
import { CallLogPage } from "@/components/CallLog/CallLogPage";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Call Log | LeadLens Console",
  description: "View and analyze detailed calling logs, outcomes, and voice sentiment insights.",
};

export default function Page() {
  return (
    <AppShell
      title="Call Log"
      subtitle="View and analyze detailed calling logs, outcomes, and voice sentiment insights."
    >
      <Suspense
        fallback={
          <div className="flex items-center justify-center min-h-[60vh]">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          </div>
        }
      >
        <CallLogPage />
      </Suspense>
    </AppShell>
  );
}
