"use client";

import React from "react";
import { ArrowUpRight, ArrowDownRight, Minus, Clock } from "lucide-react";
import { formatDuration } from "@/lib/formatters";

interface TalkTimeCardProps {
  talkTimeSeconds: number;
  avgDurationSeconds: number;
  deltaTalkTime?: number | null;
  periodDays?: number;
  loading?: boolean;
}

export function TalkTimeCard({
  talkTimeSeconds,
  avgDurationSeconds,
  deltaTalkTime = null,
  periodDays = 7,
  loading = false,
}: TalkTimeCardProps) {
  const isPositive = deltaTalkTime !== null && deltaTalkTime > 0;
  const isNegative = deltaTalkTime !== null && deltaTalkTime < 0;
  let deltaColorClass = "text-slate-400 bg-slate-800/60";
  if (deltaTalkTime !== null) {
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
          <div className="w-9 h-9 rounded-xl border flex items-center justify-center bg-purple-600/20 text-purple-400 border-purple-500/30">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-300">Total Talk Time</div>
            <div className="text-[11px] text-slate-500">
              vs prev {periodDays}d
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-8 bg-slate-800 shrink-0" />

        {/* Talk Time Value */}
        <div className="flex items-center space-x-3 shrink-0">
          <span className="text-2xl font-extrabold text-slate-100">{formatDuration(talkTimeSeconds)}</span>
          <div className="flex flex-col">
            <span className="text-[11px] text-slate-400 font-medium">total duration</span>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-8 bg-slate-800 shrink-0" />

        {/* Average Duration */}
        <div className="flex items-center space-x-2 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shrink-0" />
          <div>
            <span className="text-[11px] text-purple-400 font-semibold uppercase tracking-wider block">Avg per call</span>
            <span className="text-base font-extrabold text-slate-100">{formatDuration(avgDurationSeconds, "mmss")}</span>
          </div>
        </div>

        {/* Delta pill — pushed to right */}
        <div className="ml-auto shrink-0 flex items-center space-x-2.5">
          {deltaTalkTime !== null ? (
            <div className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${deltaColorClass}`}>
              {isPositive && <ArrowUpRight className="w-3 h-3 shrink-0" />}
              {isNegative && <ArrowDownRight className="w-3 h-3 shrink-0" />}
              {deltaTalkTime === 0 && <Minus className="w-3 h-3 shrink-0" />}
              <span>{isPositive ? `+${deltaTalkTime}%` : `${deltaTalkTime}%`}</span>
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

