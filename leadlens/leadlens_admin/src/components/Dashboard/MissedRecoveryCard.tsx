"use client";

import React from "react";
import { ArrowUpRight, ArrowDownRight, Minus, PhoneOff, Eye } from "lucide-react";
import { formatNumber } from "@/lib/formatters";

interface MissedRecoveryCardProps {
  missedCalls: number;
  respondedCalls: number;
  unrespondedCalls: number;
  responseRatePct?: number;
  deltaResponseRate?: number | null;
  periodDays?: number;
  loading?: boolean;
  onOpenDetails?: (initialTab?: "all" | "responded" | "unresponded") => void;
}

export function MissedRecoveryCard({
  missedCalls,
  respondedCalls,
  unrespondedCalls,
  responseRatePct = 0,
  deltaResponseRate = null,
  periodDays = 7,
  loading = false,
  onOpenDetails,
}: MissedRecoveryCardProps) {
  const respondedPct = missedCalls > 0 ? Math.round((respondedCalls / missedCalls) * 100) : 0;
  const unrespondedPct = missedCalls > 0 ? Math.round((unrespondedCalls / missedCalls) * 100) : 0;

  const isPositive = deltaResponseRate !== null && deltaResponseRate > 0;
  const isNegative = deltaResponseRate !== null && deltaResponseRate < 0;
  let deltaColorClass = "text-slate-400 bg-slate-800/60";
  if (deltaResponseRate !== null) {
    if (isPositive) deltaColorClass = "text-emerald-400 bg-emerald-500/10 border border-emerald-500/30";
    if (isNegative) deltaColorClass = "text-red-400 bg-red-500/10 border border-red-500/30";
  }

  if (loading) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg animate-pulse">
        <div className="flex items-center gap-6">
          <div className="w-10 h-10 bg-slate-800 rounded-xl shrink-0" />
          <div className="h-5 bg-slate-800 rounded w-40" />
          <div className="h-5 bg-slate-800 rounded w-24 ml-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#080E1E] border border-slate-800/80 hover:border-slate-700/80 transition-all duration-300 rounded-2xl px-5 py-4 shadow-lg">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">

        {/* Icon + Title */}
        <div className="flex items-center space-x-3 shrink-0">
          <div className="w-9 h-9 rounded-xl border flex items-center justify-center bg-orange-600/20 text-orange-400 border-orange-500/30">
            <PhoneOff className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-300">Missed Call Recovery</div>
            <div className="text-[11px] text-slate-500">{formatNumber(missedCalls)} missed · vs prev {periodDays}d</div>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-8 bg-slate-800 shrink-0" />

        {/* Response Rate % + Progress bar */}
        <div className="flex items-center space-x-3 shrink-0">
          <span className="text-2xl font-extrabold text-slate-100">{responseRatePct.toFixed(1)}%</span>
          <div className="flex flex-col space-y-1">
            <span className="text-[11px] text-slate-400 font-medium">response rate</span>
            <div className="w-28 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, responseRatePct))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-8 bg-slate-800 shrink-0" />

        {/* Responded */}
        <div className="flex items-center space-x-2 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
          <div>
            <div className="flex items-center space-x-1">
              <span className="text-[11px] text-emerald-400 font-semibold uppercase tracking-wider">Responded</span>
              {onOpenDetails && (
                <button
                  type="button"
                  onClick={() => onOpenDetails("responded")}
                  className="p-1 rounded-md text-emerald-400/80 hover:text-emerald-200 hover:bg-emerald-500/20 transition cursor-pointer"
                  title="View Responded Calls"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-baseline space-x-1.5">
              <span className="text-base font-extrabold text-slate-100">{formatNumber(respondedCalls)}</span>
              <span className="text-[11px] text-slate-400">{respondedPct}%</span>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-8 bg-slate-800 shrink-0" />

        {/* Unresponded */}
        <div className="flex items-center space-x-2 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
          <div>
            <div className="flex items-center space-x-1">
              <span className="text-[11px] text-red-400 font-semibold uppercase tracking-wider">Unresponded</span>
              {onOpenDetails && (
                <button
                  type="button"
                  onClick={() => onOpenDetails("unresponded")}
                  className="p-1 rounded-md text-red-400/80 hover:text-red-200 hover:bg-red-500/20 transition cursor-pointer"
                  title="View Unresponded Calls"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-baseline space-x-1.5">
              <span className="text-base font-extrabold text-slate-100">{formatNumber(unrespondedCalls)}</span>
              <span className="text-[11px] text-slate-400">{unrespondedPct}%</span>
            </div>
          </div>
        </div>

        {/* Actions + Delta pill — pushed to right */}
        <div className="ml-auto shrink-0 flex items-center space-x-2.5">
          {onOpenDetails && (
            <button
              type="button"
              onClick={() => onOpenDetails("all")}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-400 hover:text-blue-300 text-xs font-semibold transition cursor-pointer shadow-sm"
              title="View Responded & Unresponded Call Logs"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Calls</span>
            </button>
          )}
          {deltaResponseRate !== null ? (
            <div className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${deltaColorClass}`}>
              {isPositive && <ArrowUpRight className="w-3 h-3 shrink-0" />}
              {isNegative && <ArrowDownRight className="w-3 h-3 shrink-0" />}
              {deltaResponseRate === 0 && <Minus className="w-3 h-3 shrink-0" />}
              <span>{isPositive ? `+${deltaResponseRate}%` : `${deltaResponseRate}%`}</span>
            </div>
          ) : (
            <div className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium text-slate-400 bg-slate-800/60">
              —
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
