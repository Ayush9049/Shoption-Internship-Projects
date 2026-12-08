"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { WhatsAppDashboardView } from "@/components/whatsapp/WhatsAppDashboardView";

export default function WhatsAppDashboardPage() {
  return (
    <AppShell
      title="WhatsApp Intelligence"
      subtitle="Operational message telemetry, real-time read rates, and template delivery metrics."
    >
      <WhatsAppDashboardView />
    </AppShell>
  );
}
