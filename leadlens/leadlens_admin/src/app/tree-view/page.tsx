"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell/AppShell";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";
import { Loader2 } from "lucide-react";

export default function TreeViewPage() {
  const router = useRouter();
  const { session, loading, can, isSuperAdmin } = useSession();

  useEffect(() => {
    if (!loading && session && !isSuperAdmin && !can("manage_users")) {
      router.replace("/no-access");
    }
  }, [loading, session, isSuperAdmin, can, router]);

  if (loading) {
    return (
      <AppShell
        title="Organization Tree View"
        subtitle="Visualize the reporting hierarchy and manage team structure."
      >
        <div className="py-20 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          <div className="text-xs text-slate-400">Loading Organization Tree...</div>
        </div>
      </AppShell>
    );
  }

  if (!isSuperAdmin && !can("manage_users")) {
    return null;
  }

  return (
    <AppShell
      title="Organization Tree View"
      subtitle="Visualize the reporting hierarchy and manage team structure."
    >
      <OnboardingWrapper embedded={true} initialSection="tree_view" />
    </AppShell>
  );
}
