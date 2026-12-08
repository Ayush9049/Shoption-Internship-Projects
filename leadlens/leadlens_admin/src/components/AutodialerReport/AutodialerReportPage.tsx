"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Phone,
  PhoneCall,
  XCircle,
  Users,
  Clock,
  Coffee,
  Eye,
  Calendar,
  ChevronDown,
  RotateCcw,
  Download,
  ArrowRight,
  X,
  Check,
  Activity,
  Layers,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Loader2,
  FileSpreadsheet,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  AutodialerReportResponse,
  AutodialerReportQueryParams,
  RecentSessionItem,
} from "@/types/autodialer-report";
import {
  getAutodialerOverviewReport,
  exportAutodialerReportCsv,
} from "@/lib/autodialer-report-api";
import { useSession } from "@/lib/session";
import { getTodayIST, subtractDaysIST, formatISTDate } from "@/lib/date-utils";
import { useSearchParams } from "next/navigation";
import { WarriorPerformanceView } from "./WarriorPerformanceView";
import SessionsPausesView from "./SessionsPausesView";
import { LeadOutcomesView } from "./LeadOutcomesView";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";
import { AutodialerCallsDrilldownModal } from "./AutodialerCallsDrilldownModal";
import { AutodialerWarriorsDrilldownModal } from "./AutodialerWarriorsDrilldownModal";
import type { AutodialerCallsDrilldownCategory, AutodialerWarriorsDrilldownStatus } from "@/types/autodialer-drilldown";

type ReportTab = "overview" | "warrior_performance" | "sessions_pauses" | "lead_outcomes";

interface AutodialerReportPageProps {
  initialTab?: ReportTab;
}

