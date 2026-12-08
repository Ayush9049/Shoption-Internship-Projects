"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  fetchWhatsAppAnalyticsSummary,
  WhatsAppAnalyticsSummary,
  DeliveryMetrics,
  formatIndianDateTime,
} from "@/lib/whatsappApi";
import {
  Send,
  Sparkles,
  Trophy,
  Filter,
  Eye,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  RefreshCcw,
  Users,
  Calendar,
  X,
  ChevronDown,
  Check,
} from "lucide-react";
import toast from "react-hot-toast";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";

/**
 * Safely converts an ISO/SQL/UTC datetime string to YYYY-MM-DD in Asia/Kolkata timezone.
 */
function getISTDateString(val: string | number | Date | null | undefined): string {
  if (!val) return '';
  try {
    let s = String(val).trim();
    if (!/[Zz]$/.test(s) && !/[+-]\d{2}:?\d{2}$/.test(s)) {
      s = s.replace(' ', 'T') + 'Z';
    }
    const d = new Date(s);
    if (isNaN(d.getTime())) {
      return String(val).slice(0, 10);
    }
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(d);
  } catch {
    return String(val).slice(0, 10);
  }
}

export function WhatsAppDashboardView() {
  const [data, setData] = useState<WhatsAppAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Date Filter State
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Filter by selected template
  const [selectedTemplate, setSelectedTemplate] = useState<string>("all");
  const [templateDropOpen, setTemplateDropOpen] = useState(false);
  const templateDropRef = useRef<HTMLDivElement>(null);

  const loadData = async (isManual = false, start = startDate, end = endDate) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const summary = await fetchWhatsAppAnalyticsSummary(start || undefined, end || undefined);
      setData(summary);
      if (isManual) {
        toast.success("Dashboard metrics refreshed");
      }
    } catch (err: any) {
      console.error("Failed to load WhatsApp dashboard intelligence:", err);
      setError(err.message || "Failed to load WhatsApp delivery intelligence");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false, startDate, endDate);
    const interval = setInterval(() => loadData(false, startDate, endDate), 30000);
    return () => clearInterval(interval);
  }, [startDate, endDate]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (templateDropRef.current && !templateDropRef.current.contains(e.target as Node)) {
        setTemplateDropOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter recent activity logs client-side as well for instant responsiveness
  const filteredRecentActivity = useMemo(() => {
    if (!data?.recent_activity) return [];
    if (!startDate && !endDate) return data.recent_activity;

    return data.recent_activity.filter((act) => {
      if (!act.launch_time) return true;
      const actDate = getISTDateString(act.launch_time);
      if (startDate && actDate && actDate < startDate) return false;
      if (endDate && actDate && actDate > endDate) return false;
      return true;
    });
  }, [data?.recent_activity, startDate, endDate]);

  // Compute active metrics based on selected template filter
  const currentMetrics: DeliveryMetrics = useMemo(() => {
    if (!data) {
      return {
        broadcasted: 0,
        delivered: 0,
        delivered_pct: 0,
        read: 0,
        read_pct: 0,
        sent: 0,
        sent_pct: 0,
        failed: 0,
        failed_pct: 0,
      };
    }

    if (selectedTemplate === "all") {
      return data.global_metrics;
    }

    const matched = data.templates.find((t) => t.template_name === selectedTemplate);
    if (!matched) {
      return {
        broadcasted: 0,
        delivered: 0,
        delivered_pct: 0,
        read: 0,
        read_pct: 0,
        sent: 0,
        sent_pct: 0,
        failed: 0,
        failed_pct: 0,
      };
    }

    return {
      broadcasted: matched.total,
      delivered: matched.delivered,
      delivered_pct: matched.delivered_pct,
      read: matched.read,
      read_pct: matched.read_pct,
      sent: matched.sent,
      sent_pct: matched.sent_pct,
      failed: matched.failed,
      failed_pct: matched.failed_pct,
    };
  }, [data, selectedTemplate]);

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-between text-xs">
          <span>{error}</span>
          <button onClick={() => loadData(true)} className="underline font-bold hover:text-rose-300 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Campaigns Delivery Intelligence Section */}
      <div className="relative z-40 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 shadow-xl backdrop-blur-md space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">Campaigns Delivery Intelligence</h3>
            <p className="text-xs text-slate-400 mt-0.5">Real-time status metrics synced directly from WhatsApp logs</p>
          </div>

          {/* Template Filter Dropdown */}
          <div className="relative self-start sm:self-center" ref={templateDropRef}>
            <button
              type="button"
              onClick={() => setTemplateDropOpen(!templateDropOpen)}
              className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                selectedTemplate !== "all"
                  ? "bg-[#11203B] text-blue-300 border-blue-500/40"
                  : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
              }`}
            >
              <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate max-w-[160px]">
                {selectedTemplate === "all"
                  ? "All Templates"
                  : selectedTemplate.replace(/_/g, " ")}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${templateDropOpen ? "rotate-180" : ""}`} />
            </button>
            {templateDropOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="max-h-60 overflow-y-auto space-y-0.5">
                  <button
                    type="button"
                    onClick={() => { setSelectedTemplate("all"); setTemplateDropOpen(false); }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      selectedTemplate === "all" ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"
                    }`}
                  >
                    <span>All Templates</span>
                    {selectedTemplate === "all" && <Check className="w-3.5 h-3.5" />}
                  </button>
                  {data?.templates.map((t) => {
                    const isSelected = selectedTemplate === t.template_name;
                    return (
                      <button
                        key={t.template_name}
                        type="button"
                        onClick={() => { setSelectedTemplate(t.template_name); setTemplateDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                          isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"
                        }`}
                      >
                        <span className="truncate">{t.template_name.replace(/_/g, " ")}</span>
                        <span className={`text-[10px] ml-1 shrink-0 ${isSelected ? "text-blue-200" : "text-slate-500"}`}>({t.total})</span>
                        {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 5 Delivery Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Total Broadcasted Card */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 flex flex-col justify-between hover:border-slate-700 transition-all">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Total Broadcasted</span>
              <Send className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-white font-mono">
                {loading ? "..." : currentMetrics.broadcasted.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-500 font-medium">messages</span>
            </div>
          </div>

          {/* Delivered Card */}
          <div className="p-4 rounded-2xl bg-cyan-950/20 border border-cyan-800/30 flex flex-col justify-between hover:border-cyan-700/50 transition-all">
            <div className="flex items-center justify-between text-cyan-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Delivered</span>
              <CheckCircle2 className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-cyan-300 font-mono">
                {loading ? "..." : currentMetrics.delivered.toLocaleString()}
              </span>
              <span className="text-xs font-bold text-cyan-400 px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/20">
                {currentMetrics.delivered_pct}%
              </span>
            </div>
          </div>

          {/* Read Status Card */}
          <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-800/30 flex flex-col justify-between hover:border-emerald-700/50 transition-all">
            <div className="flex items-center justify-between text-emerald-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Read Status</span>
              <Eye className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-emerald-300 font-mono">
                {loading ? "..." : currentMetrics.read.toLocaleString()}
              </span>
              <span className="text-xs font-bold text-emerald-400 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">
                {currentMetrics.read_pct}%
              </span>
            </div>
          </div>

          {/* Pending / Sent Card */}
          <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-800/30 flex flex-col justify-between hover:border-amber-700/50 transition-all">
            <div className="flex items-center justify-between text-amber-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Pending / Sent</span>
              <Clock className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-amber-300 font-mono">
                {loading ? "..." : currentMetrics.sent.toLocaleString()}
              </span>
              <span className="text-xs font-bold text-amber-400 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20">
                {currentMetrics.sent_pct}%
              </span>
            </div>
          </div>

          {/* Failed Card */}
          <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-800/30 flex flex-col justify-between hover:border-rose-700/50 transition-all">
            <div className="flex items-center justify-between text-rose-400">
              <span className="text-[10px] font-bold uppercase tracking-wider">Failed</span>
              <AlertTriangle className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-rose-300 font-mono">
                {loading ? "..." : currentMetrics.failed.toLocaleString()}
              </span>
              <span className="text-xs font-bold text-rose-400 px-2 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/20">
                {currentMetrics.failed_pct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Two-Column Activity & Ranking Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Recent Activity Log */}
        <div className="lg:col-span-8 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 shadow-xl backdrop-blur-md space-y-4 relative z-50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">Recent Activity Log</h3>
              <p className="text-xs text-slate-400 mt-0.5">Most recent WhatsApp template broadcasts</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Themed Custom Date Range Filter */}
              <ThemedDateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => {
                  setStartDate(start);
                  setEndDate(end);
                }}
                placeholder="Filter by date..."
                align="right"
              />

              <Link
                href="/whatsapp/history"
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors shrink-0"
              >
                <span>View queue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-3">Template</th>
                  <th className="py-3 px-3">Recipients</th>
                  <th className="py-3 px-3">Sender</th>
                  <th className="py-3 px-3">Launch Time</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Loading recent activities...
                    </td>
                  </tr>
                ) : !filteredRecentActivity.length ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      {startDate || endDate
                        ? 'No broadcast activity recorded for selected date range.'
                        : 'No recent broadcast activity recorded.'}
                    </td>
                  </tr>
                ) : (
                  filteredRecentActivity.map((act) => (
                    <tr key={act.campaign_id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-3 font-semibold text-white">
                        {act.template_name.replace(/_/g, " ")}
                      </td>
                      <td className="py-3.5 px-3 text-slate-300">
                        <span className="font-mono">{act.recipients_count}</span> contacts
                      </td>
                      <td className="py-3.5 px-3 text-slate-400 truncate max-w-[140px]" title={act.sender_name}>
                        {act.sender_name}
                      </td>
                      <td className="py-3.5 px-3 text-slate-400 whitespace-nowrap">
                        {act.launch_time ? formatIndianDateTime(act.launch_time) : "-"}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            act.status.toLowerCase() === "completed"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : act.status.toLowerCase() === "scheduled"
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                              : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                          }`}
                        >
                          {act.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Top Campaigns */}
        <div className="lg:col-span-4 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 shadow-xl backdrop-blur-md space-y-4 flex flex-col justify-between relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <Trophy className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">Top Campaigns</h3>
                <p className="text-[11px] text-slate-400">Ranked by recipient read and open percentage</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {loading ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  Calculating performance...
                </div>
              ) : !data?.top_campaigns.length ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  No completed campaigns to rank yet.
                </div>
              ) : (
                data.top_campaigns.map((camp, idx) => (
                  <div
                    key={camp.campaign_id}
                    className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-amber-400 font-mono">
                          #{idx + 1}
                        </span>
                        <h4 className="text-xs font-bold text-white truncate">
                          {camp.template_name.replace(/_/g, " ")}
                        </h4>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Total contacts: <span className="font-mono text-slate-300">{camp.total_count}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono">
                        {camp.read_rate}%
                      </span>
                      <span className="block text-[9px] text-slate-500 mt-0.5">Read rate</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-cyan-400" />
              Templates active: <strong className="text-slate-200">{data?.templates.length || 0}</strong>
            </span>
            <Link href="/whatsapp/templates" className="text-cyan-400 hover:text-cyan-300 font-semibold">
              Manage templates
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

