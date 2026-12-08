"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  X,
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneIncoming,
  PhoneOutgoing,
  CheckCircle2,
  AlertCircle,
  Clock,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  User,
  Eye,
  Check,
} from "lucide-react";
import {
  CallLogItem,
  EmployeeCallLogsResponse,
  CallLogsSummary,
} from "@/types/employee";
import { DrilldownCallsResponse, DrilldownCallLogItem } from "@/types/call-log";
import { DashboardEmployee } from "@/types/api";
import { fetchDashboardCallsDrilldown } from "@/lib/call-log-api";
import {
  formatISTDate,
  formatISTTime,
  formatCallDuration,
  formatIndianNumber,
  getTodayIST,
  subtractDaysIST,
} from "@/lib/date-utils";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";
import { CallDetailsModal } from "@/components/Employees/CallDetailsModal";

export type MissedResponseFilterTab =
  | "total"
  | "answered"
  | "missed"
  | "responded"
  | "unresponded"
  | "all";

interface MissedRecoveryCallsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFilter?: MissedResponseFilterTab;
  initialEmployeeId?: number | null;
  managerId?: number | null;
  managerName?: string;
  employees?: DashboardEmployee[];
  dashboardRange?: {
    range?: string;
    from?: string;
    to?: string;
  };
}

