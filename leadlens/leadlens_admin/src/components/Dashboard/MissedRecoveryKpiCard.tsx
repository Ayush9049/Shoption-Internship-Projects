"use client";

import React from "react";
import { PhoneOff, Eye } from "lucide-react";
import { formatNumber } from "@/lib/formatters";

interface MissedRecoveryKpiCardProps {
  title?: string;
  missedCalls: number;
  respondedCalls?: number;
  unrespondedCalls: number;
  responseRatePct?: number;
  deltaResponseRate?: number | null;
  periodDays?: number;
  loading?: boolean;
  onOpenDetails?: (initialTab?: "all" | "responded" | "unresponded") => void;
}

export function MissedRecoveryKpiCard({
  title = "Unresponded Calls",
  missedCalls,
  unrespondedCalls,
  periodDays = 7,
  loading = false,
  onOpenDetails,
}: MissedRecoveryKpiCardProps) {
  const unrespondedPct = missedCalls > 0 ? Math.round((unrespondedCalls / missedCalls) * 100) : 0;

  if (loading) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg animate-pulse space-y-3">
        <div className="w-10 h-10 bg-slate-800 rounded-xl" />
        <div className="h-4 bg-slate-800 rounded w-1/2" />
        <div className="h-7 bg-slate-800 rounded w-3/4" />
        <div className="h-3 bg-slate-800 rounded w-full" />
      </div>
    );
  }

  return (
    <div
      onClick={() => onOpenDetails?.("unresponded")}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenDetails?.("unresponded");
        }
      }}
      className="bg-[#080E1E] border border-slate-800/80 transition-all duration-300 rounded-2xl p-5 shadow-lg flex flex-col justify-between relative overflow-hidden group cursor-pointer hover:border-slate-600 hover:shadow-xl hover:scale-[1.01] active:scale-[0.99]"
    >
      {/* Top Icon & Title + View button */}
      <div className="flex items-center justify-between">
        <div className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 bg-amber-500/15 text-amber-400 border-amber-500/30">
          <PhoneOff className="w-5 h-5" />
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="text-xs font-semibold text-slate-400 tracking-wide">{title}</span>
          {onOpenDetails && (
            <Eye className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition-colors" />
          )}
        </div>
      </div>

      {/* Main Big Number Value */}
      <div className="mt-3">
        <div className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
          {formatNumber(unrespondedCalls)}
        </div>
      </div>

      {/* Bottom Row: Status Pill, Secondary text & Range */}
      <div className="mt-4 flex items-end justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30">
            <span>{unrespondedPct}% unrecovered</span>
          </div>
          <div className="text-[11px] text-slate-400 font-medium truncate max-w-[140px]">
            {formatNumber(missedCalls)} total missed
          </div>
        </div>
        <div className="text-[11px] text-slate-500 font-medium">
          vs prev {periodDays}d
        </div>
      </div>
    </div>
  );
}
