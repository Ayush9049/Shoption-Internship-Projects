"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell/AppShell";
import { AddEmployeeView } from "@/components/Employees/AddEmployeeView";
import { Loader2 } from "lucide-react";

export default function AddUserPage() {
  const router = useRouter();
  const { session, loading, can, isSuperAdmin } = useSession();

  useEffect(() => {
    if (!loading && session && !isSuperAdmin && !can("manage_users")) {
      router.replace("/no-access");
    }
  }, [loading, session, isSuperAdmin, can, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070D19] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        <div className="text-xs text-slate-400">Loading Add Employee...</div>
      </div>
    );
  }

  if (!isSuperAdmin && !can("manage_users")) {
    return null;
  }

  return (
    <AppShell
      title="Add Employee"
      subtitle="Onboard a new employee or import multiple employees via bulk upload."
      breadcrumbs={
        <div className="flex items-center space-x-2 text-xs text-slate-400">
          <Link href="/employees/directory" className="hover:text-white transition-colors">
            Employees
          </Link>
          <span className="text-slate-600">/</span>
          <Link href="/employees/directory" className="hover:text-white transition-colors">
            Directory
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-white font-medium">Add Employee</span>
        </div>
      }
    >
      <Suspense
        fallback={
          <div className="py-24 flex items-center justify-center space-x-2 text-xs font-semibold text-blue-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading Add Employee Form…</span>
          </div>
        }
      >
        <AddEmployeeView />
      </Suspense>
    </AppShell>
  );
}
