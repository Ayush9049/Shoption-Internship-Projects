"use client";

import React, { useState, useRef, useEffect } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, LabelList } from "recharts";
import { DashboardOutcomesResponse, CallFilterType } from "@/types/api";
import { formatNumber } from "@/lib/formatters";
import { RefreshCw, ChevronDown, Check } from "lucide-react";

interface OutcomesChartProps {
  data: DashboardOutcomesResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  callFilter: CallFilterType;
  onFilterChange: (filter: CallFilterType) => void;
}

export function OutcomesChart({
  data,
  loading,
  error,
  onRetry,
  callFilter,
  onFilterChange,
}: OutcomesChartProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  if (loading) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-500 text-xs font-semibold">Loading outcomes data…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex flex-col items-center justify-center text-center space-y-3">
        <div className="text-red-400 text-xs font-semibold">{error || "Failed to load outcomes data"}</div>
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

  const filterLabel =
    callFilter === "all"
      ? "All Calls"
      : callFilter === "incoming"
      ? "Incoming"
      : callFilter === "outgoing"
      ? "Outgoing"
      : callFilter === "missed"
      ? "Missed"
      : "Dropped";

  const chartData = [
    {
      name: `Total ${filterLabel}`,
      value: data.total,
      color: "#3B82F6",
    },
    {
      name: "Success / Answered",
      value: data.completed,
      color: "#10B981",
    },
    {
      name: "Dropped / Missed",
      value: data.total - data.completed,
      color: "#EF4444",
    },
  ];

  const formatYAxis = (tick: number) => {
    if (tick >= 1000) return `${(tick / 1000).toFixed(0)}k`;
    return String(tick);
  };

  return (
    <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-lg flex flex-col justify-between">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-100 tracking-tight">Call Outcome Comparison</h3>
          <p className="text-xs text-slate-400">Breakdown of call results for selected period.</p>
        </div>

        {/* Dropdown Selector */}
        <div className="relative self-start sm:self-auto" ref={filterRef}>
          <button
            type="button"
            onClick={() => setFilterOpen(!filterOpen)}
            className="flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
          >
            <span>{filterLabel}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${filterOpen ? "rotate-180" : ""}`} />
          </button>
          {filterOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-40 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="space-y-0.5">
                {([
                  { value: "all", label: "All Calls" },
                  { value: "incoming", label: "Incoming" },
                  { value: "outgoing", label: "Outgoing" },
                  { value: "missed", label: "Missed" },
                  { value: "dropped", label: "Dropped" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => { onFilterChange(opt.value); setFilterOpen(false); }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      callFilter === opt.value ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {callFilter === opt.value && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="w-full h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 25, right: 10, left: -15, bottom: 0 }}>
            <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} />
            <YAxis stroke="#64748B" fontSize={11} tickFormatter={formatYAxis} tickLine={false} />
            <Tooltip
              cursor={{ fill: "rgba(59, 130, 246, 0.05)" }}
              formatter={(val: any) => [formatNumber(Number(val)), "Calls"]}
              contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", borderRadius: "12px", fontSize: "12px", color: "#F1F5F9" }}
              labelStyle={{ color: "#94A3B8", fontWeight: 600 }}
              itemStyle={{ color: "#F1F5F9" }}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={60}>
              <LabelList
                dataKey="value"
                position="top"
                formatter={(v: any) => formatNumber(Number(v))}
                style={{ fill: "#F1F5F9", fontSize: "11px", fontWeight: "bold" }}
              />
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
