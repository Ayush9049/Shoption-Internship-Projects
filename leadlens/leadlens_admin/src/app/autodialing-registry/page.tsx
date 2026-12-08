"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { AutodialingRegistryTable } from "@/components/Autodialer/AutodialingRegistryTable";

export default function AutodialingRegistryPage() {
  return (
    <AppShell
      title="Auto Dialing Registry"
      subtitle="Outbound auto-dialer agent performance, reachability rates, conversions, and live session activity."
    >
      <AutodialingRegistryTable />
    </AppShell>
  );
}
