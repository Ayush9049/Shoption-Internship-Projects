"use client";

import React from "react";
import { ArrowUpRight, ArrowDownRight, Minus, Users, Eye } from "lucide-react";

interface ActiveAgentsCardProps {
  activeAgents: number;
  totalAgents: number;
  activeAgentPct: number;
  deltaActiveAgents?: number | null;
  periodDays?: number;
  loading?: boolean;
  onViewAgents?: () => void;
}

export function ActiveAgentsCard({
  activeAgents,
  totalAgents,
  activeAgentPct,
  deltaActiveAgents = null,
  periodDays = 7,
  loading = false,
  onViewAgents,
}: ActiveAgentsCardProps) {
  const isPositive = deltaActiveAgents !== null && deltaActiveAgents > 0;
  const isNegative = deltaActiveAgents !== null && deltaActiveAgents < 0;
  let deltaColorClass = "text-slate-400 bg-slate-800/60";
  if (deltaActiveAgents !== null) {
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
          <div className="w-9 h-9 rounded-xl border flex items-center justify-center bg-cyan-600/20 text-cyan-400 border-cyan-500/30">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-300">Active Agents</div>
            <div className="text-[11px] text-slate-500">
              vs prev {periodDays}d
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-8 bg-slate-800 shrink-0" />

        {/* Active Count */}
        <div className="flex items-center space-x-3 shrink-0">
          <span className="text-2xl font-extrabold text-slate-100">{activeAgents} / {totalAgents}</span>
          <div className="flex flex-col">
            <span className="text-[11px] text-slate-400 font-medium">active agents</span>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-8 bg-slate-800 shrink-0" />

        {/* Activity Rate */}
        <div className="flex items-center space-x-2 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shrink-0" />
          <div>
            <span className="text-[11px] text-cyan-400 font-semibold uppercase tracking-wider block">Activity Rate</span>
            <span className="text-base font-extrabold text-slate-100">{activeAgentPct}%</span>
          </div>
        </div>

        {/* Actions + Delta pill — pushed to right */}
        <div className="ml-auto shrink-0 flex items-center space-x-2.5">
          {onViewAgents && (
            <button
              type="button"
              onClick={onViewAgents}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-400 hover:text-blue-300 text-xs font-semibold transition cursor-pointer shadow-sm"
              title="View Active Agents"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
          )}
          {deltaActiveAgents !== null ? (
            <div className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${deltaColorClass}`}>
              {isPositive && <ArrowUpRight className="w-3 h-3 shrink-0" />}
              {isNegative && <ArrowDownRight className="w-3 h-3 shrink-0" />}
              {deltaActiveAgents === 0 && <Minus className="w-3 h-3 shrink-0" />}
              <span>{isPositive ? `+${deltaActiveAgents}%` : `${deltaActiveAgents}%`}</span>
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