export function AutodialerReportPage({ initialTab = "overview" }: AutodialerReportPageProps) {
  const { addToast } = useSession();
  const searchParams = useSearchParams();
  const rawTabParam = searchParams?.get("tab");
  const validTabs: ReportTab[] = ["overview", "warrior_performance", "sessions_pauses", "lead_outcomes"];
  const tabParam = validTabs.includes(rawTabParam as ReportTab) ? (rawTabParam as ReportTab) : null;

  // Tab state
  const [activeTab, setActiveTab] = useState<ReportTab>(tabParam || initialTab);

  useEffect(() => {
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Date Range state
  const todayStr = getTodayIST();
  const sevenDaysAgoStr = subtractDaysIST(todayStr, 6);
  const [dateRange, setDateRange] = useState<{
    preset: "today" | "yesterday" | "7d" | "30d" | "custom";
    from: string;
    to: string;
    label: string;
  }>({
    preset: "7d",
    from: sevenDaysAgoStr,
    to: todayStr,
    label: `${formatISTDate(sevenDaysAgoStr)} - ${formatISTDate(todayStr)}`,
  });
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState(sevenDaysAgoStr);
  const [customTo, setCustomTo] = useState(todayStr);

  // Staged filter dropdown states
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [selectedDesignationId, setSelectedDesignationId] = useState<number | null>(null);

  // Dropdown open states
  const [isCampaignDropdownOpen, setIsCampaignDropdownOpen] = useState(false);
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
  const [isDesignationDropdownOpen, setIsDesignationDropdownOpen] = useState(false);

  // Main data & loading state
  const [data, setData] = useState<AutodialerReportResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Modal state for session details
  const [activeSession, setActiveSession] = useState<RecentSessionItem | null>(null);

  // Drilldown modal state for overview cards
  type OverviewDrilldown =
    | { kind: "calls"; category: AutodialerCallsDrilldownCategory }
    | { kind: "warriors"; status: AutodialerWarriorsDrilldownStatus }
    | null;
  const [overviewDrilldown, setOverviewDrilldown] = useState<OverviewDrilldown>(null);

  // Refs for click outside
  const datePickerRef = useRef<HTMLDivElement>(null);
  const campaignRef = useRef<HTMLDivElement>(null);
  const employeeRef = useRef<HTMLDivElement>(null);
  const designationRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setIsDatePickerOpen(false);
      }
      if (campaignRef.current && !campaignRef.current.contains(e.target as Node)) {
        setIsCampaignDropdownOpen(false);
      }
      if (employeeRef.current && !employeeRef.current.contains(e.target as Node)) {
        setIsEmployeeDropdownOpen(false);
      }
      if (designationRef.current && !designationRef.current.contains(e.target as Node)) {
        setIsDesignationDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch report data
  const fetchReport = useCallback(
    async (
      overrideParams?: Partial<AutodialerReportQueryParams>
    ) => {
      setLoading(true);
      try {
        const params: AutodialerReportQueryParams = {
          from: overrideParams?.from !== undefined ? overrideParams.from : dateRange.from,
          to: overrideParams?.to !== undefined ? overrideParams.to : dateRange.to,
          range: overrideParams?.range !== undefined ? overrideParams.range : dateRange.preset,
          campaign_id: overrideParams?.campaign_id !== undefined ? overrideParams.campaign_id : selectedCampaignId,
          employee_id: overrideParams?.employee_id !== undefined ? overrideParams.employee_id : selectedEmployeeId,
          designation_id: overrideParams?.designation_id !== undefined ? overrideParams.designation_id : selectedDesignationId,
        };
        const res = await getAutodialerOverviewReport(params);
        setData(res);
      } catch (err) {
        console.error("Error fetching autodialer report:", err);
        addToast("Failed to load Auto Dialer report data.", "error");
      } finally {
        setLoading(false);
      }
    },
    [dateRange, selectedCampaignId, selectedEmployeeId, selectedDesignationId, addToast]
  );

  // Initial load
  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Date Preset Handler
  const handleSelectPreset = (preset: "today" | "yesterday" | "7d" | "30d") => {
    let from = todayStr;
    let to = todayStr;
    let label = "";

    if (preset === "today") {
      from = todayStr;
      to = todayStr;
      label = `${formatISTDate(from)} - ${formatISTDate(to)}`;
    } else if (preset === "yesterday") {
      from = subtractDaysIST(todayStr, 1);
      to = from;
      label = `${formatISTDate(from)} - ${formatISTDate(to)}`;
    } else if (preset === "7d") {
      from = subtractDaysIST(todayStr, 6);
      to = todayStr;
      label = `${formatISTDate(from)} - ${formatISTDate(to)}`;
    } else if (preset === "30d") {
      from = subtractDaysIST(todayStr, 29);
      to = todayStr;
      label = `${formatISTDate(from)} - ${formatISTDate(to)}`;
    }

    const nextRange = { preset, from, to, label };
    setDateRange(nextRange);
    setIsDatePickerOpen(false);
    fetchReport({ from, to, range: preset });
  };

  const handleApplyCustomDate = () => {
    if (!customFrom || !customTo) return;
    if (customFrom > customTo) {
      addToast("Start date cannot be after end date.", "warning");
      return;
    }
    const label = `${formatISTDate(customFrom)} - ${formatISTDate(customTo)}`;
    const nextRange = { preset: "custom" as const, from: customFrom, to: customTo, label };
    setDateRange(nextRange);
    setIsDatePickerOpen(false);
    fetchReport({ from: customFrom, to: customTo, range: "custom" });
  };

  // Reset Filters Handler
  const handleResetFilters = () => {
    setSelectedCampaignId(null);
    setSelectedEmployeeId(null);
    setSelectedDesignationId(null);
    const resetRange = {
      preset: "today" as const,
      from: todayStr,
      to: todayStr,
      label: `${formatISTDate(todayStr)} - ${formatISTDate(todayStr)}`,
    };
    setDateRange(resetRange);
    fetchReport({
      from: todayStr,
      to: todayStr,
      range: "today",
      campaign_id: null,
      employee_id: null,
      designation_id: null,
    });
    addToast("Filters reset to defaults.", "info");
  };

  // Apply Filters Handler
  const handleApplyFilters = () => {
    fetchReport();
    addToast("Filters applied.", "success");
  };

  // Export Report Handler
  const handleExport = () => {
    if (!data) return;
    setIsExporting(true);
    try {
      exportAutodialerReportCsv(data);
      addToast("Auto Dialer report exported successfully.", "success");
    } catch (err) {
      addToast("Failed to export report.", "error");
    } finally {
      setIsExporting(false);
    }
  };

  // These are only accessed inside {data && ...} blocks in the render, so non-null assertions are safe
  const cards = data?.cards!;
  const charts = data?.charts!;
  const outcomeDist = data?.charts?.outcome_distribution!;
  const topCampaigns = data?.top_campaigns ?? [];
  const topWarriors = data?.top_warriors ?? [];
  const recentSessions = data?.recent_sessions ?? [];
  const filters = data?.filters!;

  // Selected filter labels
  const selectedCampaignName =
    filters?.available_campaigns?.find((c) => c.id === selectedCampaignId)?.name ?? "All Campaigns";
  const selectedEmployeeName =
    filters?.available_employees?.find((e) => e.id === selectedEmployeeId)?.name ?? "All Employees";
  const selectedDesignationName =
    filters?.available_designations?.find((d) => d.id === selectedDesignationId)?.title ?? "All Designations";

  return (
    <div className="space-y-6 font-['Plus_Jakarta_Sans'] pb-12 animate-in fade-in duration-300">
      {/* ------------------------------------------------------------- */}
      {/* 1. Header with cyan tag, title & subtitle                     */}
      {/* ------------------------------------------------------------- */}
      {/* 2. Top Tabs Navigation & Date Range Picker                     */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        {/* Tabs */}
        <div className="inline-flex items-center space-x-1.5 bg-[#0B1324] p-1.5 rounded-2xl border border-slate-800/90 shadow-md">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "overview"
                ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("warrior_performance")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "warrior_performance"
                ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Warrior Performance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sessions_pauses")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "sessions_pauses"
                ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Sessions & Pauses
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("lead_outcomes")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "lead_outcomes"
                ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Lead Outcomes
          </button>
        </div>

        {/* Themed Date Range Picker */}
        <ThemedDateRangePicker
          startDate={dateRange.from}
          endDate={dateRange.to}
          onChange={(start, end) => {
            if (start && end) {
              const nextRange = {
                from: start,
                to: end,
                preset: "custom" as const,
                label: `${start} to ${end}`,
              };
              setDateRange(nextRange);
              fetchReport({ from: start, to: end, range: "custom" });
            } else {
              const nextRange = {
                from: "",
                to: "",
                preset: "custom" as const,
                label: "",
              };
              setDateRange(nextRange);
              fetchReport({ from: "", to: "", range: "" });
            }
          }}
          align="right"
        />
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. Tab Contents                                               */}
      {/* ------------------------------------------------------------- */}

      {/* TAB: Warrior Performance */}
      {activeTab === "warrior_performance" && (
        <WarriorPerformanceView dateRange={dateRange} />
      )}

      {/* TAB: Sessions & Pauses */}
      {activeTab === "sessions_pauses" && (
        <SessionsPausesView dateRange={dateRange} />
      )}

      {/* TAB: Lead Outcomes */}
      {activeTab === "lead_outcomes" && (
        <LeadOutcomesView dateRange={dateRange} />
      )}

      {/* TAB: Overview */}
      {activeTab === "overview" && (
        <>
          {/* Loading — shown only on initial load before data arrives */}
          {loading && !data && (
            <div className="flex items-center justify-center py-20 space-x-2">
              <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
              <span className="text-sm text-slate-400">Loading Auto Dialer Overview data…</span>
            </div>
          )}

          {/* Actual content — shown once data has loaded */}
          {data && (<>
          {/* Filter Bar (Campaign, Employee, Designation, Reset, Apply) */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Campaign Dropdown */}
          <div className="relative" ref={campaignRef}>
            <button
              type="button"
              onClick={() => setIsCampaignDropdownOpen(!isCampaignDropdownOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[150px]"
            >
              <span className="truncate">{selectedCampaignName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isCampaignDropdownOpen && (
              <div className="absolute left-0 mt-1.5 w-56 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCampaignId(null);
                    setIsCampaignDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                    selectedCampaignId === null ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                  }`}
                >
                  <span>All Campaigns</span>
                  {selectedCampaignId === null && <Check className="w-3.5 h-3.5" />}
                </button>
                {filters.available_campaigns.map((camp) => (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => {
                      setSelectedCampaignId(camp.id);
                      setIsCampaignDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedCampaignId === camp.id ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                    }`}
                  >
                    <span className="truncate">{camp.name}</span>
                    {selectedCampaignId === camp.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Employee Dropdown */}
          <div className="relative" ref={employeeRef}>
            <button
              type="button"
              onClick={() => setIsEmployeeDropdownOpen(!isEmployeeDropdownOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[150px]"
            >
              <span className="truncate">{selectedEmployeeName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isEmployeeDropdownOpen && (
              <div className="absolute left-0 mt-1.5 w-56 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEmployeeId(null);
                    setIsEmployeeDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                    selectedEmployeeId === null ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                  }`}
                >
                  <span>All Employees</span>
                  {selectedEmployeeId === null && <Check className="w-3.5 h-3.5" />}
                </button>
                {filters.available_employees.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      setSelectedEmployeeId(emp.id);
                      setIsEmployeeDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedEmployeeId === emp.id ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                    }`}
                  >
                    <div className="truncate">
                      <span>{emp.name}</span>
                      {emp.designation && <span className="text-[10px] text-slate-500 ml-1.5">({emp.designation})</span>}
                    </div>
                    {selectedEmployeeId === emp.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Designation Dropdown */}
          <div className="relative" ref={designationRef}>
            <button
              type="button"
              onClick={() => setIsDesignationDropdownOpen(!isDesignationDropdownOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[150px]"
            >
              <span className="truncate">{selectedDesignationName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isDesignationDropdownOpen && (
              <div className="absolute left-0 mt-1.5 w-56 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDesignationId(null);
                    setIsDesignationDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                    selectedDesignationId === null ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                  }`}
                >
                  <span>All Designations</span>
                  {selectedDesignationId === null && <Check className="w-3.5 h-3.5" />}
                </button>
                {filters.available_designations.map((desig) => (
                  <button
                    key={desig.id}
                    type="button"
                    onClick={() => {
                      setSelectedDesignationId(desig.id);
                      setIsDesignationDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedDesignationId === desig.id ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                    }`}
                  >
                    <span className="truncate">{desig.title}</span>
                    {selectedDesignationId === desig.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Action buttons: Reset, Apply, Export Report */}
        <div className="flex items-center space-x-3 shrink-0">
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer px-2 py-1"
          >
            Reset
          </button>

          <button
            type="button"
            onClick={handleApplyFilters}
            disabled={loading}
            className="px-5 py-2 bg-[#1D68FE] hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all cursor-pointer flex items-center space-x-1.5"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            <span>Apply</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer shadow-inner"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. 6 KPI Cards with % Deltas                                  */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Card 1: Total Call Attempts */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-blue-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setOverviewDrilldown({ kind: "calls", category: "all" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-blue-600/15 border border-blue-500/20 text-blue-400 flex items-center justify-center">
            <Phone className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.total_call_attempts.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">
              Total Call Attempts
            </div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>{cards.total_call_attempts.delta_formatted}</span>
          </div>
        </div>

        {/* Card 2: Connected Calls */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-emerald-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setOverviewDrilldown({ kind: "calls", category: "connected" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-emerald-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <PhoneCall className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.connected_calls.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">
              Connected Calls
            </div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>{cards.connected_calls.delta_formatted}</span>
          </div>
        </div>

        {/* Card 3: Unsuccessful Calls */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-red-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setOverviewDrilldown({ kind: "calls", category: "unsuccessful" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-red-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/20 text-red-400 flex items-center justify-center">
            <XCircle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.unsuccessful_calls.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">
              Unsuccessful Calls
            </div>
          </div>
          <div className="text-xs font-semibold text-red-400 flex items-center space-x-1">
            <span>{cards.unsuccessful_calls.delta_formatted}</span>
          </div>
        </div>

        {/* Card 4: Active Dialer Users */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-cyan-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setOverviewDrilldown({ kind: "warriors", status: "active" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.active_dialer_users.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">
              Active Dialer Users
            </div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>{cards.active_dialer_users.delta_formatted}</span>
          </div>
        </div>

        {/* Card 5: Total Dialing Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/20 text-purple-400 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.total_dialing_time.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">
              Total Dialing Time
            </div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>{cards.total_dialing_time.delta_formatted}</span>
          </div>
        </div>

        {/* Card 6: Total Paused Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/20 text-amber-400 flex items-center justify-center">
            <Coffee className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.total_paused_time.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">
              Total Paused Time
            </div>
          </div>
          <div className="text-xs font-semibold text-red-400 flex items-center space-x-1">
            <span>{cards.total_paused_time.delta_formatted}</span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. Three Charts Row                                           */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart 1: Call Outcome Distribution (Donut Chart) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white tracking-tight">
              Call Outcome Distribution
            </h2>
            <div className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0E1626] border border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              Total Calls
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 py-2">
            {/* Donut with center text */}
            <div className="w-44 h-44 relative shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={outcomeDist.items}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="count"
                  >
                    {outcomeDist.items.map((entry, index) => (
                      <Cell key={`outcome-cell-${index}`} fill={entry.color} stroke="#080E1E" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [val, "Calls"]}
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#334155",
                      borderRadius: "8px",
                      fontSize: "11px",
                      color: "#F8FAFC",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-lg font-extrabold text-white">
                  {outcomeDist.total_calls.toLocaleString("en-IN")}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Total Calls</span>
              </div>
            </div>

            {/* Outcome legend rows */}
            <div className="space-y-2 flex-1 w-full max-w-[200px]">
              {outcomeDist.items.map((item) => (
                <div key={item.key} className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-300 truncate">{item.label}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-right shrink-0">
                    <span className="text-white font-semibold">{item.count}</span>
                    <span className="text-[11px] text-slate-400 w-8 text-right">
                      {Math.round(item.percentage)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 2: Call Activity Trend (Bar Chart) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-white tracking-tight">
              Call Activity Trend
            </h2>
            <div className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0E1626] border border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              Call Attempts
            </div>
          </div>

          <div className="h-48 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.activity_trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="formatted_date" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0B1324",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "11px",
                    color: "#F8FAFC",
                  }}
                />
                <Bar dataKey="call_attempts" name="Call Attempts" fill="#1D68FE" radius={[4, 4, 0, 0]} />
                <Bar dataKey="connected_calls" name="Connected Calls" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-center space-x-4 pt-3 text-xs text-slate-400 border-t border-slate-800/60 mt-2">
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D68FE]" />
              <span>Call Attempts</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
              <span>Connected Calls</span>
            </div>
          </div>
        </div>

        {/* Chart 3: Dialing Time vs Pause Time (Bar Chart) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-white tracking-tight">
              Dialing Time vs Pause Time
            </h2>
            <div className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0E1626] border border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              Daily
            </div>
          </div>

          <div className="h-48 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.time_trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="formatted_date" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any, name: any, item: any) => {
                    if (name === "Dialing Time") return [item?.payload?.dialing_time_formatted || val, name];
                    return [item?.payload?.paused_time_formatted || val, name];
                  }}
                  contentStyle={{
                    backgroundColor: "#0B1324",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "11px",
                    color: "#F8FAFC",
                  }}
                />
                <Bar dataKey="dialing_time_seconds" name="Dialing Time" fill="#1D68FE" radius={[4, 4, 0, 0]} />
                <Bar dataKey="paused_time_seconds" name="Paused Time" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-center space-x-4 pt-3 text-xs text-slate-400 border-t border-slate-800/60 mt-2">
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D68FE]" />
              <span>Dialing Time</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              <span>Paused Time</span>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 6. Middle Tables: Top 5 Campaigns & Top 5 Warriors            */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Table 1: Top 5 Campaigns by Connected Calls */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-white tracking-tight">
              Top 5 Campaigns by Connected Calls
            </h2>
            <button
              type="button"
              onClick={() => addToast("Viewing all campaigns.", "info")}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center space-x-1 transition-colors cursor-pointer"
            >
              <span>View All</span>
              <span>&rarr;</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/90 text-slate-400 font-semibold text-[10px] uppercase tracking-wider">
                  <th className="py-2.5 pr-2"># CAMPAIGN NAME</th>
                  <th className="py-2.5 px-2 text-right">CALL ATTEMPTS</th>
                  <th className="py-2.5 px-2 text-right">CONNECTED</th>
                  <th className="py-2.5 px-2 text-right">UNSUCCESSFUL</th>
                  <th className="py-2.5 pl-2 text-left min-w-[110px]">CONNECT %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {topCampaigns.map((camp) => (
                  <tr key={camp.campaign_id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 pr-2 font-medium text-slate-200">
                      <span className="text-slate-500 mr-2">{camp.rank}</span>
                      <span>{camp.campaign_name}</span>
                    </td>
                    <td className="py-3 px-2 text-right text-slate-300 font-medium">
                      {camp.call_attempts}
                    </td>
                    <td className="py-3 px-2 text-right text-emerald-400 font-semibold">
                      {camp.connected}
                    </td>
                    <td className="py-3 px-2 text-right text-slate-400">
                      {camp.unsuccessful}
                    </td>
                    <td className="py-3 pl-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-slate-200 font-semibold text-xs w-9">
                          {Math.round(camp.connect_percentage)}%
                        </span>
                        <div className="flex-1 max-w-[70px] h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(100, Math.round(camp.connect_percentage))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Table 2: Top 5 Warriors by Call Attempts */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-white tracking-tight">
              Top 5 Warriors by Call Attempts
            </h2>
            <button
              type="button"
              onClick={() => addToast("Viewing all warriors.", "info")}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center space-x-1 transition-colors cursor-pointer"
            >
              <span>View All</span>
              <span>&rarr;</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/90 text-slate-400 font-semibold text-[10px] uppercase tracking-wider">
                  <th className="py-2.5 pr-2"># EMPLOYEE NAME</th>
                  <th className="py-2.5 px-2">CAMPAIGN</th>
                  <th className="py-2.5 px-2 text-right">CALL ATTEMPTS</th>
                  <th className="py-2.5 px-2 text-right">CONNECTED</th>
                  <th className="py-2.5 pl-2 text-left min-w-[110px]">CONNECT %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {topWarriors.map((w) => (
                  <tr key={w.employee_id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 pr-2 font-medium text-slate-200">
                      <span className="text-slate-500 mr-2">{w.rank}</span>
                      <span>{w.employee_name}</span>
                    </td>
                    <td className="py-3 px-2 text-slate-400 truncate max-w-[130px]">
                      {w.campaign_name}
                    </td>
                    <td className="py-3 px-2 text-right text-slate-300 font-medium">
                      {w.call_attempts}
                    </td>
                    <td className="py-3 px-2 text-right text-emerald-400 font-semibold">
                      {w.connected}
                    </td>
                    <td className="py-3 pl-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-slate-200 font-semibold text-xs w-9">
                          {Math.round(w.connect_percentage)}%
                        </span>
                        <div className="flex-1 max-w-[70px] h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(100, Math.round(w.connect_percentage))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 7. Bottom Table: Recent Auto Dialer Sessions                 */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-white tracking-tight">
            Recent Auto Dialer Sessions
          </h2>
          <button
            type="button"
            onClick={() => addToast("Viewing all dialer sessions.", "info")}
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center space-x-1 transition-colors cursor-pointer"
          >
            <span>View All</span>
            <span>&rarr;</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/90 text-slate-400 font-semibold text-[10px] uppercase tracking-wider">
                <th className="py-3 pr-3"># DATE & TIME</th>
                <th className="py-3 px-3">EMPLOYEE</th>
                <th className="py-3 px-3">CAMPAIGN</th>
                <th className="py-3 px-3 text-center">SESSION DURATION</th>
                <th className="py-3 px-3 text-right">CALL ATTEMPTS</th>
                <th className="py-3 px-3 text-right">CONNECTED</th>
                <th className="py-3 px-3 text-center">PAUSED TIME</th>
                <th className="py-3 px-3 text-center">STATUS</th>
                <th className="py-3 pl-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {recentSessions.map((session) => (
                <tr key={session.session_id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5 pr-3 text-slate-300 font-medium whitespace-nowrap">
                    <span className="text-slate-500 mr-2">{session.rank}</span>
                    <span>{session.date_time}</span>
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-white whitespace-nowrap">
                    {session.employee_name}
                  </td>
                  <td className="py-3.5 px-3 text-slate-400 whitespace-nowrap">
                    {session.campaign_name}
                  </td>
                  <td className="py-3.5 px-3 text-center font-mono text-slate-300 whitespace-nowrap">
                    {session.session_duration_formatted}
                  </td>
                  <td className="py-3.5 px-3 text-right font-medium text-slate-200">
                    {session.call_attempts}
                  </td>
                  <td className="py-3.5 px-3 text-right font-bold text-white">
                    {session.connected}
                  </td>
                  <td className="py-3.5 px-3 text-center font-mono text-slate-400 whitespace-nowrap">
                    {session.paused_time_formatted}
                  </td>
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-950/60 border border-emerald-500/30 text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>{session.status}</span>
                    </span>
                  </td>
                  <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setActiveSession(session)}
                      className="px-3 py-1.5 rounded-xl bg-[#0B1324] hover:bg-[#111F3A] border border-slate-700/80 text-blue-400 hover:text-white font-semibold text-xs transition-all shadow-sm cursor-pointer"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

          </>)}

      {/* ------------------------------------------------------------- */}
      {/* 8. Session Details Modal                                      */}
      {/* ------------------------------------------------------------- */}
      {/* Overview Drilldown Modals */}
      {overviewDrilldown?.kind === "calls" && (
        <AutodialerCallsDrilldownModal
          category={overviewDrilldown.category}
          from={dateRange.from}
          to={dateRange.to}
          campaignId={selectedCampaignId}
          userId={selectedEmployeeId}
          designationId={selectedDesignationId}
          onClose={() => setOverviewDrilldown(null)}
        />
      )}
      {overviewDrilldown?.kind === "warriors" && (
        <AutodialerWarriorsDrilldownModal
          status={overviewDrilldown.status}
          from={dateRange.from}
          to={dateRange.to}
          campaignId={selectedCampaignId}
          designationId={selectedDesignationId}
          onClose={() => setOverviewDrilldown(null)}
        />
      )}

      {activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Session Details #{activeSession.session_id}
                </h3>
                <p className="text-xs text-slate-400">{activeSession.date_time}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSession(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  EMPLOYEE
                </span>
                <p className="text-sm font-bold text-white">{activeSession.employee_name}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  CAMPAIGN
                </span>
                <p className="text-sm font-bold text-white">{activeSession.campaign_name}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  SESSION DURATION
                </span>
                <p className="text-sm font-mono font-bold text-emerald-400">
                  {activeSession.session_duration_formatted}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  PAUSED TIME
                </span>
                <p className="text-sm font-mono font-bold text-amber-400">
                  {activeSession.paused_time_formatted}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  CALL ATTEMPTS
                </span>
                <p className="text-sm font-bold text-white">{activeSession.call_attempts}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  CONNECTED CALLS
                </span>
                <p className="text-sm font-bold text-emerald-400">{activeSession.connected}</p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveSession(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}

