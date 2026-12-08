"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from "recharts";
import { DashboardTrendResponse } from "@/types/api";
import { formatNumber, formatDuration } from "@/lib/formatters";
import { RefreshCw, ChevronDown, Check } from "lucide-react";

interface TrendChartProps {
  data: DashboardTrendResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  metric: "calls" | "talk_time";
  onMetricChange: (metric: "calls" | "talk_time") => void;
}

export function TrendChart({
  data,
  loading,
  error,
  onRetry,
  metric,
  onMetricChange,
}: TrendChartProps) {
  const [metricOpen, setMetricOpen] = useState(false);
  const metricRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (metricRef.current && !metricRef.current.contains(e.target as Node)) {
        setMetricOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  if (loading) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-500 text-xs font-semibold">Loading trend data…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex flex-col items-center justify-center text-center space-y-3">
        <div className="text-red-400 text-xs font-semibold">{error || "Failed to load trend data"}</div>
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

  const formatYAxis = (tick: number) => {
    if (metric === "talk_time") return formatDuration(tick);
    if (tick >= 1000) return `${(tick / 1000).toFixed(1)}k`;
    return String(tick);
  };

  const formatValue = (val: number) =>
    metric === "talk_time" ? formatDuration(val) : formatNumber(val);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#0B1324] border border-slate-700 rounded-xl p-3 shadow-xl text-xs space-y-1.5">
          <div className="font-bold text-slate-200">{label}</div>
          <div className="flex items-center space-x-2 text-blue-400">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <span>Incoming: {formatValue(payload[0]?.value)}</span>
          </div>
          <div className="flex items-center space-x-2 text-purple-400">
            <span className="w-2 h-2 rounded-full bg-purple-500" />
            <span>Outgoing: {formatValue(payload[1]?.value)}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-lg flex flex-col justify-between">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-100 tracking-tight">Call Activity Trend</h3>
          <p className="text-xs text-slate-400">Total calls and talk time trend over selected period.</p>
        </div>

        <div className="flex items-center space-x-4">
          {/* Custom Legend */}
          <div className="hidden sm:flex items-center space-x-3 text-xs">
            <div className="flex items-center space-x-1.5 text-slate-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span>{metric === "talk_time" ? "Incoming Talk Time" : "Incoming Calls"}</span>
            </div>
            <div className="flex items-center space-x-1.5 text-slate-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
              <span>{metric === "talk_time" ? "Outgoing Talk Time" : "Outgoing Calls"}</span>
            </div>
          </div>

          {/* Metric Selector Dropdown */}
          <div className="relative" ref={metricRef}>
            <button
              type="button"
              onClick={() => setMetricOpen(!metricOpen)}
              className="flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
            >
              <span>{metric === "calls" ? "Calls" : "Talk Time"}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${metricOpen ? "rotate-180" : ""}`} />
            </button>
            {metricOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-36 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="space-y-0.5">
                  {([{ value: "calls", label: "Calls" }, { value: "talk_time", label: "Talk Time" }] as const).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => { onMetricChange(opt.value); setMetricOpen(false); }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                        metric === opt.value ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {metric === opt.value && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="w-full h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.points} margin={{ top: 10, right: 10, left: metric === "talk_time" ? 5 : -5, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
            <XAxis dataKey="start" stroke="#64748B" fontSize={11} tickLine={false} />
            <YAxis stroke="#64748B" fontSize={11} tickFormatter={formatYAxis} tickLine={false} width={metric === "talk_time" ? 62 : 48} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="incoming" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="outgoing" fill="#A855F7" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
