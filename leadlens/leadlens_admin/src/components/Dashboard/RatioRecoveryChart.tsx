"use client";

import React from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { DashboardRatioRecoveryResponse } from "@/types/api";
import { formatNumber } from "@/lib/formatters";
import { RefreshCw, Eye } from "lucide-react";

interface RatioRecoveryChartProps {
  data: DashboardRatioRecoveryResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenDetails?: (tab?: "all" | "responded" | "unresponded") => void;
}

export function RatioRecoveryChart({ data, loading, error, onRetry, onOpenDetails }: RatioRecoveryChartProps) {
  if (loading) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-500 text-xs font-semibold">Loading ratio data…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex flex-col items-center justify-center text-center space-y-3">
        <div className="text-red-400 text-xs font-semibold">{error || "Failed to load ratio data"}</div>
        <button
          onClick={onRetry}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded-lg flex items-center space-x-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  // Donut 1: Call Direction
  const totalDirection = data.direction.total || 1;
  const incomingPct = Math.round((data.direction.incoming / totalDirection) * 100);
  const outgoingPct = Math.round((data.direction.outgoing / totalDirection) * 100);

  const directionData = [
    { name: "Incoming", value: data.direction.incoming, color: "#3B82F6", pct: incomingPct },
    { name: "Outgoing", value: data.direction.outgoing, color: "#A855F7", pct: outgoingPct },
  ];

  // Donut 2: Lead Recovery
  const missedTotal = data.recovery.missed_total || 1;
  const recoveredPct = Math.round((data.recovery.recovered / missedTotal) * 100);
  const unrecoveredPct = Math.round((data.recovery.unrecovered / missedTotal) * 100);

  const recoveryData = [
    { name: "Recovered", value: data.recovery.recovered, color: "#10B981", pct: recoveredPct },
    { name: "Unrecovered", value: data.recovery.unrecovered, color: "#EF4444", pct: unrecoveredPct },
  ];

  return (
    <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-lg flex flex-col justify-between">
      {/* Header Row */}
      <div className="mb-2">
        <h3 className="text-base font-bold text-slate-100 tracking-tight">Call Ratio & Recovery</h3>
        <p className="text-xs text-slate-400">Call direction mix and lead recovery analytics.</p>
      </div>

      {/* Two Donut Charts Side-by-Side */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 my-auto pt-2">
        {/* Donut 1: Call Direction */}
        <div className="flex flex-col items-center">
          <h4 className="text-xs font-semibold text-slate-300 mb-1">Call Direction</h4>

          {/* Donut Canvas */}
          <div className="w-36 h-36 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={directionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={65}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {directionData.map((entry, index) => (
                    <Cell key={`dir-cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [formatNumber(Number(val)), "Calls"]}
                  contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", borderRadius: "8px", fontSize: "11px" }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Donut Center Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-sm font-extrabold text-slate-100">{formatNumber(data.direction.total)}</span>
              <span className="text-[10px] text-slate-400">Total Calls</span>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex items-center space-x-2 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span>
                Incoming: <strong className="text-slate-100">{formatNumber(data.direction.incoming)}</strong> ({incomingPct}%)
              </span>
            </div>
            <div className="flex items-center space-x-2 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
              <span>
                Outgoing: <strong className="text-slate-100">{formatNumber(data.direction.outgoing)}</strong> ({outgoingPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Donut 2: Lead Recovery */}
        <div className="flex flex-col items-center">
          <div className="text-center">
            <div className="flex items-center justify-center space-x-1.5">
              <h4 className="text-xs font-semibold text-slate-300">Lead Recovery</h4>
              {onOpenDetails && (
                <button
                  type="button"
                  onClick={() => onOpenDetails("all")}
                  className="p-1 rounded-md text-blue-400 hover:text-blue-300 hover:bg-blue-500/20 transition cursor-pointer"
                  title="View Responded & Unresponded Call Logs"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <span className="text-[10px] text-slate-400 font-medium">(Missed Calls)</span>
          </div>

          {/* Donut Canvas */}
          <div className="w-36 h-36 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={recoveryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={65}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {recoveryData.map((entry, index) => (
                    <Cell key={`rec-cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [formatNumber(Number(val)), "Calls"]}
                  contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", borderRadius: "8px", fontSize: "11px" }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Donut Center Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-sm font-extrabold text-slate-100">{formatNumber(data.recovery.missed_total)}</span>
              <span className="text-[10px] text-slate-400">Missed Calls</span>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex items-center space-x-2 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>
                Recovered: <strong className="text-slate-100">{formatNumber(data.recovery.recovered)}</strong> ({recoveredPct}%)
              </span>
              {onOpenDetails && (
                <button
                  type="button"
                  onClick={() => onOpenDetails("responded")}
                  className="p-0.5 rounded text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer ml-1"
                  title="View Responded Calls"
                >
                  <Eye className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex items-center space-x-2 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span>
                Unrecovered: <strong className="text-slate-100">{formatNumber(data.recovery.unrecovered)}</strong> ({unrecoveredPct}%)
              </span>
              {onOpenDetails && (
                <button
                  type="button"
                  onClick={() => onOpenDetails("unresponded")}
                  className="p-0.5 rounded text-red-400 hover:text-red-300 hover:bg-red-500/20 transition cursor-pointer ml-1"
                  title="View Unresponded Calls"
                >
                  <Eye className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="text-center text-[10px] text-slate-500 mt-2">
        * callback window within {data.recovery.window_hours}h
      </div>
    </div>
  );
}