export function MissedRecoveryCallsModal({
  isOpen,
  onClose,
  initialFilter = "total",
  initialEmployeeId = null,
  managerId = null,
  managerName,
  employees = [],
  dashboardRange,
}: MissedRecoveryCallsModalProps) {
  // Employee Selection State: null indicates "All Users"
  const [selectedEmpId, setSelectedEmpId] = useState<number | null>(() => {
    return initialEmployeeId ?? null;
  });

  // Category locked to the clicked card
  const [activeTab, setActiveTab] = useState<MissedResponseFilterTab>(initialFilter || "all");

  // Toolbar & Query States
  const [rangePreset, setRangePreset] = useState<string>(dashboardRange?.range || "7d");
  const [customFrom, setCustomFrom] = useState<string>(dashboardRange?.from || "");
  const [customTo, setCustomTo] = useState<string>(dashboardRange?.to || "");
  const [directionFilter, setDirectionFilter] = useState<string>("");
  const [callSourceFilter, setCallSourceFilter] = useState<string>("");
  const [recoveryFilter, setRecoveryFilter] = useState<"" | "responded" | "unresponded">("");
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Sync initial props and date range whenever modal re-opens or filters change
  useEffect(() => {
    if (isOpen) {
      if (initialFilter) {
        setActiveTab(initialFilter);
      }
      setRecoveryFilter("");
      setSelectedEmpId(initialEmployeeId ?? null);
      if (dashboardRange?.from && dashboardRange?.to) {
        setCustomFrom(dashboardRange.from);
        setCustomTo(dashboardRange.to);
        if (dashboardRange.range) {
          setRangePreset(dashboardRange.range);
        } else {
          const today = getTodayIST();
          if (dashboardRange.from === today && dashboardRange.to === today) {
            setRangePreset("today");
          } else if (
            dashboardRange.from === subtractDaysIST(today, 1) &&
            dashboardRange.to === subtractDaysIST(today, 1)
          ) {
            setRangePreset("yesterday");
          } else if (
            dashboardRange.from === subtractDaysIST(today, 6) &&
            dashboardRange.to === today
          ) {
            setRangePreset("7d");
          } else if (
            dashboardRange.from === subtractDaysIST(today, 29) &&
            dashboardRange.to === today
          ) {
            setRangePreset("30d");
          } else {
            setRangePreset("custom");
          }
        }
      }
      setPage(1);
    }
  }, [
    isOpen,
    initialFilter,
    initialEmployeeId,
    dashboardRange?.from,
    dashboardRange?.to,
    dashboardRange?.range,
  ]);

  // Data & Loading States
  const [data, setData] = useState<EmployeeCallLogsResponse | DrilldownCallsResponse | null>(null);
  const [summary, setSummary] = useState<CallLogsSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Nested Call Recording / Details Modal
  const [selectedCallItem, setSelectedCallItem] = useState<CallLogItem | DrilldownCallLogItem | null>(null);

  // Custom dropdown states
  const [userDropOpen, setUserDropOpen] = useState(false);
  const [callSourceDropOpen, setCallSourceDropOpen] = useState(false);
  const [pageSizeDropOpen, setPageSizeDropOpen] = useState(false);
  const userDropRef = useRef<HTMLDivElement>(null);
  const callSourceDropRef = useRef<HTMLDivElement>(null);
  const pageSizeDropRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (userDropRef.current && !userDropRef.current.contains(e.target as Node)) setUserDropOpen(false);
      if (callSourceDropRef.current && !callSourceDropRef.current.contains(e.target as Node)) setCallSourceDropOpen(false);
      if (pageSizeDropRef.current && !pageSizeDropRef.current.contains(e.target as Node)) setPageSizeDropOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);



  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !selectedCallItem) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, selectedCallItem, onClose]);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch call logs strictly for the clicked card's data category
  const fetchLogs = useCallback(async () => {
    // Cancel any in-flight request before starting a new one
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const activeFrom = customFrom || dashboardRange?.from || undefined;
      const activeTo = customTo || dashboardRange?.to || undefined;
      const activeRange = rangePreset === "custom" ? undefined : (rangePreset as any);

      let res: any;

      if (activeTab === "total" || activeTab === "answered" || activeTab === "missed" || activeTab === "unresponded" || activeTab === "responded" || activeTab === "all") {
        // New dedicated drilldown API for all tabs
        const effectiveCategory =
          activeTab === "all" ? "total" :
          activeTab === "missed" && recoveryFilter !== "" ? recoveryFilter :
          activeTab;
        res = await fetchDashboardCallsDrilldown({
          category: effectiveCategory,
          range: activeRange,
          from: activeFrom,
          to: activeTo,
          employee_id: selectedEmpId || undefined,
          manager_id: managerId || undefined,
          call_source: callSourceFilter || undefined,
          search: debouncedSearch.length >= 3 ? debouncedSearch : undefined,
          page,
          page_size: pageSize,
        }, controller.signal);
      }

      // Ignore result if this request was already cancelled
      if (controller.signal.aborted) return;

      setData(res);
      if (res?.summary) {
        setSummary(res.summary);
      }
    } catch (err: any) {
      if (controller.signal.aborted) return;
      console.error("Failed to load call logs:", err);
      setError(err?.message || "Failed to load call logs");
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [
    selectedEmpId,
    managerId,
    activeTab,
    rangePreset,
    customFrom,
    customTo,
    dashboardRange?.from,
    dashboardRange?.to,
    directionFilter,
    callSourceFilter,
    recoveryFilter,
    debouncedSearch,
    page,
    pageSize,
  ]);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    } else {
      abortControllerRef.current?.abort();
    }
  }, [isOpen, selectedEmpId, fetchLogs]);

  if (!isOpen) return null;

  const currentEmp = selectedEmpId ? employees.find((e) => e.id === selectedEmpId) : null;
  const items = data?.items || [];
  const totalCount = data?.total_count || 0;
  const totalPages = data?.total_pages || 1;

  // Header Title, Description, and Icon by Clicked Card Category
  const tabConfig = {
    total: {
      title: "Total Calls",
      desc: selectedEmpId && currentEmp
        ? `All incoming and outgoing call records for ${currentEmp.full_name}.`
        : "All incoming and outgoing call records across all users.",
      icon: Phone,
      color: "text-blue-400 bg-blue-500/15 border-blue-500/30",
      metricLabel: "Total Calls",
      metricCount: totalCount,
    },
    all: {
      title: "Total Calls",
      desc: selectedEmpId && currentEmp
        ? `All incoming and outgoing call records for ${currentEmp.full_name}.`
        : "All incoming and outgoing call records across all users.",
      icon: Phone,
      color: "text-blue-400 bg-blue-500/15 border-blue-500/30",
      metricLabel: "Total Calls",
      metricCount: totalCount,
    },
    answered: {
      title: "Answered Calls",
      desc: selectedEmpId && currentEmp
        ? `Connected and answered conversations for ${currentEmp.full_name}.`
        : "Connected and answered conversations across all users.",
      icon: PhoneCall,
      color: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
      metricLabel: "Answered Calls",
      metricCount: totalCount,
    },
    missed: {
      title: "Missed Calls",
      desc: selectedEmpId && currentEmp
        ? `All unanswered incoming missed calls for ${currentEmp.full_name}.`
        : "All unanswered incoming missed calls across all users.",
      icon: PhoneOff,
      color: "text-amber-400 bg-amber-500/15 border-amber-500/30",
      metricLabel: "Missed Calls",
      metricCount: totalCount,
    },
    responded: {
      title: "Responded Missed Calls",
      desc: selectedEmpId && currentEmp
        ? `Missed calls followed up via agent callback for ${currentEmp.full_name}.`
        : "Missed calls followed up via agent callback across all users.",
      icon: CheckCircle2,
      color: "text-teal-400 bg-teal-500/15 border-teal-500/30",
      metricLabel: "Responded Calls",
      metricCount: totalCount,
    },
    unresponded: {
      title: "Pending Unresponded Calls",
      desc: selectedEmpId && currentEmp
        ? `Missed calls awaiting follow-up for ${currentEmp.full_name}.`
        : "Missed calls awaiting follow-up across all users.",
      icon: AlertCircle,
      color: "text-rose-400 bg-rose-500/15 border-rose-500/30",
      metricLabel: "Unresponded Calls",
      metricCount: totalCount,
    },
  }[activeTab] || {
    title: "Call Logs",
    desc: selectedEmpId && currentEmp
      ? `Inspect call history records for ${currentEmp.full_name}.`
      : "Inspect call history records across all users.",
    icon: Phone,
    color: "text-blue-400 bg-blue-500/15 border-blue-500/30",
    metricLabel: "Calls",
    metricCount: totalCount,
  };

  const TabIcon = tabConfig.icon;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
        <div
          className="bg-[#080E1E] border border-slate-800 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header (No API endpoint displayed) */}
          <div className="px-5 py-4 border-b border-slate-800/80 bg-[#0B1324] flex items-center justify-between gap-4 shrink-0 rounded-t-2xl">
            <div className="flex items-center space-x-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${tabConfig.color}`}>
                <TabIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-white tracking-tight">
                  {tabConfig.title}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  {tabConfig.desc}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer shrink-0"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Top Bar: Target Employee Selector, Specific Card Metric, Range & Filters */}
          <div className="px-5 py-3 border-b border-slate-800/70 bg-[#070D1C] flex flex-wrap items-center justify-between gap-3 shrink-0 relative z-20">
            {/* User Selector Dropdown */}
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-xs font-semibold text-slate-400 shrink-0">
                  User:
                </span>
                <div ref={userDropRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setUserDropOpen((o) => !o)}
                    className="flex items-center gap-2 bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-slate-100 font-medium focus:outline-none cursor-pointer max-w-[250px]"
                  >
                    <span className="truncate">
                      {selectedEmpId === null
                        ? managerName
                          ? `All Users under ${managerName} (${employees.length})`
                          : `All Users (${employees.length > 0 ? `${employees.length} Users` : "Organization"})`
                        : (() => {
                            const emp = employees.find((e) => e.id === selectedEmpId);
                            return emp ? `${emp.full_name} (${emp.designation_title || `ID #${emp.id}`})` : "Select user";
                          })()}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${userDropOpen ? "rotate-180" : ""}`} />
                  </button>
                  {userDropOpen && (
                    <div className="absolute top-full left-0 mt-1 bg-[#050C1A] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[220px] max-h-52 overflow-y-auto">
                      <button
                        type="button"
                        onClick={() => { setSelectedEmpId(null); setPage(1); setUserDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${selectedEmpId === null ? "bg-blue-600/20 text-blue-300" : "text-slate-300 hover:bg-slate-800/60"}`}
                      >
                        <span>
                          {managerName
                            ? `All Users under ${managerName} (${employees.length})`
                            : `All Users (${employees.length > 0 ? `${employees.length} Users` : "Organization"})`}
                        </span>
                        {selectedEmpId === null && <Check className="w-3 h-3 shrink-0" />}
                      </button>
                      {employees.map((emp) => (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => { setSelectedEmpId(emp.id); setPage(1); setUserDropOpen(false); }}
                          className={`w-full flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${selectedEmpId === emp.id ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                        >
                          <span>{emp.full_name} ({emp.designation_title || `ID #${emp.id}`})</span>
                          {selectedEmpId === emp.id && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Only That Card's Metric Pill + Date Range + Filters */}
            <div className="flex items-center space-x-2.5 flex-wrap">
              {/* Highlight Pill strictly for this card's data */}
              <div className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center space-x-1.5 ${tabConfig.color}`}>
                <TabIcon className="w-3.5 h-3.5" />
                <span>{tabConfig.metricLabel}:</span>
                <strong className="text-white font-extrabold">{formatIndianNumber(tabConfig.metricCount)}</strong>
              </div>

              {/* Themed Date Range Picker */}
              <ThemedDateRangePicker
                startDate={customFrom}
                endDate={customTo}
                onChange={(start, end) => {
                  setCustomFrom(start);
                  setCustomTo(end);
                  const today = getTodayIST();
                  if (start === today && end === today) {
                    setRangePreset("today");
                  } else if (
                    start === subtractDaysIST(today, 1) &&
                    end === subtractDaysIST(today, 1)
                  ) {
                    setRangePreset("yesterday");
                  } else if (
                    start === subtractDaysIST(today, 6) &&
                    end === today
                  ) {
                    setRangePreset("7d");
                  } else if (
                    start === subtractDaysIST(today, 29) &&
                    end === today
                  ) {
                    setRangePreset("30d");
                  } else {
                    setRangePreset("custom");
                  }
                  setPage(1);
                }}
                align="right"
                compact={true}
              />

              {/* Call Source Selector */}
              <div ref={callSourceDropRef} className="relative">
                <button
                  type="button"
                  onClick={() => setCallSourceDropOpen((o) => !o)}
                  className="flex items-center gap-1.5 bg-[#050C1A] border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 font-medium focus:outline-none cursor-pointer"
                >
                  <span>{callSourceFilter === "" ? "All Sources" : callSourceFilter === "manual" ? "Manual Call" : "Auto Dialer"}</span>
                  <ChevronDown className={`w-3 h-3 text-slate-400 shrink-0 transition-transform ${callSourceDropOpen ? "rotate-180" : ""}`} />
                </button>
                {callSourceDropOpen && (
                  <div className="absolute top-full right-0 mt-1 bg-[#050C1A] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[130px]">
                    {[{ v: "", l: "All Sources" }, { v: "manual", l: "Manual Call" }, { v: "auto_dialer", l: "Auto Dialer" }].map(({ v, l }) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => { setCallSourceFilter(v); setPage(1); setCallSourceDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${callSourceFilter === v ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                      >
                        <span>{l}</span>
                        {callSourceFilter === v && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Recovery Sub-Filter — only visible on Missed Calls tab */}
              {activeTab === "missed" && (
                <div className="flex items-center rounded-xl border border-slate-700/80 bg-[#050C1A] overflow-hidden">
                  {([
                    { v: "" as const, l: "All Missed" },
                    { v: "responded" as const, l: "Responded" },
                    { v: "unresponded" as const, l: "Unresponded" },
                  ] as const).map(({ v, l }) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => { setRecoveryFilter(v); setPage(1); }}
                      className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        recoveryFilter === v
                          ? v === "responded"
                            ? "bg-emerald-600/30 text-emerald-300"
                            : v === "unresponded"
                            ? "bg-rose-600/30 text-rose-300"
                            : "bg-blue-600/20 text-blue-300"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              )}

              {/* Refresh Button */}
              <button
                type="button"
                onClick={fetchLogs}
                disabled={loading}
                className="p-1.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer disabled:opacity-50"
                title="Refresh logs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Search Bar & Result Counter */}
          <div className="px-5 py-2.5 bg-[#070D1C] border-b border-slate-800/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search phone number or contact name (min 3 chars)..."
                className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition shadow-inner"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="text-xs text-slate-400">
              Showing{" "}
              <strong className="text-slate-200">
                {items.length > 0 ? (page - 1) * pageSize + 1 : 0}
              </strong>
              –
              <strong className="text-slate-200">
                {Math.min(page * pageSize, totalCount)}
              </strong>{" "}
              of <strong className="text-slate-200">{formatIndianNumber(totalCount)}</strong> {tabConfig.title.toLowerCase()}
            </div>
          </div>

          {/* Call Logs Table Content (Scrollable) */}
          <div className="flex-1 overflow-y-auto overflow-x-auto min-h-[300px] custom-scrollbar">
            {loading ? (
              <div className="py-24 flex flex-col items-center justify-center space-y-3 text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
                <span className="text-xs font-semibold">
                  Loading {tabConfig.title.toLowerCase()}...
                </span>
              </div>
            ) : error ? (
              <div className="py-20 px-6 flex flex-col items-center justify-center text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-rose-400" />
                <div className="text-sm font-semibold text-rose-300">{error}</div>
                <button
                  type="button"
                  onClick={fetchLogs}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white font-medium transition cursor-pointer"
                >
                  Retry Request
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="py-20 px-6 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-400">
                  <TabIcon className="w-6 h-6" />
                </div>
                <div className="text-sm font-bold text-slate-200">
                  No {tabConfig.title} Found
                </div>
                <p className="text-xs text-slate-400 max-w-sm">
                  No records match this card&apos;s criteria for {selectedEmpId && currentEmp ? currentEmp.full_name : "all users"} in this date range.
                </p>
                {(searchInput || directionFilter || callSourceFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setDirectionFilter("");
                      setCallSourceFilter("");
                      setPage(1);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 text-xs font-semibold transition"
                  >
                    Clear Search Filters
                  </button>
                )}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0B1324]/70 text-slate-400 sticky top-0 backdrop-blur z-10 text-[11px] uppercase tracking-wider font-semibold">
                    <th className="py-2.5 px-4">Date & Time</th>
                    <th className="py-2.5 px-4">Contact / Phone</th>
                    <th className="py-2.5 px-4">User / Agent</th>
                    <th className="py-2.5 px-4">Direction</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Duration</th>
                    <th className="py-2.5 px-4">Source</th>
                    <th className="py-2.5 px-4">Recovery Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {items.map((call) => {
                    const isResponded = call.responded === true;
                    const isUnresponded = call.responded === false;
                    const isIncoming = (call.direction || "").toLowerCase() === "incoming";
                    const statusLower = (call.status || "").toLowerCase();
                    const isCompleted = statusLower === "completed" || statusLower === "answered";
                    const isMissed = statusLower === "missed";

                    return (
                      <tr
                        key={call.id}
                        className="hover:bg-slate-800/40 transition group"
                      >
                        {/* Timestamp */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-200">
                            {formatISTDate(call.call_timestamp)}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono flex items-center space-x-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>{formatISTTime(call.call_timestamp)}</span>
                          </div>
                        </td>

                        {/* Contact Name & Phone */}
                        <td className="py-3 px-4 min-w-[160px]">
                          <div className="font-semibold text-slate-100 truncate max-w-[180px]">
                            {(call as any).contact_name || (call as any).lead?.name || "Unknown Contact"}
                          </div>
                          <div className="text-xs text-slate-400 font-mono mt-0.5">
                            {call.phone_number}
                          </div>
                        </td>

                        {/* User / Agent */}
                        <td className="py-3 px-4 min-w-[130px]">
                          <div className="font-semibold text-slate-200 truncate max-w-[150px]">
                            {call.employee?.full_name || (call as any).employee_name || "—"}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
                            {call.employee?.designation_title || (call as any).employee_designation || "Member"}
                          </div>
                        </td>

                        {/* Direction */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              isIncoming
                                ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                                : "bg-purple-500/10 text-purple-400 border-purple-500/30"
                            }`}
                          >
                            {isIncoming ? (
                              <PhoneIncoming className="w-3 h-3" />
                            ) : (
                              <PhoneOutgoing className="w-3 h-3" />
                            )}
                            <span className="capitalize">{call.direction}</span>
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isCompleted ? (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                              <PhoneCall className="w-3 h-3" />
                              <span className="capitalize">Answered</span>
                            </span>
                          ) : isMissed ? (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                              <PhoneOff className="w-3 h-3" />
                              <span className="capitalize">Missed</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                              <span className="capitalize">{call.status}</span>
                            </span>
                          )}
                        </td>

                        {/* Duration */}
                        <td className="py-3 px-4 whitespace-nowrap text-slate-400 font-mono text-xs">
                          {formatCallDuration(call.duration_seconds)}
                        </td>

                        {/* Source */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700/60">
                            {call.call_source === "auto_dialer"
                              ? "Auto Dialer"
                              : "Manual Call"}
                          </span>
                        </td>

                        {/* Responded Status Badge */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isResponded ? (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Responded</span>
                            </span>
                          ) : isUnresponded ? (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/15 text-red-400 border border-red-500/30 shadow-sm animate-pulse">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>Unresponded</span>
                            </span>
                          ) : (
                            <span className="text-slate-500 font-mono text-xs">—</span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedCallItem(call)}
                            className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-400 hover:text-blue-300 text-xs font-semibold transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3 border-t border-slate-800/80 bg-[#0B1324] flex flex-wrap items-center justify-between gap-3 shrink-0 rounded-b-2xl">
            {/* Page Size Selector */}
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <span>Show</span>
              <div ref={pageSizeDropRef} className="relative">
                <button
                  type="button"
                  onClick={() => setPageSizeDropOpen((o) => !o)}
                  className="flex items-center gap-1 bg-[#050C1A] border border-slate-700/80 rounded-lg px-2 py-1 text-xs text-white focus:outline-none cursor-pointer"
                >
                  <span>{pageSize}</span>
                  <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${pageSizeDropOpen ? "rotate-180" : ""}`} />
                </button>
                {pageSizeDropOpen && (
                  <div className="absolute bottom-full left-0 mb-1 bg-[#050C1A] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[60px]">
                    {[10, 20, 50].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => { setPageSize(n); setPage(1); setPageSizeDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer transition-colors ${pageSize === n ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                      >
                        <span>{n}</span>
                        {pageSize === n && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span>per page</span>
            </div>

            {/* Page Navigation */}
            <div className="flex items-center space-x-2">
              <span className="text-xs text-slate-400 font-mono">
                Page <strong className="text-slate-200">{page}</strong> of{" "}
                <strong className="text-slate-200">{totalPages}</strong>
              </span>

              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || loading}
                  className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition disabled:opacity-40 disabled:pointer-events-none"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || loading}
                  className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition disabled:opacity-40 disabled:pointer-events-none"
                  title="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="ml-3 px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Nested Recording & Details Modal */}
      {selectedCallItem && (
        <CallDetailsModal
          isOpen={true}
          onClose={() => setSelectedCallItem(null)}
          call={selectedCallItem as CallLogItem}
          employeeName={currentEmp?.full_name || selectedCallItem.employee?.full_name || "Employee"}
        />
      )}
    </>
  );
}
