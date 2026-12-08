"use client";

import React from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import { Cpu, Settings2, SlidersHorizontal, Activity, Layers, ArrowUpRight } from "lucide-react";
import Link from "next/link";

export default function DialerConfigPage() {
  return (
    <AppShell
      title="Dialer Configuration"
      subtitle="Dialer engine rules, trunk routing, channel allocation, and telecommunication policies."
    >
      <div className="space-y-6">
        {/* Banner Card */}
        <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-mono font-medium">
                <Cpu className="w-3.5 h-3.5" />
                <span>DIALER ENGINE v2.4</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Dialer Configuration Engine
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Core dialer engine configurations, SIP trunk routing policies, carrier channels, and hardware pacing protocols will be configured here.
              </p>
            </div>

            <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Link
                href="/manage-access"
                className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-[#0F1D38] hover:bg-[#15274D] border border-blue-500/30 text-blue-300 hover:text-white text-xs font-semibold transition-all shadow-sm"
              >
                <span>Go to Autodialer Settings</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Modular Grid Placeholders */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-[#081023] border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition-all">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1.5">Trunk & SIP Routing</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Direct SIP gateways, telecom carrier redundancy, and backup voice channels.
            </p>
            <span className="inline-flex items-center text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-slate-800/60 text-slate-400 border border-slate-700/60">
              Module Under Setup
            </span>
          </div>

          <div className="bg-[#081023] border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition-all">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-4">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1.5">Predictive Pacing Engine</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Algorithmic dialer multiplier, agent wait-time optimization, and drop rate caps.
            </p>
            <span className="inline-flex items-center text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-slate-800/60 text-slate-400 border border-slate-700/60">
              Module Under Setup
            </span>
          </div>

          <div className="bg-[#081023] border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition-all">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
              <Layers className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1.5">Channel Allocation Pool</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Concurrent call channels, queue bandwidth balancing, and priority pipelines.
            </p>
            <span className="inline-flex items-center text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-slate-800/60 text-slate-400 border border-slate-700/60">
              Module Under Setup
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
