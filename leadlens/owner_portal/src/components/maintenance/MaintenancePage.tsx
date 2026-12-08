'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Wrench, RefreshCw, Radio, Sparkles, Clock, ShieldCheck } from 'lucide-react';

interface MaintenancePageProps {
  customMessage?: string | null;
  onRefresh?: () => Promise<void> | void;
}

export const MaintenancePage: React.FC<MaintenancePageProps> = ({
  customMessage,
  onRefresh,
}) => {
  const [isChecking, setIsChecking] = useState(false);

  const handleManualCheck = async () => {
    if (!onRefresh || isChecking) return;
    setIsChecking(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setIsChecking(false), 600);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#030712] text-slate-100 flex flex-col justify-between items-center px-4 sm:px-6 py-8 overflow-hidden select-none">
      {/* Background Ambient Glow Effects */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[650px] h-[400px] bg-gradient-to-b from-cyan-500/10 via-amber-500/5 to-transparent blur-3xl opacity-80" />
      <div className="pointer-events-none absolute bottom-0 right-1/4 w-[450px] h-[300px] bg-blue-600/5 blur-3xl opacity-50" />

      {/* Top Header with Brand Identity */}
      <header className="relative z-10 w-full max-w-4xl flex items-center justify-between py-2 border-b border-slate-800/40">
        <div className="flex items-center space-x-3">
          <Image
            src="/leadlens_logo.svg"
            alt="LeadLens Logo"
            width={130}
            height={34}
            priority
            className="h-8 w-auto object-contain"
          />
          <div className="hidden sm:block h-4 w-px bg-slate-800" />
          <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-widest bg-[#0A263D] text-[#38BDF8] border border-[#0284C7]/40 uppercase shadow-sm">
            ENTERPRISE OWNER PORTAL
          </span>
        </div>

        {/* Live Real-Time Listener Status Pill */}
        <div className="flex items-center space-x-2 bg-[#0B121E]/90 border border-slate-800/80 px-3 py-1.5 rounded-full text-xs text-slate-300 shadow-sm backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
          </span>
          <span className="text-[11px] font-medium text-slate-300">Live Monitor Active</span>
        </div>
      </header>

      {/* Main Content Card */}
      <main className="relative z-10 w-full max-w-xl mx-auto my-auto text-center py-10 px-6 sm:px-10 rounded-2xl bg-[#0B121E]/80 border border-slate-800/80 shadow-2xl backdrop-blur-xl">
        {/* Animated Maintenance Illustration / Icon */}
        <div className="relative mx-auto w-24 h-24 mb-8 flex items-center justify-center">
          {/* Subtle spinning outer ring */}
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-amber-500/30 animate-[spin_12s_linear_infinite]" />
          {/* Glowing background circle */}
          <div className="absolute inset-2 rounded-full bg-gradient-to-tr from-amber-500/20 via-cyan-500/10 to-transparent blur-sm" />
          {/* Center Icon badge */}
          <div className="relative w-16 h-16 rounded-2xl bg-[#0D1829] border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10">
            <Wrench className="w-8 h-8 text-amber-400 animate-pulse" />
          </div>
          {/* Small floating sparkles */}
          <div className="absolute -top-1 -right-1 bg-[#09111F] p-1.5 rounded-full border border-cyan-500/30">
            <Sparkles className="w-4 h-4 text-cyan-400" />
          </div>
        </div>

        {/* Status Badge */}
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-4">
          <Clock className="w-3.5 h-3.5" />
          <span>Scheduled Maintenance</span>
        </div>

        {/* Clear Heading */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight mb-4">
          We&apos;ll Be Back Soon!
        </h1>

        {/* Primary Explanation Message */}
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-4">
          {customMessage ||
            'The LeadLens Enterprise Owner Portal is temporarily unavailable while we perform scheduled system maintenance and infrastructure upgrades.'}
        </p>

        {/* Secondary Friendly Note */}
        <p className="text-slate-400 text-xs sm:text-sm leading-relaxed mb-8">
          We&apos;re working to improve your experience. Please check back shortly.
        </p>

        {/* Real-time sync note box */}
        <div className="p-4 rounded-xl bg-[#070D18] border border-slate-800/80 mb-6 text-left flex items-start space-x-3">
          <Radio className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 animate-pulse" />
          <div className="text-xs text-slate-400 leading-relaxed">
            <strong className="text-slate-200 font-semibold block mb-0.5">
              Instant Auto-Restoration
            </strong>
            This page listens for live updates. As soon as maintenance completes, you will automatically be returned to the portal without needing to refresh.
          </div>
        </div>

        {/* Action Button: Manual Re-check */}
        {onRefresh && (
          <button
            type="button"
            onClick={handleManualCheck}
            disabled={isChecking}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-slate-800 to-slate-800/80 hover:from-slate-700 hover:to-slate-700/80 border border-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer shadow-md disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Checking System Status...' : 'Check Status Now'}</span>
          </button>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between text-slate-500 text-xs py-4 border-t border-slate-800/40 gap-2">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>LeadLens Enterprise Systems Operational Security Active</span>
        </div>
        <div>
          &copy; {new Date().getFullYear()} LeadLens Inc. All rights reserved.
        </div>
      </footer>
    </div>
  );
};
