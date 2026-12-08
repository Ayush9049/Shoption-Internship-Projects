"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getStoredToken } from "@/lib/api";
import { Loader2 } from "lucide-react";

export default function NotFound() {
  const router = useRouter();

  useEffect(() => {
    const token = typeof window !== "undefined" ? getStoredToken() : null;
    if (token) {
      router.replace("/dashboard");
    } else {
      router.replace("/login");
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-[#030712] flex flex-col items-center justify-center space-y-4">
      <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
      <div className="text-sm font-semibold text-slate-300">Redirecting to LeadLens…</div>
    </div>
  );
}
