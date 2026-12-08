"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell/AppShell";
import { getBillingStatus } from "@/lib/api";
import { useSession } from "@/lib/session";
import { RefreshCw, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";

export default function BillingProcessingPage() {
  const router = useRouter();
  const { refetchSession } = useSession();

  const [status, setStatus] = useState<"polling" | "success" | "timeout">("polling");
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  useEffect(() => {
    let attempts = 0;
    let isCancelled = false;

    const checkStatus = async () => {
      try {
        const sub = await getBillingStatus();
        if (sub && sub.status === "active") {
          if (!isCancelled) {
            setStatus("success");
            await refetchSession();
            setTimeout(() => {
              router.push("/dashboard");
            }, 1200);
          }
          return true;
        }
      } catch (e) {}
      return false;
    };

    // Immediate check first
    checkStatus();

    // Poll every 2.5s up to 30s (12 attempts)
    const interval = setInterval(async () => {
      attempts++;
      setElapsedSeconds(attempts * 2.5);

      const isActive = await checkStatus();
      if (isActive) {
        clearInterval(interval);
      } else if (attempts >= 12) {
        clearInterval(interval);
        if (!isCancelled) {
          setStatus("timeout");
        }
      }
    }, 2500);

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [router, refetchSession]);

  return (
    <AppShell title="Payment Confirmation" subtitle="Verifying your organization subscription status.">
      <div className="max-w-md mx-auto my-12 p-8 bg-[#080E1E] border border-slate-800 rounded-2xl shadow-2xl text-center space-y-6">
        {status === "polling" && (
          <div className="space-y-4">
            <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto" />
            <h2 className="text-xl font-bold text-slate-100">Confirming your payment…</h2>
            <p className="text-xs text-slate-400">
              Please hold on while we verify your transaction with the payment gateway.
            </p>
            <div className="text-[11px] text-slate-500 font-mono">Elapsed: {elapsedSeconds}s / 30s</div>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto animate-bounce" />
            <h2 className="text-xl font-bold text-emerald-400">Payment Confirmed!</h2>
            <p className="text-xs text-slate-300">
              Your organization subscription is now active. Redirecting to dashboard…
            </p>
          </div>
        )}

        {status === "timeout" && (
          <div className="space-y-4">
            <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
            <h2 className="text-lg font-bold text-amber-300">
              Payment received, activation is taking longer than usual
            </h2>
            <p className="text-xs text-slate-400">
              Your payment has been received, but subscription activation is still processing. Click retry to check status again.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-2 mx-auto transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Verification</span>
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
