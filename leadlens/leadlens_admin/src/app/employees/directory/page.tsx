"use client";

import React, { Suspense } from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { EmployeeDirectory } from "@/components/Employees/EmployeeDirectory";
import { Loader2 } from "lucide-react";

export default function EmployeeDirectoryPage() {
  return (
    <AppShell
      title="Employee Directory"
      subtitle="Manage employees, roles, reporting and call tracking status."
    >
      <Suspense
        fallback={
          <div className="py-24 flex items-center justify-center space-x-2 text-xs font-semibold text-blue-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading Employee Directory…</span>
          </div>
        }
      >
        <EmployeeDirectory />
      </Suspense>
    </AppShell>
  );
}
