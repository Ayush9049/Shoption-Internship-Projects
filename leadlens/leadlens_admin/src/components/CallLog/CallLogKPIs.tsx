"use client";

import React from "react";
import { Phone, PhoneIncoming, PhoneOff, Clock, Radio } from "lucide-react";
import { CallLogSummary } from "@/types/call-log";
import { formatIndianNumber, formatTalkTimeLarge } from "@/lib/date-utils";

interface CallLogKPIsProps {
  summary: CallLogSummary | null | undefined;
  loading: boolean;
}

export function CallLogKPIs({ summary, loading }: CallLogKPIsProps) {
  if (loading && !summary) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="mirror-glass-card rounded-2xl p-4 flex items-center space-x-3.5 animate-pulse"
          >
            <div className="w-11 h-11 rounded-xl bg-slate-800/80 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-3 w-16 bg-slate-800/80 rounded" />
              <div className="h-5 w-20 bg-slate-700/80 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const totals = summary?.totals;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
      {/* 1. Total Calls */}
      <div className="mirror-glass-card rounded-2xl p-4 flex items-center space-x-3.5 border border-slate-700/50 hover:border-blue-500/30 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-950/70 dark:border-blue-500/30 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-xs">
          <Phone className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-slate-400 block truncate">
            Total Calls
          </span>
          <span className="text-xl font-bold text-white tracking-tight">
            {formatIndianNumber(totals?.total_calls)}
          </span>
        </div>
      </div>

      {/* 2. Connected Calls */}
      <div className="mirror-glass-card rounded-2xl p-4 flex items-center space-x-3.5 border border-slate-700/50 hover:border-emerald-500/30 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-950/70 dark:border-emerald-500/30 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
          <PhoneIncoming className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-slate-400 block truncate">
            Connected Calls
          </span>
          <span className="text-xl font-bold text-white tracking-tight">
            {formatIndianNumber(totals?.connected_calls)}
          </span>
        </div>
      </div>

      {/* 3. Missed Calls */}
      <div className="mirror-glass-card rounded-2xl p-4 flex items-center space-x-3.5 border border-slate-700/50 hover:border-red-500/30 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 border border-red-200 dark:bg-red-950/70 dark:border-red-500/30 dark:text-red-400 flex items-center justify-center shrink-0 shadow-xs">
          <PhoneOff className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-slate-400 block truncate">
            Missed Calls
          </span>
          <span className="text-xl font-bold text-white tracking-tight">
            {formatIndianNumber(totals?.missed_calls)}
          </span>
          {(totals?.responded_calls !== undefined || totals?.unresponded_calls !== undefined) && (
            <div className="flex items-center space-x-1.5 text-[10px] text-slate-400 mt-0.5">
              <span className="text-emerald-400 font-semibold">{totals?.responded_calls ?? 0} resp</span>
              <span>•</span>
              <span className="text-rose-400 font-semibold">{totals?.unresponded_calls ?? 0} unresp</span>
            </div>
          )}
        </div>
      </div>

      {/* 4. Total Talk Time */}
      <div className="mirror-glass-card rounded-2xl p-4 flex items-center space-x-3.5 border border-slate-700/50 hover:border-cyan-500/30 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-cyan-50 text-cyan-600 border border-cyan-200 dark:bg-cyan-950/70 dark:border-cyan-500/30 dark:text-cyan-400 flex items-center justify-center shrink-0 shadow-xs">
          <Clock className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-slate-400 block truncate">
            Total Talk Time
          </span>
          <span className="text-xl font-bold text-white tracking-tight">
            {formatTalkTimeLarge(totals?.talk_time_seconds)}
          </span>
        </div>
      </div>

      {/* 5. Active Agents */}
      <div className="mirror-glass-card rounded-2xl p-4 flex items-center space-x-3.5 border border-slate-700/50 hover:border-purple-500/30 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 border border-purple-200 dark:bg-purple-950/70 dark:border-purple-500/30 dark:text-purple-400 flex items-center justify-center shrink-0 shadow-xs">
          <Radio className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-slate-400 block truncate">
            Active Agents
          </span>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-xl font-bold text-white tracking-tight">
              {formatIndianNumber(totals?.active_agents)}
            </span>
            {totals?.total_agents !== undefined && totals.total_agents > 0 && (
              <span className="text-xs text-slate-400 font-medium">
                of {formatIndianNumber(totals.total_agents)}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
