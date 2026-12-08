"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function NoAccessPage() {
  return (
    <AppShell title="Access Denied" subtitle="You do not have permission to view this page.">
      <div className="max-w-md mx-auto my-16 p-8 bg-[#080E1E] border border-slate-800 rounded-2xl shadow-2xl text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-100">Insufficient Permissions</h2>
        <p className="text-xs text-slate-400">
          Your designation permissions do not grant access to this section. Please ask your administrator to update your role permissions.
        </p>

        <div className="pt-4 border-t border-slate-800">
          <Link
            href="/dashboard"
            className="inline-flex items-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
