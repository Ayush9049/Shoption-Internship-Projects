"use client";

import React, { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Search,
  Download,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
  Play,
  Eye,
  Loader2,
  RefreshCw,
  AlertCircle,
  Clock,
  CheckCircle2,
  HelpCircle,
  FileAudio,
  ChevronDown,
  Check,
} from "lucide-react";
import {
  EmployeeCallLogsResponse,
  EmployeeCallLogsQueryParams,
  CallLogItem,
  CallLogsSummary,
  DateRangeState,
  CallDirection,
  CallSource,
} from "@/types/employee";
import {
  getEmployeeCallLogs,
  exportEmployeeCallLogs,
} from "@/lib/employee-api";
import {
  formatISTDate,
  formatISTTime,
  formatCallDuration,
  formatIndianNumber,
} from "@/lib/date-utils";
import { parseEmployeeContactTag } from "@/lib/call-log-utils";
import { useSession } from "@/lib/session";
import { CallDetailsModal } from "./CallDetailsModal";

interface CallHistoryTabProps {
  employeeId: number | string;
  employeeName?: string;
  range: DateRangeState;
  initialStatusFilter?: string | null;
}

export function CallHistoryTab({
  employeeId,
  employeeName = "Employee",
  range,
  initialStatusFilter,
}: CallHistoryTabProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { can, hasOrgFeature, addToast } = useSession();
  const [isPending, startTransition] = useTransition();

  const canExport = can("export_reports");
  const canPlayRecordings = can("play_recordings") && hasOrgFeature("call_recording");

  // Read URL query params
  const paramPage = Number(searchParams.get("call_page")) || 1;
  const paramPageSize = Number(searchParams.get("call_page_size")) || 10;
  const paramDirection = (searchParams.get("call_direction") as CallDirection) || "";
  const paramSource = (searchParams.get("call_source") as CallSource) || "";
  const paramStatus = searchParams.get("call_status") || initialStatusFilter || "";
  const paramResponseStatus = (searchParams.get("response_status") as "responded" | "unresponded") || "";
  const paramSearch = searchParams.get("call_search") || "";
  const paramCallModalId = searchParams.get("call");

  // Local Toolbar State
  const [searchInput, setSearchInput] = useState(paramSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(paramSearch);

  // Derive "All Calls" dropdown mode from direction & source
  let allCallsDropdownValue = "all";
  if (paramDirection === "outgoing") allCallsDropdownValue = "outgoing";
  else if (paramDirection === "incoming") allCallsDropdownValue = "incoming";
  else if (paramSource === "auto_dialer") allCallsDropdownValue = "auto_dialer";
  else if (paramSource === "manual") allCallsDropdownValue = "manual";

  // Data states
  const [data, setData] = useState<EmployeeCallLogsResponse | null>(null);
  const [summaryData, setSummaryData] = useState<CallLogsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Actions & Export states
  const [openActionRowId, setOpenActionRowId] = useState<number | null>(null);
  const [exportingFormat, setExportingFormat] = useState<"csv" | "xlsx" | "pdf" | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Modal State
  const [modalCall, setModalCall] = useState<CallLogItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const summaryLoadedRef = useRef<boolean>(false);

  // Custom dropdown states
  const [allCallsDropOpen, setAllCallsDropOpen] = useState(false);
  const [statusDropOpen, setStatusDropOpen] = useState(false);
  const [pageSizeDropOpen, setPageSizeDropOpen] = useState(false);
  const allCallsDropRef = useRef<HTMLDivElement>(null);
  const statusDropRef = useRef<HTMLDivElement>(null);
  const pageSizeDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (allCallsDropRef.current && !allCallsDropRef.current.contains(e.target as Node)) setAllCallsDropOpen(false);
      if (statusDropRef.current && !statusDropRef.current.contains(e.target as Node)) setStatusDropOpen(false);
      if (pageSizeDropRef.current && !pageSizeDropRef.current.contains(e.target as Node)) setPageSizeDropOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Reset summary cache flag when date range changes
  useEffect(() => {
    summaryLoadedRef.current = false;
  }, [range.preset, range.from, range.to]);

  // Debounce search input (300ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput]);

  // Sync debounced search to URL
  useEffect(() => {
    if (debouncedSearch !== paramSearch) {
      updateUrlParam({ call_search: debouncedSearch || null, call_page: "1" });
    }
  }, [debouncedSearch]);

  // Close menus on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
      if (!(e.target as HTMLElement).closest("[data-call-action]")) {
        setOpenActionRowId(null);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Sync modal with URL ?call={id}
  useEffect(() => {
    if (paramCallModalId) {
      const found = data?.items?.find((c) => String(c.id) === paramCallModalId) || null;
      setModalCall(found);
      setIsModalOpen(true);
    } else {
      setIsModalOpen(false);
      setModalCall(null);
    }
  }, [paramCallModalId, data]);

  // URL updater helper
  const updateUrlParam = useCallback(
    (updates: Record<string, string | null>) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, val]) => {
        if (val === null || val === "" || val === "all") {
          nextParams.delete(key);
        } else {
          nextParams.set(key, val);
        }
      });
      startTransition(() => {
        router.push(`${pathname}?${nextParams.toString()}`);
      });
    },
    [searchParams, pathname, router]
  );

  // Fetch Call Logs (request include_summary only on page 1 or when range changes)
  const fetchCallLogs = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    const isPage1 = paramPage === 1;
    const queryParams: EmployeeCallLogsQueryParams = {
      range: range.preset,
      from: range.from,
      to: range.to,
      direction: paramDirection || undefined,
      call_source: paramSource || undefined,
      status: paramStatus || undefined,
      response_status: paramResponseStatus || undefined,
      search: paramSearch.length >= 3 ? paramSearch : undefined,
      page: paramPage,
      page_size: paramPageSize,
      include_summary: isPage1 || !summaryLoadedRef.current,
    };

    try {
      const res = await getEmployeeCallLogs(employeeId, queryParams, controller.signal);
      setData(res);
      if (res.summary) {
        setSummaryData(res.summary);
        summaryLoadedRef.current = true;
      }
    } catch (err: any) {
      if (err.name === "AbortError") return;
      setError(err.message || "Failed to load call logs");
    } finally {
      setLoading(false);
    }
  }, [
    employeeId,
    range.preset,
    range.from,
    range.to,
    paramDirection,
    paramSource,
    paramStatus,
    paramResponseStatus,
    paramSearch,
    paramPage,
    paramPageSize,
  ]);

  useEffect(() => {
    fetchCallLogs();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchCallLogs]);

  // Handle "All Calls" dropdown change
  const handleCallsFilterChange = (val: string) => {
    if (val === "outgoing") {
      updateUrlParam({ call_direction: "outgoing", call_source: null, call_page: "1" });
    } else if (val === "incoming") {
      updateUrlParam({ call_direction: "incoming", call_source: null, call_page: "1" });
    } else if (val === "auto_dialer") {
      updateUrlParam({ call_direction: null, call_source: "auto_dialer", call_page: "1" });
    } else if (val === "manual") {
      updateUrlParam({ call_direction: null, call_source: "manual", call_page: "1" });
    } else {
      updateUrlParam({ call_direction: null, call_source: null, call_page: "1" });
    }
  };

  // Handle Export
  const handleExport = async (format: "csv" | "xlsx" | "pdf") => {
    if (!canExport || exportingFormat) return;
    setExportingFormat(format);
    setIsExportOpen(false);

    try {
      const queryParams: EmployeeCallLogsQueryParams = {
        range: range.preset,
        from: range.from,
        to: range.to,
        direction: paramDirection || undefined,
        call_source: paramSource || undefined,
        status: paramStatus || undefined,
        response_status: paramResponseStatus || undefined,
        search: paramSearch || undefined,
      };

      const { blob, filename, truncatedMsg } = await exportEmployeeCallLogs(
        employeeId,
        format,
        queryParams
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      if (truncatedMsg) {
        addToast(truncatedMsg, "info");
      } else {
        addToast(`Exported call history as ${format.toUpperCase()}`, "success");
      }
    } catch (err: any) {
      addToast(err.message || "Export failed", "error");
    } finally {
      setExportingFormat(null);
    }
  };

  // Open Call Modal
  const openCallModal = (call: CallLogItem) => {
    updateUrlParam({ call: String(call.id) });
  };

  // Close Call Modal
  const closeCallModal = () => {
    updateUrlParam({ call: null });
  };

  // Summary counts
  const summary = summaryData || data?.summary;

  const totalPages = data?.total_pages || 1;
  const currentPage = data?.page || paramPage;
  const totalCount = data?.total_count ?? 0;
  const startRow = totalCount === 0 ? 0 : (currentPage - 1) * paramPageSize + 1;
  const endRow = Math.min(currentPage * paramPageSize, totalCount);

  return (
    <div className="space-y-6">
      {/* 5 Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* Total Calls */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Total Calls
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
              <Phone className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-1">
            {summary ? formatIndianNumber(summary.total) : "—"}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">
            {summary ? "Total recorded calls" : "—"}
          </div>
        </div>

        {/* Answered */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Answered
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-600/20 text-emerald-400 flex items-center justify-center">
              <PhoneIncoming className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-1">
            {summary ? formatIndianNumber(summary.answered) : "—"}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">
            {summary ? `${summary.pct_of_total?.answered ?? 0}% answer rate` : "—"}
          </div>
        </div>

        {/* Missed */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Missed
            </span>
            <div className="w-8 h-8 rounded-lg bg-red-600/20 text-red-400 flex items-center justify-center">
              <PhoneOff className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-1">
            {summary ? formatIndianNumber(summary.missed) : "—"}
          </div>
          <div className="text-[11px] text-red-400 font-medium mt-1">
            {summary ? `${summary.pct_of_total?.missed ?? 0}% missed rate` : "—"}
          </div>
          {(summary?.responded_calls !== undefined || summary?.unresponded_calls !== undefined) && (
            <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-1 pt-1 border-t border-slate-800">
              <span className="text-emerald-400 font-semibold">{summary?.responded_calls ?? 0} resp</span>
              <span>•</span>
              <span className="text-rose-400 font-semibold">{summary?.unresponded_calls ?? 0} unresp</span>
              {summary?.pct_of_total?.responded !== undefined && (
                <span className="text-emerald-400/80">({summary.pct_of_total.responded}% callback)</span>
              )}
            </div>
          )}
        </div>

        {/* Dropped */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Dropped
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-600/20 text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-1">
            {summary ? formatIndianNumber(summary.dropped) : "—"}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">
            {summary ? `${summary.pct_of_total?.dropped ?? 0}% drop rate` : "—"}
          </div>
        </div>

        {/* Not Responded */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex flex-col justify-between col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Not Responded
            </span>
            <div className="w-8 h-8 rounded-lg bg-purple-600/20 text-purple-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-1">
            {summary ? formatIndianNumber(summary.not_responded) : "—"}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">
            {summary ? `${summary.pct_of_total?.not_responded ?? 0}% no response` : "—"}
          </div>
        </div>
      </div>

      {/* Main Call History Table Card */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Search Box */}
            <div className="relative min-w-[240px] max-w-sm flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search phone number, contact, notes…"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
              {searchInput && (
                <button
                  onClick={() => {
                    setSearchInput("");
                    setDebouncedSearch("");
                    updateUrlParam({ call_search: null, call_page: "1" });
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* All Calls Dropdown */}
            <div ref={allCallsDropRef} className="relative">
              <button
                type="button"
                onClick={() => setAllCallsDropOpen((o) => !o)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span>
                  {allCallsDropdownValue === "all" ? "All Calls"
                    : allCallsDropdownValue === "outgoing" ? "Outgoing"
                    : allCallsDropdownValue === "incoming" ? "Incoming"
                    : allCallsDropdownValue === "auto_dialer" ? "Auto-dialer"
                    : "Manual"}
                </span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${allCallsDropOpen ? "rotate-180" : ""}`} />
              </button>
              {allCallsDropOpen && (
                <div className="absolute top-full left-0 mt-1 bg-[#0B1324] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[130px]">
                  {[{ v: "all", l: "All Calls" }, { v: "outgoing", l: "Outgoing" }, { v: "incoming", l: "Incoming" }, { v: "auto_dialer", l: "Auto-dialer" }, { v: "manual", l: "Manual" }].map(({ v, l }) => (
                    <button key={v} type="button"
                      onClick={() => { handleCallsFilterChange(v); setAllCallsDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${allCallsDropdownValue === v ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                    >
                      <span>{l}</span>
                      {allCallsDropdownValue === v && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* All Status Dropdown */}
            <div ref={statusDropRef} className="relative">
              <button
                type="button"
                onClick={() => setStatusDropOpen((o) => !o)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span>{paramStatus || "All Status"}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${statusDropOpen ? "rotate-180" : ""}`} />
              </button>
              {statusDropOpen && (
                <div className="absolute top-full left-0 mt-1 bg-[#0B1324] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[150px]">
                  {[{ v: "", l: "All Status" }, { v: "Answered", l: "Answered" }, { v: "Dropped", l: "Dropped" }, { v: "Missed", l: "Missed" }, { v: "Not Responded", l: "Not Responded" }, { v: "Failed", l: "Failed" }].map(({ v, l }) => (
                    <button key={v} type="button"
                      onClick={() => { updateUrlParam({ call_status: v || null, call_page: "1" }); setStatusDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${paramStatus === v ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                    >
                      <span>{l}</span>
                      {paramStatus === v && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Response Status Segmented Filter */}
            <div className="flex items-center p-0.5 rounded-xl bg-[#0B1324] border border-slate-700/60 shrink-0">
              <button
                type="button"
                onClick={() => updateUrlParam({ response_status: null, call_page: "1" })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  !paramResponseStatus
                    ? "bg-slate-800 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => updateUrlParam({ response_status: "responded", call_page: "1" })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1 ${
                  paramResponseStatus === "responded"
                    ? "bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shadow-xs"
                    : "text-slate-400 hover:text-emerald-400"
                }`}
              >
                <span>Responded</span>
              </button>
              <button
                type="button"
                onClick={() => updateUrlParam({ response_status: "unresponded", call_page: "1" })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1 ${
                  paramResponseStatus === "unresponded"
                    ? "bg-rose-600/30 text-rose-300 border border-rose-500/40 shadow-xs"
                    : "text-slate-400 hover:text-rose-400"
                }`}
              >
                <span>Pending</span>
              </button>
            </div>
          </div>

          {/* Right Export Button */}
          {canExport && (
            <div className="relative" ref={exportRef}>
              <button
                type="button"
                onClick={() => setIsExportOpen(!isExportOpen)}
                disabled={Boolean(exportingFormat)}
                className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#0E1A33] hover:bg-[#132347] border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {exportingFormat ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                ) : (
                  <Download className="w-4 h-4 text-blue-400" />
                )}
                <span>Export</span>
              </button>

              {isExportOpen && (
                <div className="absolute right-0 top-full mt-2 w-36 bg-[#0B1324] border border-slate-700/90 rounded-xl shadow-2xl p-1.5 z-30 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => handleExport("csv")}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport("xlsx")}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
                  >
                    Export Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport("pdf")}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
                  >
                    Export PDF
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Call Logs Table */}
        <div className="overflow-x-auto relative min-h-[350px]">
          {loading && (
            <div className="absolute inset-0 bg-[#080E1E]/60 backdrop-blur-[1px] flex items-center justify-center z-10">
              <div className="flex items-center space-x-2 text-xs font-semibold text-blue-400 bg-[#0B1324] px-4 py-2 rounded-xl border border-slate-700 shadow-xl">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                <span>Loading call history…</span>
              </div>
            </div>
          )}

          {error ? (
            <div className="py-16 text-center space-y-3">
              <div className="text-red-400 text-sm font-semibold">{error}</div>
              <button
                onClick={fetchCallLogs}
                className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center space-x-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : data?.items?.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <Phone className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">No calls recorded</div>
              <p className="text-xs text-slate-500">
                No call records match the selected date range and filter criteria.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#060B16] text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4 min-w-[140px]">Date &amp; Time</th>
                  <th className="py-3.5 px-4 min-w-[190px]">Contact / Phone</th>
                  <th className="py-3.5 px-4 min-w-[140px]">Type</th>
                  <th className="py-3.5 px-4 min-w-[100px]">Duration</th>
                  <th className="py-3.5 px-4 min-w-[130px]">Status</th>
                  <th className="py-3.5 px-4 min-w-[200px]">Notes</th>
                  <th className="py-3.5 px-4 w-16 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {data?.items.map((call) => {
                  const isOutgoing = call.direction === "outgoing";
                  const isPickedUp = (call.duration_seconds || 0) > 0;
                  const effectiveStatus =
                    call.status === "missed" && isPickedUp ? "completed" : call.status;
                  const isMissed = effectiveStatus === "missed";

                  const statusChipClass =
                    effectiveStatus === "completed"
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : effectiveStatus === "dropped"
                      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                      : effectiveStatus === "missed"
                      ? "bg-red-500/15 text-red-400 border-red-500/30"
                      : effectiveStatus === "no_answer"
                      ? "bg-purple-500/15 text-purple-400 border-purple-500/30"
                      : "bg-slate-800 text-slate-400 border-slate-700";

                  const statusText =
                    effectiveStatus === "completed"
                      ? "Answered"
                      : effectiveStatus === "dropped"
                      ? "Dropped"
                      : effectiveStatus === "missed"
                      ? "Missed"
                      : effectiveStatus === "no_answer"
                      ? "Not Responded"
                      : "Failed";

                  const notesDisplay = call.notes || call.disposition || "—";
                  const contactTag = parseEmployeeContactTag(call.contact_name);

                  return (
                    <tr
                      key={call.id}
                      onClick={() => openCallModal(call)}
                      className="hover:bg-[#0B1528] transition-colors cursor-pointer group"
                    >
                      {/* Date & Time (Two lines) */}
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-bold text-slate-200">
                          {formatISTDate(call.call_timestamp)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {formatISTTime(call.call_timestamp)}
                        </div>
                      </td>

                      {/* Contact / Phone Number */}
                      <td className="py-3.5 px-4">
                        {contactTag.displayName ? (
                          <>
                            <div className="flex items-center gap-1.5 max-w-[200px]">
                              <span
                                className={`font-semibold truncate ${contactTag.textClass}`}
                              >
                                {contactTag.displayName}
                              </span>
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold whitespace-nowrap ${contactTag.badgeClass}`}
                              >
                                {contactTag.tag}
                              </span>
                            </div>
                            <div className="text-slate-400 font-mono text-[11px]">
                              {call.phone_number}
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5 max-w-[200px]">
                            <span className="font-mono text-slate-200 text-xs truncate">
                              {call.phone_number}
                            </span>
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium whitespace-nowrap ${contactTag.badgeClass}`}
                            >
                              {contactTag.tag}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Type (Arrow + Direction + Auto-dialer chip) */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-1.5">
                          {isOutgoing ? (
                            <PhoneOutgoing className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                          ) : (
                            <PhoneIncoming className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                          <span className="font-semibold text-slate-200 capitalize">
                            {call.direction}
                          </span>
                          {call.call_source === "auto_dialer" && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#142A4E] text-blue-300 border border-blue-500/30 shrink-0">
                              Auto-dialer
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Duration */}
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-300">
                        {formatCallDuration(call.duration_seconds)}
                      </td>

                      {/* Status Chip */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold border ${statusChipClass}`}
                          >
                            {statusText}
                          </span>
                          {call.responded === true && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              title="Incoming missed call followed up by an agent"
                            >
                              Responded
                            </span>
                          )}
                          {call.responded === false && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30"
                              title="Incoming missed call still pending callback"
                            >
                              Pending Callback
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Notes / Disposition */}
                      <td className="py-3.5 px-4 max-w-[240px]">
                        <span
                          className="text-slate-400 truncate block cursor-default"
                          title={notesDisplay !== "—" ? notesDisplay : undefined}
                        >
                          {notesDisplay}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3.5 px-4 text-center relative"
                        data-call-action="true"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenActionRowId(openActionRowId === call.id ? null : call.id)
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                          aria-label="Call actions"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {openActionRowId === call.id && (
                          <div className="absolute right-4 top-10 w-36 bg-[#0B1324] border border-slate-700/90 rounded-xl shadow-2xl p-1 z-30 space-y-0.5 animate-in fade-in zoom-in-95 duration-100 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionRowId(null);
                                openCallModal(call);
                              }}
                              className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-blue-400" />
                              <span>View details</span>
                            </button>

                            {call.has_recording && canPlayRecordings && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionRowId(null);
                                  openCallModal(call);
                                }}
                                className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-400 hover:bg-emerald-950/40 transition-colors"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>Play recording</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Pagination */}
        <div className="p-4 sm:px-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            Showing <span className="font-bold text-white">{startRow}</span>–
            <span className="font-bold text-white">{endRow}</span> of{" "}
            <span className="font-bold text-white">{formatIndianNumber(totalCount)}</span> calls
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => updateUrlParam({ call_page: String(Math.max(1, currentPage - 1)) })}
                disabled={currentPage <= 1}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Render pages */}
              {Array.from({ length: totalPages }).map((_, i) => {
                const p = i + 1;
                if (p === 1 || p === totalPages || (p >= currentPage - 2 && p <= currentPage + 2)) {
                  const isActive = p === currentPage;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => updateUrlParam({ call_page: String(p) })}
                      className={`min-w-7 h-7 px-2 rounded-lg font-bold text-xs transition-colors ${
                        isActive
                          ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                          : "text-slate-400 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      {p}
                    </button>
                  );
                }
                if (p === 2 && currentPage > 4) {
                  return <span key="ellipsis-start" className="px-1 text-slate-600">…</span>;
                }
                if (p === totalPages - 1 && currentPage < totalPages - 3) {
                  return <span key="ellipsis-end" className="px-1 text-slate-600">…</span>;
                }
                return null;
              })}

              <button
                type="button"
                onClick={() =>
                  updateUrlParam({ call_page: String(Math.min(totalPages, currentPage + 1)) })
                }
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div ref={pageSizeDropRef} className="relative flex items-center">
              <button
                type="button"
                onClick={() => setPageSizeDropOpen((o) => !o)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1324] border border-slate-700/60 text-xs text-slate-300 font-semibold cursor-pointer"
              >
                <span>{paramPageSize} per page</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${pageSizeDropOpen ? "rotate-180" : ""}`} />
              </button>
              {pageSizeDropOpen && (
                <div className="absolute bottom-full right-0 mb-1 bg-[#0B1324] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[110px]">
                  {[10, 25, 50, 100].map((n) => (
                    <button key={n} type="button"
                      onClick={() => { updateUrlParam({ call_page_size: String(n), call_page: "1" }); setPageSizeDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${paramPageSize === n ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                    >
                      <span>{n} per page</span>
                      {paramPageSize === n && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Call Details Modal */}
      <CallDetailsModal
        isOpen={isModalOpen}
        onClose={closeCallModal}
        call={modalCall}
        employeeName={employeeName}
      />
    </div>
  );
}
