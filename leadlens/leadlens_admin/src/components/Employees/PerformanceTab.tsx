"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  RefreshCw,
  ExternalLink,
  HelpCircle,
  AlertCircle,
  ChevronDown,
  Check,
} from "lucide-react";
import {
  EmployeePerformanceResponse,
  DateRangeState,
} from "@/types/employee";
import { getEmployeePerformance } from "@/lib/employee-api";
import {
  formatCallDuration,
  formatIndianNumber,
} from "@/lib/date-utils";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

interface PerformanceTabProps {
  employeeId: number | string;
  range: DateRangeState;
  onNavigateToCallHistory: () => void;
}

export function PerformanceTab({
  employeeId,
  range,
  onNavigateToCallHistory,
}: PerformanceTabProps) {
  const [data, setData] = useState<EmployeePerformanceResponse | null>(null);
  const [interval, setInterval] = useState<"day" | "week">("day");
  const [intervalDropOpen, setIntervalDropOpen] = useState(false);
  const intervalDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (intervalDropRef.current && !intervalDropRef.current.contains(e.target as Node)) setIntervalDropOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const fetchData = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const res = await getEmployeePerformance(
        employeeId,
        {
          range: range.preset,
          from: range.from,
          to: range.to,
          interval,
        },
        controller.signal
      );
      setData(res);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      setError(err.message || "Failed to load performance metrics");
    } finally {
      setLoading(false);
    }
  }, [employeeId, range.preset, range.from, range.to, interval]);

  useEffect(() => {
    fetchData();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchData]);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-[#080E1E] border border-slate-800 rounded-2xl" />
          ))}
        </div>
        <div className="h-80 bg-[#080E1E] border border-slate-800 rounded-2xl" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-12 text-center space-y-4 shadow-xl">
        <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
        <div className="text-sm font-semibold text-slate-200">{error}</div>
        <button
          onClick={fetchData}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center space-x-2 transition-all cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const kpis = data?.kpis;
  const days = data?.range?.days ?? 30;

  // Sparklines from trend
  const points = data?.trend?.points || [];
  const sparkTotal = points.map((p, i) => ({ i, v: p.total }));
  const sparkAnswered = points.map((p, i) => ({ i, v: p.answered }));
  const sparkMissed = points.map((p, i) => ({ i, v: p.missed }));

  const renderDelta = (delta: number | null | undefined, isInverted = false) => {
    if (delta === null || delta === undefined) {
      return <span className="text-slate-500 font-mono">—</span>;
    }
    const isPositive = delta > 0;
    const isZero = delta === 0;

    let badgeClass = "text-slate-400 bg-slate-800/60";
    if (!isZero) {
      if (isInverted) {
        badgeClass = isPositive
          ? "text-red-400 bg-red-500/10 border border-red-500/30"
          : "text-emerald-400 bg-emerald-500/10 border border-emerald-500/30";
      } else {
        badgeClass = isPositive
          ? "text-emerald-400 bg-emerald-500/10 border border-emerald-500/30"
          : "text-red-400 bg-red-500/10 border border-red-500/30";
      }
    }

    return (
      <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${badgeClass}`}>
        {isPositive && <ArrowUpRight className="w-3 h-3 stroke-[2.5]" />}
        {!isPositive && !isZero && <ArrowDownRight className="w-3 h-3 stroke-[2.5]" />}
        {isZero && <Minus className="w-3 h-3" />}
        <span>
          {isPositive ? `+${delta.toFixed(1)}%` : `${delta.toFixed(1)}%`} vs previous {days} days
        </span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 4 Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Calls */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Phone className="w-5 h-5" />
            </div>
            <div className="w-20 h-8">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkTotal}>
                  <Line type="monotone" dataKey="v" stroke="#3B82F6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="mt-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Total Calls
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-0.5">
              {formatIndianNumber(kpis?.total_calls)}
            </div>
          </div>
          <div className="mt-3 flex items-center">
            {renderDelta(kpis?.delta_pct?.total_calls)}
          </div>
        </div>

        {/* Answered Calls */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <PhoneIncoming className="w-5 h-5" />
            </div>
            <div className="w-20 h-8">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkAnswered}>
                  <Line type="monotone" dataKey="v" stroke="#10B981" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="mt-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Answered Calls
              </span>
              <span className="text-xs font-semibold text-emerald-400">
                {kpis?.answer_rate_pct ?? 0}% answer rate
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-0.5">
              {formatIndianNumber(kpis?.answered_calls)}
            </div>
          </div>
          <div className="mt-3 flex items-center">
            {renderDelta(kpis?.delta_pct?.answered_calls)}
          </div>
        </div>

        {/* Missed Calls */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-400">
              <PhoneOff className="w-5 h-5" />
            </div>
            <div className="w-20 h-8">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkMissed}>
                  <Line type="monotone" dataKey="v" stroke="#EF4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="mt-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Missed Calls
              </span>
              <span className="text-xs font-semibold text-red-400">
                {kpis?.missed_rate_pct ?? 0}% missed rate
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-0.5">
              {formatIndianNumber(kpis?.missed_calls)}
            </div>
          </div>
          <div className="mt-3 flex items-center">
            {renderDelta(kpis?.delta_pct?.missed_calls, true)}
          </div>
        </div>

        {/* Avg. Talk Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Avg. Talk Time
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-0.5 font-mono">
              {formatCallDuration(kpis?.avg_talk_seconds)}
            </div>
          </div>
          <div className="mt-3 flex items-center">
            {renderDelta(kpis?.delta_pct?.avg_talk_seconds)}
          </div>
        </div>
      </div>

      {/* Call Performance Trend */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">
              Call Performance Trend
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Total calls, Answered and Missed calls over time.
            </p>
          </div>
          <div ref={intervalDropRef} className="relative">
            <button
              type="button"
              onClick={() => setIntervalDropOpen((o) => !o)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <span>{interval === "day" ? "Daily" : "Weekly"}</span>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${intervalDropOpen ? "rotate-180" : ""}`} />
            </button>
            {intervalDropOpen && (
              <div className="absolute top-full right-0 mt-1 bg-[#0B1324] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[100px]">
                {([{ v: "day", l: "Daily" }, { v: "week", l: "Weekly" }] as const).map(({ v, l }) => (
                  <button key={v} type="button"
                    onClick={() => { setInterval(v); setIntervalDropOpen(false); }}
                    className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${interval === v ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                  >
                    <span>{l}</span>
                    {interval === v && <Check className="w-3 h-3" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <XAxis
                dataKey="start"
                stroke="#475569"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: "#1E293B" }}
              />
              <YAxis
                stroke="#475569"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: "#1E293B" }}
                tickFormatter={(v) => formatIndianNumber(v)}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-[#0B1324] border border-slate-700 rounded-xl p-3 shadow-2xl text-xs space-y-1.5 min-w-[140px]">
                        <div className="font-bold text-white border-b border-slate-800 pb-1">
                          {label}
                        </div>
                        <div className="flex items-center justify-between text-blue-400">
                          <span>Total Calls:</span>
                          <span className="font-bold">{payload[0]?.value}</span>
                        </div>
                        <div className="flex items-center justify-between text-emerald-400">
                          <span>Answered:</span>
                          <span className="font-bold">{payload[1]?.value}</span>
                        </div>
                        <div className="flex items-center justify-between text-red-400">
                          <span>Missed:</span>
                          <span className="font-bold">{payload[2]?.value}</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Line
                type="monotone"
                dataKey="total"
                stroke="#3B82F6"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#3B82F6" }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="answered"
                stroke="#10B981"
                strokeWidth={2}
                dot={{ r: 3, fill: "#10B981" }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="missed"
                stroke="#EF4444"
                strokeWidth={2}
                dot={{ r: 3, fill: "#EF4444" }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center space-x-6 pt-3 border-t border-slate-800/60 text-xs font-semibold">
          <div className="flex items-center space-x-2 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            <span>Total Calls</span>
          </div>
          <div className="flex items-center space-x-2 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>Answered Calls</span>
          </div>
          <div className="flex items-center space-x-2 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span>Missed Calls</span>
          </div>
        </div>
      </div>

      {/* Row: Performance by Call Type & Recent Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Performance by Call Type Table (Outgoing and Incoming only, no Internal) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden flex flex-col justify-between">
          <div className="p-5 border-b border-slate-800/80">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Performance by Call Type
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Call performance breakdown by call type.
            </p>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#060B16] text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Call Type</th>
                  <th className="py-3 px-4 text-right">Total Calls</th>
                  <th className="py-3 px-4 text-right">Answered</th>
                  <th className="py-3 px-4 text-right">
                    <span className="inline-flex items-center space-x-1 cursor-help" title="Missed incoming plus not answered outgoing">
                      <span>Unanswered</span>
                      <HelpCircle className="w-3 h-3 text-slate-500" />
                    </span>
                  </th>
                  <th className="py-3 px-4 text-right">Answer Rate</th>
                  <th className="py-3 px-4 text-right">Avg. Talk Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {!data?.by_call_type || data.by_call_type.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No call performance data available for this period
                    </td>
                  </tr>
                ) : (
                  data.by_call_type.map((item) => {
                    const isOutgoing = item.type === "outgoing";
                    return (
                      <tr key={item.type} className="hover:bg-[#0B1528] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center space-x-2">
                            {isOutgoing ? (
                              <PhoneOutgoing className="w-3.5 h-3.5 text-blue-400" />
                            ) : (
                              <PhoneIncoming className="w-3.5 h-3.5 text-emerald-400" />
                            )}
                            <span className="font-bold text-slate-200 capitalize">
                              {item.type}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-white">
                          {formatIndianNumber(item.total)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-emerald-400">
                          {formatIndianNumber(item.answered)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-red-400">
                          {formatIndianNumber(item.unanswered)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-200">
                          {item.answer_rate_pct}%
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-300">
                          {formatCallDuration(item.avg_talk_seconds)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Performance Table */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden flex flex-col justify-between">
          <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">
                Recent Performance
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Last 5 days performance summary.
              </p>
            </div>
            <button
              onClick={onNavigateToCallHistory}
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold inline-flex items-center space-x-1 cursor-pointer"
            >
              <span>View detailed history</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#060B16] text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Total Calls</th>
                  <th className="py-3 px-4 text-right">Answered</th>
                  <th className="py-3 px-4 text-right">Missed</th>
                  <th className="py-3 px-4 text-right">Avg. Talk Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {!data?.recent_days || data.recent_days.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No recent activity recorded
                    </td>
                  </tr>
                ) : (
                  data.recent_days.map((d) => (
                    <tr key={d.date} className="hover:bg-[#0B1528] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-slate-300 font-semibold">
                        {d.date}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-white">
                        {formatIndianNumber(d.total)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-emerald-400">
                        {formatIndianNumber(d.answered)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-red-400">
                        {formatIndianNumber(d.missed)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-300">
                        {formatCallDuration(d.avg_talk_seconds)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
