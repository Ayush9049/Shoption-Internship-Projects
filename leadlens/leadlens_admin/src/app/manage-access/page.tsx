"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { AutodialerSettings } from "@/components/Autodialer/AutodialerSettings";

export default function ManageAccessPage() {
  return (
    <AppShell>
      <div className="space-y-6">
        <AutodialerSettings />
      </div>
    </AppShell>
  );
}
