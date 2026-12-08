"use client";

import React, { useState } from "react";
import {
  Phone,
  PhoneCall,
  Clock,
  CheckCircle2,
  Users,
  Radio,
  RefreshCw,
  PhoneOff,
  TrendingUp,
  AlertCircle,
  Sparkles,
  BarChart3,
  PieChart as PieIcon,
  X,
  Target,
  ArrowRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  AreaChart,
  Area,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
} from "recharts";
import { KpiCard } from "./KpiCard";
import { FilterDropdownPopover, FilterOption } from "./FilterDropdownPopover";
import { AutodialerAnalyticsResponse } from "@/types/api";
import { formatNumber, formatDuration } from "@/lib/formatters";

interface AutodialerAnalyticsViewProps {
  data: AutodialerAnalyticsResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selectedCampaignId: number | null;
  onSelectCampaign: (id: number | null) => void;
}

const DISP_COLORS: Record<string, string> = {
  interested: "#10B981",
  converted: "#06B6D4",
  callback_requested: "#3B82F6",
  not_interested: "#F59E0B",
  do_not_call: "#F43F5E",
  other: "#8B5CF6",
};

const DISP_SENTIMENT: Record<string, { label: string; badgeClass: string }> = {
  interested: { label: "High Intent", badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  converted: { label: "Won / Sale", badgeClass: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20" },
  callback_requested: { label: "Follow-up", badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  not_interested: { label: "Negative", badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  do_not_call: { label: "DNC", badgeClass: "bg-rose-500/10 text-rose-400 border-rose-500/20" },
};

const TELECOM_COLORS: Record<string, string> = {
  switched_off: "#F43F5E",
  busy: "#F59E0B",
  not_answered: "#64748B",
  voicemail: "#8B5CF6",
  connected_short: "#EAB308",
  invalid_number: "#EF4444",
  wrong_number: "#EC4899",
  other: "#475569",
};

const TELECOM_TIPS: Record<string, string> = {
  switched_off: "Retry in 3-4 hours",
  busy: "Retry in 30 minutes",
  not_answered: "Next-shift retry",
  invalid_number: "Flag for CRM review",
  voicemail: "Drop voice message",
};

export function AutodialerAnalyticsView({
  data,
  loading,
  error,
  onRetry,
  selectedCampaignId,
  onSelectCampaign,
}: AutodialerAnalyticsViewProps) {
  // Chart Metric / View toggles
  const [dailyView, setDailyView] = useState<"composed" | "stacked" | "rate">("composed");
  const [dispView, setDispView] = useState<"list" | "donut">("list");
  const [hourlyView, setHourlyView] = useState<"rate" | "volume">("rate");

  const cards = data?.cards;
  const graphs = data?.graphs;
  const campaigns = data?.available_campaigns || [];

  const selectedCampaign = campaigns.find((c) => c.id === selectedCampaignId) || null;

  const campaignOptions: FilterOption[] = [
    { id: null, label: "All Campaigns" },
    ...campaigns
      .filter((c) => c.status?.toLowerCase() !== "deleted")
      .map((c) => ({
        id: c.id,
        label: c.name,
        subtitle: c.status.toUpperCase(),
      })),
  ];

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        {/* Campaign Bar Skeleton */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 h-16 flex items-center justify-between">
          <div className="h-4 bg-slate-800 rounded w-1/4"></div>
          <div className="h-8 bg-slate-800 rounded w-48"></div>
        </div>

        {/* 5 KPI Cards Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 h-32 flex flex-col justify-between"
            >
              <div className="h-4 bg-slate-800 rounded w-1/3"></div>
              <div className="h-7 bg-slate-800 rounded w-2/3"></div>
              <div className="h-3 bg-slate-800 rounded w-1/2"></div>
            </div>
          ))}
        </div>

        {/* 4 Charts Grid Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 h-80 flex items-center justify-center"
            >
              <span className="text-xs text-slate-500 font-medium">Loading autodialer analytics...</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-8 bg-[#080E1E] border border-red-500/20 rounded-2xl text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
        <h3 className="text-base font-bold text-slate-200">Failed to load Auto Dialing analytics</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">{error}</p>
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const dailyTrend = graphs?.daily_trend || [];
  const dispositions = graphs?.dispositions_breakdown || [];
  const telecomReasons = graphs?.telecom_drop_reasons || [];
  const hourlyData = graphs?.best_time_to_call || [];

  const sparklineTotalCalls = dailyTrend.map((d) => d.total_calls);
  const sparklineConnected = dailyTrend.map((d) => d.connected);

  const totalDispositionsCount = dispositions.reduce((acc, d) => acc + d.count, 0);
  const totalTelecomDrops = telecomReasons.reduce((acc, r) => acc + r.count, 0);
  const topDropReason = telecomReasons.length
    ? [...telecomReasons].sort((a, b) => b.percentage - a.percentage)[0]
    : null;

  const peakHour = hourlyData.length
    ? [...hourlyData].sort((a, b) => b.connect_rate_pct - a.connect_rate_pct)[0]
    : null;

  const isZeroCalls = cards && cards.total_calls === 0;

  return (
    <div className="space-y-6">
      {/* Campaign Selector & Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#080E1E] border border-slate-800/90 rounded-2xl px-5 py-3.5 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4 text-blue-400 animate-pulse" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold text-white tracking-tight">Auto Dialing Analytics</h4>
              {selectedCampaign ? (
                <div className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[11px] font-semibold">
                  <Target className="w-3 h-3 text-blue-400" />
                  <span>{selectedCampaign.name}</span>
                  <span className="text-slate-400 text-[10px]">({selectedCampaign.status.toUpperCase()})</span>
                  <button
                    onClick={() => onSelectCampaign(null)}
                    title="Clear campaign filter"
                    className="ml-1 text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-slate-800/60 border border-slate-700/50 text-slate-400 text-[10px] font-medium">
                  All Campaigns
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Live campaign connectivity, talk duration, dispositions, and telecom drop analysis.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2.5 self-start sm:self-auto">
          <FilterDropdownPopover
            defaultLabel="All Campaigns"
            options={campaignOptions}
            selectedId={selectedCampaignId}
            onSelect={onSelectCampaign}
          />

          <button
            onClick={onRetry}
            title="Refresh autodialer analytics"
            className="p-2.5 rounded-xl border border-slate-800 bg-[#0B1324] hover:bg-slate-800/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
          </button>
        </div>
      </div>

      {/* Page-level Zero State if no calls dialed */}
      {isZeroCalls && !loading && (
        <div className="p-8 bg-[#080E1E] border border-slate-800 rounded-2xl text-center space-y-2">
          <PhoneOff className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-base font-bold text-slate-200">No autodialer calls logged for this period</h3>
          <p className="text-xs text-slate-400">Try changing your date range, employee selection, or campaign filter.</p>
        </div>
      )}

      {/* 5 KPI Summary Cards Grid - Synchronized with Sync Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Total Calls Dialed */}
        <KpiCard
          title="Total Calls Dialed"
          value={formatNumber(cards?.total_calls || 0)}
          deltaPct={null}
          secondaryText={`${cards?.connect_rate_pct || 0}% overall connect rate`}
          icon={Phone}
          colorScheme="blue"
          seriesData={sparklineTotalCalls}
          loading={loading}
        />

        {/* Card 2: Connected Calls */}
        <KpiCard
          title="Connected Calls"
          value={formatNumber(cards?.connected_calls || 0)}
          deltaPct={null}
          secondaryText={`${cards?.connect_rate_pct || 0}% connected (${formatNumber(cards?.connected_calls || 0)} / ${formatNumber(cards?.total_calls || 0)})`}
          icon={PhoneCall}
          colorScheme="green"
          seriesData={sparklineConnected}
          loading={loading}
        />

        {/* Card 3: Total Talk Time */}
        <KpiCard
          title="Total Talk Time"
          value={formatDuration(cards?.total_talk_time_seconds || 0)}
          deltaPct={null}
          secondaryText={`Avg ${formatDuration(cards?.avg_talk_time_seconds || 0, "mmss")} duration per call`}
          icon={Clock}
          colorScheme="purple"
          loading={loading}
        />

        {/* Card 4: Positive Outcomes */}
        <KpiCard
          title="Positive Outcomes"
          value={formatNumber(cards?.positive_dispositions || 0)}
          deltaPct={null}
          secondaryText={`${cards?.conversion_rate_pct || 0}% conversion / interest rate`}
          icon={CheckCircle2}
          colorScheme="amber"
          loading={loading}
        />

        {/* Card 5: Leads Pipeline Contacted */}
        <KpiCard
          title="Leads Pipeline"
          value={`${formatNumber(cards?.leads_completed || 0)} / ${formatNumber(cards?.leads_total || 0)}`}
          deltaPct={null}
          secondaryText={`${formatNumber(cards?.leads_retry_pending || 0)} pending in retry queue`}
          icon={Users}
          colorScheme="cyan"
          loading={loading}
        />
      </div>

      {/* 4 Interactive Analytics Charts (2x2 Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Graph 1: Daily Calling Volume & Connect Trend */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2 tracking-tight">
                <TrendingUp className="w-4 h-4 text-blue-400" />
                <span>Daily Calling Volume & Connect Trend</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Outbound call volume split by connected vs unanswered attempts
              </p>
            </div>

            {/* View Mode Toggle Pill */}
            <div className="bg-[#0B1324] p-1 rounded-xl border border-slate-800/90 inline-flex items-center space-x-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setDailyView("composed")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  dailyView === "composed" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Dual View
              </button>
              <button
                type="button"
                onClick={() => setDailyView("stacked")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  dailyView === "stacked" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Volume
              </button>
              <button
                type="button"
                onClick={() => setDailyView("rate")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  dailyView === "rate" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Connect %
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            {dailyTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No daily call logs recorded in this period
              </div>
            ) : dailyView === "rate" ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rateGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="date"
                    stroke="#64748B"
                    fontSize={11}
                    tickFormatter={(v) => {
                      try {
                        const parts = v.split("-");
                        return `${parts[1]}/${parts[2]}`;
                      } catch {
                        return v;
                      }
                    }}
                  />
                  <YAxis stroke="#64748B" fontSize={11} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#1E293B",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F8FAFC",
                    }}
                    formatter={(val: any) => [`${val}%`, "Connect Rate"]}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="connect_rate_pct"
                    name="Connect Rate %"
                    stroke="#06B6D4"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#rateGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : dailyView === "stacked" ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="date"
                    stroke="#64748B"
                    fontSize={11}
                    tickFormatter={(v) => {
                      try {
                        const parts = v.split("-");
                        return `${parts[1]}/${parts[2]}`;
                      } catch {
                        return v;
                      }
                    }}
                  />
                  <YAxis stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#1E293B",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F8FAFC",
                    }}
                    formatter={(value: any, name: any) => [
                      formatNumber(Number(value)),
                      name === "connected" ? "Connected Calls" : "Unanswered / Failed",
                    ]}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: "12px", fontSize: "11px" }}
                  />
                  <Bar dataKey="connected" name="Connected" fill="#10B981" stackId="a" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="not_connected" name="Unanswered / Drop" fill="#334155" stackId="a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="date"
                    stroke="#64748B"
                    fontSize={11}
                    tickFormatter={(v) => {
                      try {
                        const parts = v.split("-");
                        return `${parts[1]}/${parts[2]}`;
                      } catch {
                        return v;
                      }
                    }}
                  />
                  <YAxis yAxisId="left" stroke="#64748B" fontSize={11} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#06B6D4"
                    fontSize={11}
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#1E293B",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F8FAFC",
                    }}
                    formatter={(value: any, name: any) => {
                      if (name === "Connect Rate %") return [`${value}%`, name];
                      return [formatNumber(Number(value)), name === "connected" ? "Connected" : "Unanswered"];
                    }}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: "12px", fontSize: "11px" }}
                  />
                  <Bar yAxisId="left" dataKey="connected" name="Connected" fill="#10B981" stackId="a" radius={[0, 0, 4, 4]} />
                  <Bar yAxisId="left" dataKey="not_connected" name="Unanswered" fill="#334155" stackId="a" radius={[4, 4, 0, 0]} />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="connect_rate_pct"
                    name="Connect Rate %"
                    stroke="#06B6D4"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#06B6D4" }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Graph 2: Sales Dispositions Distribution */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2 tracking-tight">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Sales Dispositions Distribution</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Proportion of lead dispositions submitted by calling agents
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {formatNumber(totalDispositionsCount)} Logged
              </span>

              {/* View Toggle */}
              <div className="bg-[#0B1324] p-1 rounded-xl border border-slate-800/90 inline-flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setDispView("list")}
                  className={`p-1 rounded-lg text-xs transition-all cursor-pointer ${
                    dispView === "list" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                  }`}
                  title="List & Progress view"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDispView("donut")}
                  className={`p-1 rounded-lg text-xs transition-all cursor-pointer ${
                    dispView === "donut" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                  }`}
                  title="Donut Chart view"
                >
                  <PieIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="h-72 w-full flex flex-col justify-center overflow-y-auto pr-1">
            {dispositions.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No dispositions logged yet for this filter range
              </div>
            ) : dispView === "donut" ? (
              <div className="h-full w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B1324",
                        borderColor: "#1E293B",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "#F8FAFC",
                      }}
                      formatter={(value: any, name: any) => [`${formatNumber(Number(value))} (${((Number(value) / (totalDispositionsCount || 1)) * 100).toFixed(1)}%)`, name]}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      wrapperStyle={{ fontSize: "11px", color: "#94A3B8" }}
                    />
                    <Pie
                      data={dispositions}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="45%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {dispositions.map((entry) => (
                        <Cell
                          key={`disp-cell-${entry.disposition}`}
                          fill={DISP_COLORS[entry.disposition] || "#3B82F6"}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="space-y-3">
                {dispositions.map((item) => {
                  const color = DISP_COLORS[item.disposition] || "#3B82F6";
                  const sentiment = DISP_SENTIMENT[item.disposition] || {
                    label: "Outcome",
                    badgeClass: "bg-slate-800 text-slate-300 border-slate-700",
                  };
                  return (
                    <div key={item.disposition} className="space-y-1 group">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                          <span className="text-slate-200 font-semibold">{item.label}</span>
                          <span
                            className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${sentiment.badgeClass}`}
                          >
                            {sentiment.label}
                          </span>
                        </div>
                        <span className="text-slate-400 font-mono text-[11px]">
                          <strong className="text-white font-semibold">{formatNumber(item.count)}</strong> (
                          {item.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800/80 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500 group-hover:brightness-125"
                          style={{
                            width: `${Math.min(100, Math.max(3, item.percentage))}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Graph 3: Telecom Drop & Unreachable Reasons */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2 tracking-tight">
                <PhoneOff className="w-4 h-4 text-amber-400" />
                <span>Telecom Drop & Unreachable Reasons</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Diagnostic breakdown of why outgoing calls failed to connect
              </p>
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 self-start sm:self-auto">
              {formatNumber(totalTelecomDrops)} Total Drops
            </span>
          </div>

          <div className="h-72 w-full flex flex-col justify-between overflow-y-auto pr-1">
            {telecomReasons.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No telecom call drops recorded in this period
              </div>
            ) : (
              <div className="space-y-3.5">
                {telecomReasons.map((item) => {
                  const color = TELECOM_COLORS[item.reason] || "#F59E0B";
                  const tip = TELECOM_TIPS[item.reason] || "Retry later";
                  return (
                    <div key={item.reason} className="space-y-1 group">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                          <span className="text-slate-200 font-semibold">{item.label}</span>
                          <span className="text-[9px] text-slate-400 bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700/60 font-mono">
                            {tip}
                          </span>
                        </div>
                        <span className="text-slate-400 font-mono text-[11px]">
                          <strong className="text-white font-semibold">{formatNumber(item.count)}</strong> (
                          {item.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800/80 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500 group-hover:brightness-125"
                          style={{
                            width: `${Math.min(100, Math.max(3, item.percentage))}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Diagnostic Insight Note */}
            {topDropReason && (
              <div className="mt-3 p-2.5 rounded-xl bg-[#0B1324] border border-slate-800 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">
                  Top reason: <strong className="text-white font-semibold">{topDropReason.label}</strong> ({topDropReason.percentage}%)
                </span>
                <span className="text-cyan-400 flex items-center space-x-1 font-medium">
                  <span>Recycle in Autodialer Settings</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Graph 4: Best Time to Call / Hourly Connect Heatmap */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2 tracking-tight">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>Best Time to Call (Hourly Connect Rate)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Hourly connectivity % across business hours to optimize agent schedules
              </p>
            </div>

            <div className="flex items-center space-x-2 self-start sm:self-auto">
              {peakHour && peakHour.connect_rate_pct > 0 && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  Peak: {peakHour.hour} ({peakHour.connect_rate_pct}%)
                </span>
              )}

              {/* View Toggle */}
              <div className="bg-[#0B1324] p-1 rounded-xl border border-slate-800/90 inline-flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setHourlyView("rate")}
                  className={`px-2 py-0.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    hourlyView === "rate" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Rate %
                </button>
                <button
                  type="button"
                  onClick={() => setHourlyView("volume")}
                  className={`px-2 py-0.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    hourlyView === "volume" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Calls
                </button>
              </div>
            </div>
          </div>

          <div className="h-72 w-full">
            {hourlyData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No hourly calling distribution recorded
              </div>
            ) : hourlyView === "volume" ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="hour" stroke="#64748B" fontSize={10} />
                  <YAxis stroke="#64748B" fontSize={10} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#1E293B",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F8FAFC",
                    }}
                    formatter={(val: any, name: any) => [
                      formatNumber(Number(val)),
                      name === "connected" ? "Connected Calls" : "Total Outbound Calls",
                    ]}
                    labelFormatter={(label) => `Time Window: ${label}`}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: "12px", fontSize: "11px" }}
                  />
                  <Bar dataKey="connected" name="Connected" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="total_calls" name="Total Calls Dialed" fill="#334155" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="hour" stroke="#64748B" fontSize={10} />
                  <YAxis stroke="#64748B" fontSize={10} tickFormatter={(v) => `${v}%`} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#1E293B",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F8FAFC",
                    }}
                    formatter={(value: any, name: any, item: any) => [
                      `${value}% Connect Rate (${item.payload.connected} / ${item.payload.total_calls} calls)`,
                      "Connect Rate",
                    ]}
                    labelFormatter={(label) => `Time Window: ${label}`}
                  />
                  <Bar dataKey="connect_rate_pct" name="Connect Rate %" radius={[4, 4, 0, 0]}>
                    {hourlyData.map((entry, index) => {
                      const isHigh = entry.connect_rate_pct >= 70;
                      const isMedium = entry.connect_rate_pct >= 60;
                      return (
                        <Cell
                          key={`hourly-cell-${index}`}
                          fill={isHigh ? "#06B6D4" : isMedium ? "#3B82F6" : "#334155"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
