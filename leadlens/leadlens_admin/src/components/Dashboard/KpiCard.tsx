"use client";

import React from "react";
import { ArrowUpRight, ArrowDownRight, Minus, Eye } from "lucide-react";
import { ResponsiveContainer, LineChart, Line } from "recharts";

interface KpiCardProps {
  title: string;
  value: string;
  deltaPct: number | null;
  secondaryText: string;
  icon: React.ElementType;
  colorScheme: "blue" | "green" | "red" | "purple" | "cyan" | "amber";
  seriesData?: number[];
  isInvertedDelta?: boolean; // For missed calls: + is bad (red), - is good (green)
  loading?: boolean;
  onClick?: () => void;
}

export function KpiCard({
  title,
  value,
  deltaPct,
  secondaryText,
  icon: Icon,
  colorScheme,
  seriesData = [],
  isInvertedDelta = false,
  loading = false,
  onClick,
}: KpiCardProps) {
  const schemeStyles = {
    blue: {
      bgIcon: "bg-blue-600/20 text-blue-400 border-blue-500/30",
      lineColor: "#3B82F6",
    },
    green: {
      bgIcon: "bg-emerald-600/20 text-emerald-400 border-emerald-500/30",
      lineColor: "#10B981",
    },
    red: {
      bgIcon: "bg-red-600/20 text-red-400 border-red-500/30",
      lineColor: "#EF4444",
    },
    purple: {
      bgIcon: "bg-purple-600/20 text-purple-400 border-purple-500/30",
      lineColor: "#A855F7",
    },
    cyan: {
      bgIcon: "bg-cyan-600/20 text-cyan-400 border-cyan-500/30",
      lineColor: "#06B6D4",
    },
    amber: {
      bgIcon: "bg-amber-600/20 text-amber-400 border-amber-500/30",
      lineColor: "#F59E0B",
    },
  }[colorScheme];

  // Calculate delta color and direction
  let isPositive = deltaPct !== null && deltaPct > 0;
  let isNegative = deltaPct !== null && deltaPct < 0;

  let deltaColorClass = "text-slate-400 bg-slate-800/60";
  if (deltaPct !== null) {
    if (isInvertedDelta) {
      // Increase is BAD (red), decrease is GOOD (green)
      if (isPositive) deltaColorClass = "text-red-400 bg-red-500/10 border border-red-500/30";
      if (isNegative) deltaColorClass = "text-emerald-400 bg-emerald-500/10 border border-emerald-500/30";
    } else {
      // Increase is GOOD (green), decrease is BAD (red)
      if (isPositive) deltaColorClass = "text-emerald-400 bg-emerald-500/10 border border-emerald-500/30";
      if (isNegative) deltaColorClass = "text-red-400 bg-red-500/10 border border-red-500/30";
    }
  }

  const chartData = seriesData.map((val, i) => ({ i, val }));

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
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`bg-[#080E1E] border border-slate-800/80 transition-all duration-300 rounded-2xl p-5 shadow-lg flex flex-col justify-between relative overflow-hidden group ${
        onClick
          ? "cursor-pointer hover:border-slate-600 hover:shadow-xl hover:scale-[1.01] active:scale-[0.99]"
          : "hover:border-slate-700/80"
      }`}
    >
      {/* Top Icon & Title */}
      <div className="flex items-center justify-between">
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${schemeStyles.bgIcon}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="text-xs font-semibold text-slate-400 tracking-wide">{title}</span>
          {onClick && (
            <Eye className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400 transition-colors" />
          )}
        </div>
      </div>

      {/* Main Big Number Value */}
      <div className="mt-3">
        <div className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">{value}</div>
      </div>

      {/* Bottom Row: Delta Pill, Secondary text & Mini Sparkline */}
      <div className="mt-4 flex items-end justify-between">
        <div className="space-y-1">
          {/* Delta Pill */}
          {deltaPct !== null ? (
            <div className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${deltaColorClass}`}>
              {isPositive && <ArrowUpRight className="w-3 h-3 shrink-0" />}
              {isNegative && <ArrowDownRight className="w-3 h-3 shrink-0" />}
              {deltaPct === 0 && <Minus className="w-3 h-3 shrink-0" />}
              <span>{isPositive ? `+${deltaPct}%` : `${deltaPct}%`}</span>
            </div>
          ) : (
            <div className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium text-slate-400 bg-slate-800/60">
              —
            </div>
          )}

          {/* Secondary Text */}
          <div className="text-[11px] text-slate-400 font-medium truncate max-w-[130px]">
            {secondaryText}
          </div>
        </div>

        {/* Mini Sparkline Chart */}
        {chartData.length > 0 && (
          <div className="w-20 h-9 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <Line
                  type="monotone"
                  dataKey="val"
                  stroke={schemeStyles.lineColor}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
