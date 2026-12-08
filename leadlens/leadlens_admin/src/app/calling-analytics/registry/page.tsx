"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { EmployeeRegistryTable } from "@/components/EmployeeRegistry/EmployeeRegistryTable";

export default function CallingAnalyticsRegistryPage() {
  return (
    <AppShell
      title="Employee Registry"
      subtitle="Detailed calling metrics, organizational role, and activity breakdown of team members."
    >
      <EmployeeRegistryTable />
    </AppShell>
  );
}
