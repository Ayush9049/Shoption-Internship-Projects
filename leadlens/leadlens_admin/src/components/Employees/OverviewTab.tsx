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
  ChevronRight,
  AlertCircle,
  HelpCircle,
  TrendingUp,
  ShieldCheck,
  Briefcase,
  Layers,
  Calendar,
  CheckCircle2,
  XCircle,
  ChevronDown,
  Check,
} from "lucide-react";
import {
  EmployeeOverviewResponse,
  EmployeeProfileResponse,
  DateRangeState,
} from "@/types/employee";
import { getEmployeeOverview } from "@/lib/employee-api";
import {
  formatISTDate,
  formatISTTime,
  formatCallDuration,
  formatTalkTimeLarge,
  formatIndianNumber,
} from "@/lib/date-utils";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface OverviewTabProps {
  employeeId: number | string;
  profile: EmployeeProfileResponse | null;
  range: DateRangeState;
  onNavigateToCallHistory: (filters?: { status?: string }) => void;
}

export function OverviewTab({
  employeeId,
  profile,
  range,
  onNavigateToCallHistory,
}: OverviewTabProps) {
  const [data, setData] = useState<EmployeeOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trendMetric, setTrendMetric] = useState<"calls" | "talk_time">("calls");
  const [trendDropOpen, setTrendDropOpen] = useState(false);
  const trendDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (trendDropRef.current && !trendDropRef.current.contains(e.target as Node)) setTrendDropOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);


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
      const res = await getEmployeeOverview(
        employeeId,
        {
          range: range.preset,
          from: range.from,
          to: range.to,
        },
        controller.signal
      );
      setData(res);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      setError(err.message || "Failed to load overview data");
    } finally {
      setLoading(false);
    }
  }, [employeeId, range.preset, range.from, range.to]);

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
            <div key={i} className="h-32 bg-[#080E1E] border border-slate-800 rounded-2xl p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 bg-[#080E1E] border border-slate-800 rounded-2xl" />
          <div className="h-80 bg-[#080E1E] border border-slate-800 rounded-2xl" />
        </div>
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

  // Sparkline data from trend points
  const points = data?.trend?.points || [];
  const sparkTotal = points.map((p, i) => ({ i, v: p.total }));
  const sparkAnswered = points.map((p, i) => ({ i, v: p.answered }));
  const sparkMissed = points.map((p, i) => ({ i, v: p.missed }));
  const sparkTalk = points.map((p, i) => ({ i, v: p.talk_time_seconds || 0 }));

  // Helper to render delta pill (+X% vs previous {days} days)
  const renderDelta = (delta: number | null | undefined, isInverted = false) => {
    if (delta === null || delta === undefined) {
      return <span className="text-slate-500 font-mono">—</span>;
    }
    const isPositive = delta > 0;
    const isZero = delta === 0;

    let badgeClass = "text-slate-400 bg-slate-800/60";
    if (!isZero) {
      if (isInverted) {
        // Missed calls: Increase is BAD (red), decrease is GOOD (green)
        badgeClass = isPositive
          ? "text-red-400 bg-red-500/10 border border-red-500/30"
          : "text-emerald-400 bg-emerald-500/10 border border-emerald-500/30";
      } else {
        // General: Increase is GOOD (green), decrease is BAD (red)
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

  // Donut chart data for Call Type Distribution
  const typeData = [
    { name: "Outgoing", value: data?.type_distribution?.outgoing?.count || 0, color: "#3B82F6" },
    { name: "Incoming", value: data?.type_distribution?.incoming?.count || 0, color: "#10B981" },
    { name: "Missed", value: data?.type_distribution?.missed?.count || 0, color: "#EF4444" },
  ];

  // Call Status Breakdown
  const statusItems = data?.status_breakdown || [];
  const statusColorMap: Record<string, string> = {
    answered: "bg-emerald-500",
    missed: "bg-red-500",
    not_responded: "bg-purple-500",
    dropped: "bg-amber-500",
    failed: "bg-slate-500",
  };
  const statusLabelMap: Record<string, string> = {
    answered: "Answered",
    missed: "Missed",
    not_responded: "Not Responded",
    dropped: "Dropped",
    failed: "Failed",
  };

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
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

        {/* Missed Calls (Increase is BAD -> Inverted Delta!) */}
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
            <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Clock className="w-5 h-5" />
            </div>
            <div className="w-20 h-8">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkTalk}>
                  <Line type="monotone" dataKey="v" stroke="#A855F7" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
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

      {/* Row 2: Trend Chart & Call Type Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Call Activity Trend */}
        <div className="lg:col-span-2 bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Call Activity Trend
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily call activity for the selected period.
              </p>
            </div>
            <div ref={trendDropRef} className="relative">
              <button
                type="button"
                onClick={() => setTrendDropOpen((o) => !o)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span>{trendMetric === "calls" ? "Total Calls" : "Talk Time"}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${trendDropOpen ? "rotate-180" : ""}`} />
              </button>
              {trendDropOpen && (
                <div className="absolute top-full right-0 mt-1 bg-[#0B1324] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[110px]">
                  {([{ v: "calls", l: "Total Calls" }, { v: "talk_time", l: "Talk Time" }] as const).map(({ v, l }) => (
                    <button key={v} type="button"
                      onClick={() => { setTrendMetric(v); setTrendDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${trendMetric === v ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                    >
                      <span>{l}</span>
                      {trendMetric === v && <Check className="w-3 h-3" />}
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
                  dataKey={trendMetric === "calls" ? "total" : "talk_time_seconds"}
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

        {/* Right 1 Col: Call Type Distribution Donut */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Call Type Distribution
            </h3>
          </div>

          <div className="relative h-56 flex items-center justify-center my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeData}
                  innerRadius={65}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {typeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="#080E1E" strokeWidth={2} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Centered Total Calls count */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <div className="text-2xl font-black text-white tracking-tight">
                {formatIndianNumber(data?.type_distribution?.total)}
              </div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                Total Calls
              </div>
            </div>
          </div>

          {/* Donut Legend */}
          <div className="space-y-2 pt-2 border-t border-slate-800/60 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="text-slate-300 font-medium">Outgoing</span>
              </div>
              <span className="text-slate-200 font-bold">
                {data?.type_distribution?.outgoing?.pct ?? 0}% ({formatIndianNumber(data?.type_distribution?.outgoing?.count)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-slate-300 font-medium">Incoming</span>
              </div>
              <span className="text-slate-200 font-bold">
                {data?.type_distribution?.incoming?.pct ?? 0}% ({formatIndianNumber(data?.type_distribution?.incoming?.count)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <span className="text-slate-300 font-medium">Missed</span>
              </div>
              <span className="text-slate-200 font-bold">
                {data?.type_distribution?.missed?.pct ?? 0}% ({formatIndianNumber(data?.type_distribution?.missed?.count)})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Call Status Breakdown & Top Contacted & Recent Missed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Contacted Numbers */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <div className="flex items-center space-x-2">
              <Phone className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Top Contacted Numbers
              </h3>
            </div>
            <button
              onClick={() => onNavigateToCallHistory()}
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
            >
              View all &rarr;
            </button>
          </div>

          <div className="divide-y divide-slate-800/60 my-2 flex-1">
            {data?.top_numbers?.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No calls recorded</div>
            ) : (
              data?.top_numbers?.map((num, i) => (
                <div key={num.phone_number} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-3 min-w-0">
                    <span className="font-mono text-slate-500 text-[11px] w-4">{i + 1}</span>
                    <div className="truncate">
                      <div className="font-bold text-slate-200 truncate">
                        {num.contact_name || num.phone_number}
                      </div>
                      {num.contact_name && (
                        <div className="text-[11px] text-slate-400 font-mono">{num.phone_number}</div>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-white">{num.calls} calls</div>
                    <div className="text-[10px] text-slate-500">{formatISTDate(num.last_call_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Missed Call Activity */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <div className="flex items-center space-x-2">
              <PhoneOff className="w-4 h-4 text-red-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Recent Missed Activity
              </h3>
              {data?.recent_missed?.unresponded ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/30">
                  {data.recent_missed.unresponded} unresponded
                </span>
              ) : null}
            </div>
            <button
              onClick={() => onNavigateToCallHistory({ status: "missed" })}
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
            >
              View all &rarr;
            </button>
          </div>

          <div className="divide-y divide-slate-800/60 my-2 flex-1">
            {data?.recent_missed?.items?.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No missed calls</div>
            ) : (
              data?.recent_missed?.items?.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-200 font-mono truncate">
                      {item.contact_name || item.phone_number}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {formatISTDate(item.call_timestamp)} • {formatISTTime(item.call_timestamp)}
                    </div>
                  </div>
                  <div>
                    {item.responded ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        Responded
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/30">
                        Unresponded
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Call Status Breakdown */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-800/80">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Call Status Breakdown
            </h3>
          </div>

          <div className="space-y-3.5 my-3 flex-1">
            {statusItems.map((s) => {
              const colorClass = statusColorMap[s.key] || "bg-blue-500";
              const label = statusLabelMap[s.key] || s.key;
              return (
                <div key={s.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-300">{label}</span>
                    <span className="text-white font-bold">
                      {formatIndianNumber(s.count)}{" "}
                      <span className="text-slate-500 text-[11px] font-normal">({s.pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${colorClass}`}
                      style={{ width: `${Math.min(100, s.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {/* Busy (likely) row ONLY when reasons.busy is above 0 */}
            {data?.reasons?.busy && data.reasons.busy > 0 ? (
              <div className="space-y-1 pt-1 border-t border-slate-800/60">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-amber-300 flex items-center space-x-1">
                    <span>Busy (likely)</span>
                    <span title="Calls likely busy based on network signals" className="text-slate-500 cursor-help">
                      <HelpCircle className="w-3 h-3" />
                    </span>
                  </span>
                  <span className="text-amber-400 font-bold">
                    {formatIndianNumber(data.reasons.busy)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{
                      width: `${Math.min(
                        100,
                        (data.reasons.busy / (data.kpis?.total_calls || 1)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Row 4: Talk Time Insights & Work Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Talk Time Insights */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center space-x-2 pb-2 border-b border-slate-800/80">
            <Clock className="w-4 h-4 text-purple-400" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Talk Time Insights
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-3.5 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Average Talk Time
              </span>
              <div className="text-xl font-extrabold text-white font-mono">
                {formatCallDuration(data?.talk_time?.avg_seconds)}
              </div>
              {data?.talk_time?.delta_pct !== null && data?.talk_time?.delta_pct !== undefined && (
                <div
                  className={`text-[11px] font-medium ${
                    data.talk_time.delta_pct >= 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {data.talk_time.delta_pct > 0 ? `+${data.talk_time.delta_pct.toFixed(1)}%` : `${data.talk_time.delta_pct.toFixed(1)}%`} vs benchmark
                </div>
              )}
            </div>

            <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-3.5 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Total Talk Time
              </span>
              <div className="text-xl font-extrabold text-white font-mono">
                {formatTalkTimeLarge(data?.talk_time?.total_seconds)}
              </div>
              <div className="text-[11px] text-slate-400">Total duration across range</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            {data?.talk_time?.longest && (
              <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Longest Call
                </span>
                <div className="text-base font-extrabold text-blue-400 font-mono">
                  {formatCallDuration(data.talk_time.longest.seconds)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono truncate">
                  {data.talk_time.longest.phone_number}
                </div>
                <div className="text-[10px] text-slate-500">
                  {formatISTDate(data.talk_time.longest.call_timestamp)}
                </div>
              </div>
            )}

            {data?.talk_time?.shortest && (
              <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Shortest Call
                </span>
                <div className="text-base font-extrabold text-slate-300 font-mono">
                  {formatCallDuration(data.talk_time.shortest.seconds)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono truncate">
                  {data.talk_time.shortest.phone_number}
                </div>
                <div className="text-[10px] text-slate-500">
                  {formatISTDate(data.talk_time.shortest.call_timestamp)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Work Profile */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center space-x-2 pb-2 border-b border-slate-800/80">
            <Briefcase className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Work Profile
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-y-3.5 gap-x-6 text-xs">
            <div>
              <span className="text-slate-500 block text-[11px]">Role / Designation</span>
              <span className="font-bold text-white text-sm">
                {profile?.designation?.title || "—"}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">Daily Talking Target</span>
              <span className="font-bold text-emerald-400 text-sm font-mono">
                {profile?.master_duration_hours ? `${profile.master_duration_hours}h / day` : "No Target"}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">Reporting Manager</span>
              <span className="font-bold text-slate-200">
                {profile?.reporting_manager?.full_name || "—"}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">Direct Reports</span>
              <span className="font-bold text-slate-200">
                {profile?.direct_reports_count ?? 0} team members
              </span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">Joined On</span>
              <span className="font-bold text-slate-200 font-mono">
                {formatISTDate(profile?.created_at)}
              </span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">Call Tracking Status</span>
              {profile?.call_tracking?.enabled ? (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 mt-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Enabled</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-800 text-slate-400 border border-slate-700 mt-1">
                  <XCircle className="w-3 h-3" />
                  <span>Disabled</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
