"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";
import { DashboardHourlyResponse } from "@/types/api";
import { formatNumber, formatDuration } from "@/lib/formatters";
import { RefreshCw } from "lucide-react";

interface HourlyChartProps {
  data: DashboardHourlyResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  metric: "calls" | "talk_time" | "avg";
  onMetricChange: (metric: "calls" | "talk_time" | "avg") => void;
}

export function HourlyChart({
  data,
  loading,
  error,
  onRetry,
  metric,
  onMetricChange,
}: HourlyChartProps) {
  if (loading) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-500 text-xs font-semibold">Loading hourly data…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex flex-col items-center justify-center text-center space-y-3">
        <div className="text-red-400 text-xs font-semibold">{error || "Failed to load hourly data"}</div>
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

  const formatHourLabel = (hour: number) => {
    if (hour === 0) return "12 AM";
    if (hour === 12) return "12 PM";
    if (hour < 12) return `${hour} AM`;
    return `${hour - 12} PM`;
  };

  const chartData = data.points.map((p) => ({
    ...p,
    timeLabel: formatHourLabel(p.hour),
  }));

  const formatYAxis = (tick: number) => {
    if (metric === "talk_time") return formatDuration(tick);
    if (metric === "avg") return formatDuration(tick, "mmss");
    if (tick >= 1000) return `${(tick / 1000).toFixed(1)}k`;
    return String(tick);
  };

  const formatValue = (val: number) => {
    if (metric === "talk_time") return formatDuration(val);
    if (metric === "avg") return formatDuration(val, "mmss");
    return formatNumber(val);
  };

  const incomingLabel = metric === "talk_time" ? "Incoming Talk Time" : metric === "avg" ? "Incoming Avg" : "Incoming";
  const outgoingLabel = metric === "talk_time" ? "Outgoing Talk Time" : metric === "avg" ? "Outgoing Avg" : "Outgoing";

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#0B1324] border border-slate-700 rounded-xl p-3 shadow-xl text-xs space-y-1.5">
          <div className="font-bold text-slate-200">{label}</div>
          <div className="flex items-center space-x-2 text-blue-400">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <span>{incomingLabel}: {formatValue(payload[0]?.value)}</span>
          </div>
          <div className="flex items-center space-x-2 text-purple-400">
            <span className="w-2 h-2 rounded-full bg-purple-500" />
            <span>{outgoingLabel}: {formatValue(payload[1]?.value)}</span>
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
          <h3 className="text-base font-bold text-slate-100 tracking-tight">Hourly Call Distribution</h3>
          <p className="text-xs text-slate-400">Call volume across hours of the day.</p>
        </div>

        <div className="flex items-center space-x-4">
          {/* Segmented Control Selector */}
          <div className="bg-[#0B1324] border border-slate-700/60 p-1 rounded-xl flex items-center space-x-1">
            <button
              onClick={() => onMetricChange("calls")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                metric === "calls"
                  ? "bg-blue-600 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Calls
            </button>
            <button
              onClick={() => onMetricChange("talk_time")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                metric === "talk_time"
                  ? "bg-blue-600 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Talk Time
            </button>
            <button
              onClick={() => onMetricChange("avg")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                metric === "avg"
                  ? "bg-blue-600 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Avg/Call
            </button>
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="w-full h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: metric === "talk_time" ? 5 : -5, bottom: 0 }}>
            <defs>
              <linearGradient id="colorIncoming" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorOutgoing" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#A855F7" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#A855F7" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
            <XAxis dataKey="timeLabel" stroke="#64748B" fontSize={11} tickLine={false} />
            <YAxis stroke="#64748B" fontSize={11} tickFormatter={formatYAxis} tickLine={false} width={metric === "talk_time" ? 62 : metric === "avg" ? 48 : 48} />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="incoming"
              stroke="#3B82F6"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#colorIncoming)"
            />
            <Area
              type="monotone"
              dataKey="outgoing"
              stroke="#A855F7"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#colorOutgoing)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
