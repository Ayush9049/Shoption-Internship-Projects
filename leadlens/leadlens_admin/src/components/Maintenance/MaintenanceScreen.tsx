"use client";

import React from "react";
import Image from "next/image";
import { Wrench, Sparkles, RefreshCw, Clock } from "lucide-react";

interface MaintenanceScreenProps {
  message?: string;
  onRefresh?: () => void;
  isChecking?: boolean;
}

export function MaintenanceScreen({
  message,
  onRefresh,
  isChecking = false,
}: MaintenanceScreenProps) {
  const customMessage = message?.trim();

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-between bg-[#030712] text-slate-100 overflow-y-auto selection:bg-blue-600 selection:text-white font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Background ambient lighting */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(29,104,254,0.15)_0%,transparent_60%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_80%,rgba(16,185,129,0.08)_0%,transparent_50%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,rgba(3,7,18,0.8)_100%)] pointer-events-none" />

      {/* Top Header with LeadLens Brand */}
      <header className="relative w-full bg-[#080E1E]/80 backdrop-blur-md border-b border-slate-800/80 px-6 sm:px-10 py-4 z-10 shadow-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Image
              src="/LeadLensAsset 1.png"
              alt="LeadLens Enterprise Logo"
              width={160}
              height={35}
              style={{ height: "auto" }}
              className="h-8 sm:h-9 w-auto object-contain"
              priority
            />
          </div>

          <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span>Maintenance Active</span>
          </div>
        </div>
      </header>

      {/* Center Hero Card */}
      <main className="relative flex-1 flex items-center justify-center p-4 sm:p-8 z-10">
        <div className="w-full max-w-xl bg-[#080E1E]/95 border border-slate-800/90 rounded-3xl p-8 sm:p-12 shadow-2xl shadow-black/80 backdrop-blur-xl space-y-7 text-center relative overflow-hidden">
          {/* Subtle accent border glow */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Maintenance Icon Badge */}
          <div className="relative mx-auto w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-500/10 via-slate-800/60 to-blue-600/10 border border-blue-500/30 flex items-center justify-center shadow-xl shadow-blue-500/5 group">
            <div className="absolute inset-0 rounded-3xl bg-blue-500/5 animate-pulse" />
            <Wrench className="w-11 h-11 text-blue-400 transform -rotate-12 group-hover:rotate-0 transition-transform duration-300" />
            <Sparkles className="w-4 h-4 text-amber-400 absolute top-3 right-3 animate-bounce" />
          </div>

          {/* Heading and Subtitle */}
          <div className="space-y-3">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold tracking-wide">
              <Clock className="w-3.5 h-3.5" />
              <span>Scheduled Platform Upgrade</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              We&apos;ll Be Back Soon!
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md mx-auto font-normal">
              The LeadLens Enterprise Admin Portal is temporarily unavailable due to scheduled maintenance and system performance improvements.
            </p>
          </div>

          {/* Custom Message Card if configured in Firestore */}
          {customMessage ? (
            <div className="p-4 bg-[#0B1324] border border-blue-500/20 rounded-2xl text-xs sm:text-sm text-slate-200 leading-relaxed text-left shadow-inner">
              <div className="text-[10px] uppercase font-bold tracking-wider text-blue-400 mb-1">
                Notice from System Administrator
              </div>
              <p className="text-slate-300">{customMessage}</p>
            </div>
          ) : (
            <div className="p-4 bg-[#0B1324]/80 border border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-400 leading-relaxed">
              We&apos;re working to improve your experience. Please check back shortly.
            </div>
          )}

          {/* Real-time Status Beacon */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4 text-xs">
            <div className="flex items-center space-x-2 text-slate-400 bg-slate-900/60 border border-slate-800 px-4 py-2 rounded-xl">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span className="font-medium text-slate-300">Live Status:</span>
              <span className="text-emerald-400 font-semibold">Auto-reconnects when online</span>
            </div>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isChecking}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? "animate-spin text-blue-400" : ""}`} />
                <span>{isChecking ? "Checking..." : "Check Status"}</span>
              </button>
            )}
          </div>
        </div>
      </main>

      {/* Footer Bar */}
      <footer className="relative w-full border-t border-slate-800/60 py-4 px-6 text-center text-xs text-slate-500 z-10">
        &copy; {new Date().getFullYear()} LeadLens Enterprise. All rights reserved.
      </footer>
    </div>
  );
}
