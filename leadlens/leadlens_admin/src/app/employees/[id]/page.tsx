"use client";

import React, { Suspense, use } from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { EmployeeDetails } from "@/components/Employees/EmployeeDetails";
import { Loader2 } from "lucide-react";

interface EmployeeDetailsPageProps {
  params: Promise<{ id: string }>;
}

export default function EmployeeDetailsPage({ params }: EmployeeDetailsPageProps) {
  const resolvedParams = use(params);

  return (
    <AppShell
      title="Employee Details"
      subtitle="View performance, call history and account information."
    >
      <Suspense
        fallback={
          <div className="py-24 flex items-center justify-center space-x-2 text-xs font-semibold text-blue-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading Employee Details…</span>
          </div>
        }
      >
        <EmployeeDetails employeeId={resolvedParams.id} />
      </Suspense>
    </AppShell>
  );
}
