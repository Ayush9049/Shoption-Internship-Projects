"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Users,
  PhoneCall,
  Phone,
  XCircle,
  Clock,
  Coffee,
  Eye,
  Search,
  Download,
  ChevronDown,
  Check,
  Loader2,
  Columns3,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  WarriorPerformanceResponse,
  WarriorPerformanceQueryParams,
  WarriorPerformanceTableItem,
} from "@/types/autodialer-report";
import {
  getWarriorPerformanceReport,
  exportWarriorPerformanceCsv,
  MOCK_WARRIOR_PERFORMANCE_REPORT,
} from "@/lib/autodialer-report-api";
import { useSession } from "@/lib/session";
import { AutodialerCallsDrilldownModal } from "./AutodialerCallsDrilldownModal";
import { AutodialerWarriorsDrilldownModal } from "./AutodialerWarriorsDrilldownModal";
import type { AutodialerCallsDrilldownCategory, AutodialerWarriorsDrilldownStatus } from "@/types/autodialer-drilldown";

interface WarriorPerformanceViewProps {
  dateRange: {
    preset: "today" | "yesterday" | "7d" | "30d" | "custom";
    from: string;
    to: string;
    label: string;
  };
}

export function WarriorPerformanceView({ dateRange }: WarriorPerformanceViewProps) {
  const { addToast } = useSession();

  // Filters state
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [selectedDesignationId, setSelectedDesignationId] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Dropdown open states
  const [isCampaignOpen, setIsCampaignOpen] = useState(false);
  const [isDesignationOpen, setIsDesignationOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isColumnsOpen, setIsColumnsOpen] = useState(false);
  const [isPageSizeOpen, setIsPageSizeOpen] = useState(false);
  const [isMetricOpen, setIsMetricOpen] = useState(false);

  // Chart 2 metric selector ("call_attempts" | "connected_calls")
  const [chartMetric, setChartMetric] = useState<"call_attempts" | "connected_calls">("call_attempts");

  // Sorting & pagination
  const [sortBy, setSortBy] = useState<string>("connected_calls");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Column visibility
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    designation: true,
    campaigns: true,
    assigned_leads: true,
    call_attempts: true,
    connected_calls: true,
    connect_percentage: true,
    unsuccessful: true,
    avg_call_duration: true,
    total_dialing_time: false,
    total_paused_time: false,
  });

  // Selected warrior for detail modal
  const [selectedWarrior, setSelectedWarrior] = useState<WarriorPerformanceTableItem | null>(null);

  // Drilldown modal state for KPI cards
  type WarriorDrilldown =
    | { kind: "calls"; category: AutodialerCallsDrilldownCategory }
    | { kind: "warriors"; status: AutodialerWarriorsDrilldownStatus }
    | null;
  const [warriorDrilldown, setWarriorDrilldown] = useState<WarriorDrilldown>(null);

  // Data & loading states
  const [data, setData] = useState<WarriorPerformanceResponse>(MOCK_WARRIOR_PERFORMANCE_REPORT);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Click outside refs
  const campaignRef = useRef<HTMLDivElement>(null);
  const designationRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const pageSizeRef = useRef<HTMLDivElement>(null);
  const metricRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (campaignRef.current && !campaignRef.current.contains(e.target as Node)) {
        setIsCampaignOpen(false);
      }
      if (designationRef.current && !designationRef.current.contains(e.target as Node)) {
        setIsDesignationOpen(false);
      }
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setIsStatusOpen(false);
      }
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) {
        setIsColumnsOpen(false);
      }
      if (pageSizeRef.current && !pageSizeRef.current.contains(e.target as Node)) {
        setIsPageSizeOpen(false);
      }
      if (metricRef.current && !metricRef.current.contains(e.target as Node)) {
        setIsMetricOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch report data
  const fetchData = useCallback(
    async (overrideParams?: Partial<WarriorPerformanceQueryParams>) => {
      setLoading(true);
      try {
        const params: WarriorPerformanceQueryParams = {
          from: overrideParams?.from ?? dateRange.from,
          to: overrideParams?.to ?? dateRange.to,
          range: overrideParams?.range ?? dateRange.preset,
          campaign_id:
            overrideParams?.campaign_id !== undefined ? overrideParams.campaign_id : selectedCampaignId,
          designation_id:
            overrideParams?.designation_id !== undefined
              ? overrideParams.designation_id
              : selectedDesignationId,
          status: overrideParams?.status ?? selectedStatus,
          search: overrideParams?.search !== undefined ? overrideParams.search : searchQuery,
          sort_by: overrideParams?.sort_by ?? sortBy,
          sort_order: overrideParams?.sort_order ?? sortOrder,
          page: overrideParams?.page ?? currentPage,
          page_size: overrideParams?.page_size ?? pageSize,
        };

        const res = await getWarriorPerformanceReport(params);
        setData(res);
      } catch (err) {
        console.error("Error fetching warrior performance:", err);
        addToast("Failed to load Warrior Performance data.", "error");
      } finally {
        setLoading(false);
      }
    },
    [
      dateRange,
      selectedCampaignId,
      selectedDesignationId,
      selectedStatus,
      searchQuery,
      sortBy,
      sortOrder,
      currentPage,
      pageSize,
      addToast,
    ]
  );

  // Initial load and refetch on date range change
  useEffect(() => {
    fetchData({ page: 1 });
    setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange]);

  // Handlers
  const handleApplyFilters = () => {
    setCurrentPage(1);
    fetchData({ page: 1 });
    addToast("Filters applied.", "success");
  };

  const handleResetFilters = () => {
    setSelectedCampaignId(null);
    setSelectedDesignationId(null);
    setSelectedStatus("all");
    setSearchQuery("");
    setCurrentPage(1);
    fetchData({
      campaign_id: null,
      designation_id: null,
      status: "all",
      search: "",
      page: 1,
    });
    addToast("Filters reset to default.", "info");
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await exportWarriorPerformanceCsv(
        {
          from: dateRange.from,
          to: dateRange.to,
          range: dateRange.preset,
          campaign_id: selectedCampaignId,
          designation_id: selectedDesignationId,
          status: selectedStatus,
          search: searchQuery,
        },
        data.table.items
      );
      addToast("Warrior Performance report exported successfully.", "success");
    } catch {
      addToast("Failed to export Warrior Performance report.", "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSort = (field: string) => {
    let newOrder: "asc" | "desc" = "desc";
    if (sortBy === field) {
      newOrder = sortOrder === "desc" ? "asc" : "desc";
    }
    setSortBy(field);
    setSortOrder(newOrder);
    fetchData({ sort_by: field, sort_order: newOrder });
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > (data.table.pagination.total_pages || 1)) return;
    setCurrentPage(newPage);
    fetchData({ page: newPage });
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
    setIsPageSizeOpen(false);
    fetchData({ page_size: newSize, page: 1 });
  };

  // Safe read with fallbacks
  const cards = data?.cards || MOCK_WARRIOR_PERFORMANCE_REPORT.cards;
  const cardWarriors = cards?.total_warriors || MOCK_WARRIOR_PERFORMANCE_REPORT.cards.total_warriors;
  const cardAttempts = cards?.total_call_attempts || MOCK_WARRIOR_PERFORMANCE_REPORT.cards.total_call_attempts;
  const cardConnected = cards?.connected_calls || MOCK_WARRIOR_PERFORMANCE_REPORT.cards.connected_calls;
  const cardUnsuccessful = cards?.unsuccessful_calls || MOCK_WARRIOR_PERFORMANCE_REPORT.cards.unsuccessful_calls;
  const cardDialing = cards?.total_dialing_time || MOCK_WARRIOR_PERFORMANCE_REPORT.cards.total_dialing_time;
  const cardPaused = cards?.total_paused_time || MOCK_WARRIOR_PERFORMANCE_REPORT.cards.total_paused_time;

  const rawViz = data?.visualizations || MOCK_WARRIOR_PERFORMANCE_REPORT.visualizations;
  const topWarriorsList =
    Array.isArray(rawViz?.top_connected_warriors) && rawViz.top_connected_warriors.length > 0
      ? rawViz.top_connected_warriors
      : MOCK_WARRIOR_PERFORMANCE_REPORT.visualizations.top_connected_warriors;
  const attemptsList =
    Array.isArray(rawViz?.call_attempts_by_warrior) && rawViz.call_attempts_by_warrior.length > 0
      ? rawViz.call_attempts_by_warrior
      : Array.isArray((rawViz as any)?.attempts_by_warrior) && (rawViz as any).attempts_by_warrior.length > 0
      ? (rawViz as any).attempts_by_warrior
      : MOCK_WARRIOR_PERFORMANCE_REPORT.visualizations.call_attempts_by_warrior;
  const connectedVsUnsuccessfulList =
    Array.isArray(rawViz?.connected_vs_unsuccessful) && rawViz.connected_vs_unsuccessful.length > 0
      ? rawViz.connected_vs_unsuccessful
      : MOCK_WARRIOR_PERFORMANCE_REPORT.visualizations.connected_vs_unsuccessful;

  const rawTable = data?.table || MOCK_WARRIOR_PERFORMANCE_REPORT.table;
  const tableItems =
    Array.isArray(rawTable?.items) && rawTable.items.length > 0
      ? rawTable.items
      : MOCK_WARRIOR_PERFORMANCE_REPORT.table.items;
  const tablePagination = rawTable?.pagination || MOCK_WARRIOR_PERFORMANCE_REPORT.table.pagination;

  const rawFilters = data?.filters || MOCK_WARRIOR_PERFORMANCE_REPORT.filters;
  const campaignsList =
    Array.isArray(rawFilters?.available_campaigns) && rawFilters.available_campaigns.length > 0
      ? rawFilters.available_campaigns
      : [];
  const designationsList =
    Array.isArray(rawFilters?.available_designations) && rawFilters.available_designations.length > 0
      ? rawFilters.available_designations
      : MOCK_WARRIOR_PERFORMANCE_REPORT.filters.available_designations;
  const statusesList =
    Array.isArray(rawFilters?.available_statuses) && rawFilters.available_statuses.length > 0
      ? rawFilters.available_statuses
      : MOCK_WARRIOR_PERFORMANCE_REPORT.filters.available_statuses;

  // Selected filter label lookups
  const selectedCampaignName =
    campaignsList.find((c) => c.id === selectedCampaignId)?.name || "All Campaigns";
  const selectedDesignationName =
    designationsList.find((d) => d.id === selectedDesignationId)?.title || "All Designations";
  const selectedStatusLabel =
    statusesList.find((s) => s.key === selectedStatus)?.label || "All Status";

  // Data for chart 2 (attempts or connected calls)
  const chart2Data = attemptsList.map((item: any) => ({
    short_name: item.short_name || item.employee_name || "Warrior",
    value: chartMetric === "call_attempts" ? (item.call_attempts ?? 0) : (item.connected_calls ?? 0),
    full_name: item.employee_name || "Warrior",
  }));

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------- */}
      {/* 1. FILTER BAR                                                 */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Campaign Dropdown */}
          <div className="relative" ref={campaignRef}>
            <button
              type="button"
              onClick={() => setIsCampaignOpen(!isCampaignOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[140px]"
            >
              <span className="truncate">{selectedCampaignName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isCampaignOpen && (
              <div className="absolute left-0 mt-1.5 w-56 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCampaignId(null);
                    setIsCampaignOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                    selectedCampaignId === null
                      ? "text-blue-400 font-semibold bg-blue-500/10"
                      : "text-slate-300"
                  }`}
                >
                  <span>All Campaigns</span>
                  {selectedCampaignId === null && <Check className="w-3.5 h-3.5" />}
                </button>
                {campaignsList.map((camp) => (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => {
                      setSelectedCampaignId(camp.id);
                      setIsCampaignOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedCampaignId === camp.id
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300"
                    }`}
                  >
                    <span className="truncate">{camp.name}</span>
                    {selectedCampaignId === camp.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Designation Dropdown */}
          <div className="relative" ref={designationRef}>
            <button
              type="button"
              onClick={() => setIsDesignationOpen(!isDesignationOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[140px]"
            >
              <span className="truncate">{selectedDesignationName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isDesignationOpen && (
              <div className="absolute left-0 mt-1.5 w-56 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDesignationId(null);
                    setIsDesignationOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                    selectedDesignationId === null
                      ? "text-blue-400 font-semibold bg-blue-500/10"
                      : "text-slate-300"
                  }`}
                >
                  <span>All Designations</span>
                  {selectedDesignationId === null && <Check className="w-3.5 h-3.5" />}
                </button>
                {designationsList.map((desig) => (
                  <button
                    key={desig.id}
                    type="button"
                    onClick={() => {
                      setSelectedDesignationId(desig.id);
                      setIsDesignationOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedDesignationId === desig.id
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300"
                    }`}
                  >
                    <span className="truncate">{desig.title}</span>
                    {selectedDesignationId === desig.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Status Dropdown */}
          <div className="relative" ref={statusRef}>
            <button
              type="button"
              onClick={() => setIsStatusOpen(!isStatusOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[120px]"
            >
              <span className="truncate">{selectedStatusLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isStatusOpen && (
              <div className="absolute left-0 mt-1.5 w-44 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1">
                {statusesList.map((status) => (
                  <button
                    key={status.key}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(status.key);
                      setIsStatusOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedStatus === status.key
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300"
                    }`}
                  >
                    <span>{status.label}</span>
                    {selectedStatus === status.key && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>


          {/* Search Employee Input */}
          <div className="relative min-w-[200px] sm:min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search employee..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleApplyFilters()}
              className="w-full bg-[#090F1E] border border-slate-700/70 rounded-xl pl-8 pr-7 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  fetchData({ search: "" });
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Action Buttons: Reset, Apply, Export Report */}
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
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
            ) : (
              <Download className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. 6 KPI CARDS WITH % DELTAS                                  */}
      {/* ------------------------------------------------------------- */}
      {loading ? (
        <div className="flex items-center justify-center py-20 space-x-2">
          <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
          <span className="text-sm text-slate-400">Loading Warrior Performance data…</span>
        </div>
      ) : (<>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Card 1: Total Warriors */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-blue-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setWarriorDrilldown({ kind: "warriors", status: "all" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-blue-600/15 border border-blue-500/20 text-blue-400 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cardWarriors.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Total Warriors</div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>&uarr;</span>
            <span>{cardWarriors.delta_formatted}</span>
          </div>
        </div>

        {/* Card 2: Total Call Attempts */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-cyan-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setWarriorDrilldown({ kind: "calls", category: "all" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
            <PhoneCall className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cardAttempts.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Total Call Attempts</div>
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">{dateRange.label}</div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>&uarr;</span>
            <span>{cardAttempts.delta_formatted}</span>
          </div>
        </div>

        {/* Card 3: Connected Calls */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-emerald-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setWarriorDrilldown({ kind: "calls", category: "connected" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-emerald-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Phone className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cardConnected.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Connected Calls</div>
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">{dateRange.label}</div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>&uarr;</span>
            <span>{cardConnected.delta_formatted}</span>
          </div>
        </div>

        {/* Card 4: Unsuccessful Calls */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-rose-500/40 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden cursor-pointer transition-all"
          onClick={() => setWarriorDrilldown({ kind: "calls", category: "unsuccessful" })}
        >
          <Eye className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-600 group-hover:text-rose-400 transition-colors" />
          <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/20 text-rose-400 flex items-center justify-center">
            <XCircle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cardUnsuccessful.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Unsuccessful</div>
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">{dateRange.label}</div>
          </div>
          <div className="text-xs font-semibold text-rose-400 flex items-center space-x-1">
            <span>&darr;</span>
            <span>{cardUnsuccessful.delta_formatted}</span>
          </div>
        </div>

        {/* Card 5: Total Dialing Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/20 text-purple-400 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cardDialing.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Total Dialing Time</div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>&uarr;</span>
            <span>{cardDialing.delta_formatted}</span>
          </div>
        </div>

        {/* Card 6: Total Paused Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 relative overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/20 text-amber-400 flex items-center justify-center">
            <Coffee className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cardPaused.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Total Paused Time</div>
          </div>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>&darr;</span>
            <span>{cardPaused.delta_formatted}</span>
          </div>
        </div>

      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. VISUALIZATIONS GRID (3 CARDS)                              */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Top Warriors by Connected Calls */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold text-white tracking-tight">
              Top Warriors by Connected Calls
            </h3>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById("warrior-table-section");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center space-x-1 transition-colors cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4 flex-1 flex flex-col justify-around">
            {topWarriorsList.map((warrior, idx) => (
              <div key={warrior.employee_id ?? idx} className="flex items-center justify-between space-x-3">
                {/* Avatar */}
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm"
                  style={{ backgroundColor: warrior.avatar_color }}
                >
                  {warrior.initials}
                </div>

                {/* Name & Designation */}
                <div className="w-32 sm:w-36 shrink-0 truncate">
                  <div className="text-xs font-bold text-white truncate">{warrior.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{warrior.designation}</div>
                </div>

                {/* Horizontal Progress Bar */}
                <div className="flex-1 h-2 rounded-full bg-slate-800/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(8, warrior.progress_pct))}%` }}
                  />
                </div>

                {/* Connected calls count */}
                <div className="text-xs font-bold text-white shrink-0 w-8 text-right">
                  {warrior.connected_calls}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Call Attempts by Warrior */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-white tracking-tight">
              Call Attempts by Warrior
            </h3>

            {/* Metric switcher */}
            <div className="relative" ref={metricRef}>
              <button
                type="button"
                onClick={() => setIsMetricOpen(!isMetricOpen)}
                className="inline-flex items-center space-x-1.5 px-2.5 py-1 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-lg text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
              >
                <span>
                  {chartMetric === "call_attempts" ? "Call Attempts" : "Connected Calls"}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isMetricOpen && (
                <div className="absolute right-0 mt-1 w-36 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-20 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setChartMetric("call_attempts");
                      setIsMetricOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs ${
                      chartMetric === "call_attempts"
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    Call Attempts
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChartMetric("connected_calls");
                      setIsMetricOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs ${
                      chartMetric === "connected_calls"
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    Connected Calls
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="h-[210px] w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chart2Data}
                margin={{ top: 15, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="#1E293B" strokeDasharray="3 3" />
                <XAxis
                  dataKey="short_name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94A3B8", fontSize: 10 }}
                />
                <YAxis
                  domain={[0, 200]}
                  ticks={[0, 50, 100, 150, 200]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 10 }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255, 255, 255, 0.03)" }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#0B1324] border border-slate-700/90 rounded-xl p-2.5 shadow-xl text-xs space-y-1">
                          <div className="font-bold text-white">{d.full_name}</div>
                          <div className="text-cyan-400 font-semibold">
                            {chartMetric === "call_attempts" ? "Attempts" : "Connected"}: {d.value}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="value"
                  fill="#00A3FF"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Card 3: Connected vs Unsuccessful Calls */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-white tracking-tight">
              Connected vs Unsuccessful Calls
            </h3>

            {/* Custom Legend */}
            <div className="flex items-center space-x-3 text-[10px] text-slate-300">
              <div className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                <span>Connected</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F43F5E]" />
                <span>Unsuccessful</span>
              </div>
            </div>
          </div>

          <div className="h-[210px] w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={connectedVsUnsuccessfulList}
                margin={{ top: 15, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="#1E293B" strokeDasharray="3 3" />
                <XAxis
                  dataKey="short_name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94A3B8", fontSize: 10 }}
                />
                <YAxis
                  domain={[0, 200]}
                  ticks={[0, 50, 100, 150, 200]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 10 }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255, 255, 255, 0.03)" }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#0B1324] border border-slate-700/90 rounded-xl p-2.5 shadow-xl text-xs space-y-1">
                          <div className="font-bold text-white">{d.employee_name}</div>
                          <div className="text-emerald-400">Connected: {d.connected}</div>
                          <div className="text-rose-400">Unsuccessful: {d.unsuccessful}</div>
                          <div className="text-slate-400 text-[10px]">Total Attempts: {d.call_attempts}</div>
                          <div className="text-cyan-400 text-[10px]">Connect %: {d.connect_percentage}%</div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="connected"
                  stackId="calls"
                  fill="#10B981"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="unsuccessful"
                  stackId="calls"
                  fill="#F43F5E"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. WARRIOR PERFORMANCE DETAILS TABLE                          */}
      {/* ------------------------------------------------------------- */}
      <div
        id="warrior-table-section"
        className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-white tracking-tight">
            Warrior Performance Details
          </h2>

          {/* Columns Toggle Button */}
          <div className="relative" ref={columnsRef}>
            <button
              type="button"
              onClick={() => setIsColumnsOpen(!isColumnsOpen)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-semibold text-slate-300 transition-colors cursor-pointer shadow-inner"
            >
              <Columns3 className="w-3.5 h-3.5 text-slate-400" />
              <span>Columns</span>
            </button>

            {isColumnsOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 p-3 space-y-2 text-xs">
                <div className="font-bold text-slate-200 border-b border-slate-800 pb-1.5 text-[11px]">
                  Toggle Visible Columns
                </div>
                {Object.entries({
                  designation: "Designation",
                  campaigns: "Campaigns",
                  assigned_leads: "Assigned Leads",
                  call_attempts: "Call Attempts",
                  connected_calls: "Connected Calls",
                  connect_percentage: "Connect %",
                  unsuccessful: "Unsuccessful",
                  avg_call_duration: "Avg Call Duration",
                  total_dialing_time: "Total Dialing Time",
                  total_paused_time: "Total Paused Time",
                }).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center space-x-2 text-slate-300 hover:text-white cursor-pointer py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={visibleColumns[key] ?? true}
                      onChange={(e) =>
                        setVisibleColumns((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                      className="rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/90 text-slate-400 font-semibold text-[10px] uppercase tracking-wider">
                <th className="py-3 pr-3 cursor-pointer" onClick={() => handleSort("rank")}>
                  <div className="flex items-center space-x-1">
                    <span>#</span>
                    {sortBy === "rank" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                  </div>
                </th>
                <th className="py-3 px-3 cursor-pointer" onClick={() => handleSort("name")}>
                  <div className="flex items-center space-x-1">
                    <span>EMPLOYEE</span>
                    {sortBy === "name" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                  </div>
                </th>
                {visibleColumns.designation && (
                  <th className="py-3 px-3 cursor-pointer" onClick={() => handleSort("designation")}>
                    <div className="flex items-center space-x-1">
                      <span>DESIGNATION</span>
                      {sortBy === "designation" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.campaigns && (
                  <th className="py-3 px-3 text-center cursor-pointer" onClick={() => handleSort("campaigns_count")}>
                    <div className="flex items-center justify-center space-x-1">
                      <span>CAMPAIGNS</span>
                      {sortBy === "campaigns_count" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.assigned_leads && (
                  <th className="py-3 px-3 text-center cursor-pointer" onClick={() => handleSort("assigned_leads")}>
                    <div className="flex items-center justify-center space-x-1">
                      <span>ASSIGNED LEADS</span>
                      {sortBy === "assigned_leads" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.call_attempts && (
                  <th className="py-3 px-3 text-center cursor-pointer" onClick={() => handleSort("call_attempts")}>
                    <div className="flex items-center justify-center space-x-1">
                      <span>CALL ATTEMPTS</span>
                      {sortBy === "call_attempts" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.connected_calls && (
                  <th className="py-3 px-3 text-center cursor-pointer" onClick={() => handleSort("connected_calls")}>
                    <div className="flex items-center justify-center space-x-1">
                      <span>CONNECTED CALLS</span>
                      {sortBy === "connected_calls" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.connect_percentage && (
                  <th className="py-3 px-3 text-left cursor-pointer" onClick={() => handleSort("connect_percentage")}>
                    <div className="flex items-center space-x-1">
                      <span>CONNECT %</span>
                      {sortBy === "connect_percentage" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.unsuccessful && (
                  <th className="py-3 px-3 text-center cursor-pointer" onClick={() => handleSort("unsuccessful")}>
                    <div className="flex items-center justify-center space-x-1">
                      <span>UNSUCCESSFUL</span>
                      {sortBy === "unsuccessful" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.avg_call_duration && (
                  <th className="py-3 px-3 text-center cursor-pointer" onClick={() => handleSort("avg_duration")}>
                    <div className="flex items-center justify-center space-x-1">
                      <span>AVG CALL DURATION</span>
                      {sortBy === "avg_duration" && <ArrowUpDown className="w-2.5 h-2.5 text-blue-400" />}
                    </div>
                  </th>
                )}
                {visibleColumns.total_dialing_time && (
                  <th className="py-3 px-3 text-center">TOTAL DIALING TIME</th>
                )}
                {visibleColumns.total_paused_time && (
                  <th className="py-3 pl-3 text-center">TOTAL PAUSED TIME</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {tableItems.map((item, idx) => {
                const emp = item?.employee || {
                  id: (item as any)?.id ?? idx + 1,
                  name: (item as any)?.name ?? (item as any)?.employee_name ?? "Warrior",
                  initials: "W",
                  avatar_color: "#6366F1",
                };
                const empName = emp.name || (item as any)?.employee_name || "Warrior";
                const empInitials =
                  emp.initials ||
                  empName
                    .split(" ")
                    .map((n: string) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase() ||
                  "W";
                const avatarColor = emp.avatar_color || "#6366F1";

                return (
                  <tr
                    key={emp.id ?? idx}
                    onClick={() => setSelectedWarrior(item)}
                    className="hover:bg-slate-800/30 transition-colors cursor-pointer"
                  >
                    {/* Rank */}
                    <td className="py-3.5 pr-3 text-slate-500 font-semibold">{item.rank ?? idx + 1}</td>

                    {/* Employee: Avatar + Name */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center space-x-2.5">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 shadow-sm"
                          style={{ backgroundColor: avatarColor }}
                        >
                          {empInitials}
                        </div>
                        <span className="font-bold text-white hover:text-blue-400 transition-colors">
                          {empName}
                        </span>
                      </div>
                    </td>

                  {/* Designation */}
                  {visibleColumns.designation && (
                    <td className="py-3.5 px-3 text-slate-300 whitespace-nowrap">
                      {item.designation}
                    </td>
                  )}

                  {/* Campaigns */}
                  {visibleColumns.campaigns && (
                    <td className="py-3.5 px-3 text-center text-slate-300 font-medium">
                      {item.campaigns_count}
                    </td>
                  )}

                  {/* Assigned Leads */}
                  {visibleColumns.assigned_leads && (
                    <td className="py-3.5 px-3 text-center text-slate-300 font-medium">
                      {item.assigned_leads}
                    </td>
                  )}

                  {/* Call Attempts */}
                  {visibleColumns.call_attempts && (
                    <td className="py-3.5 px-3 text-center text-slate-300 font-medium">
                      {item.call_attempts}
                    </td>
                  )}

                  {/* Connected Calls */}
                  {visibleColumns.connected_calls && (
                    <td className="py-3.5 px-3 text-center font-bold text-white">
                      {item.connected_calls}
                    </td>
                  )}

                  {/* Connect % with inline progress bar */}
                  {visibleColumns.connect_percentage && (
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-white w-9">
                          {Math.round(item.connect_percentage)}%
                        </span>
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#10B981] rounded-full"
                            style={{ width: `${item.connect_percentage}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  )}

                  {/* Unsuccessful in reddish/rose text */}
                  {visibleColumns.unsuccessful && (
                    <td className="py-3.5 px-3 text-center font-bold text-rose-400">
                      {item.unsuccessful}
                    </td>
                  )}

                  {/* Avg Call Duration */}
                  {visibleColumns.avg_call_duration && (
                    <td className="py-3.5 px-3 text-center font-mono text-slate-300">
                      {item.avg_call_duration_formatted}
                    </td>
                  )}

                  {/* Total Dialing Time */}
                  {visibleColumns.total_dialing_time && (
                    <td className="py-3.5 px-3 text-center font-mono text-slate-300">
                      {item.total_dialing_time_formatted}
                    </td>
                  )}

                  {/* Total Paused Time */}
                  {visibleColumns.total_paused_time && (
                    <td className="py-3.5 pl-3 text-center font-mono text-amber-400">
                      {item.total_paused_time_formatted}
                    </td>
                  )}
                </tr>
              );
            })}
            </tbody>

          </table>
        </div>

        {/* Pagination Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-800/80 mt-2 text-xs">
          <div className="text-slate-400">
            Showing{" "}
            <span className="font-bold text-white">
              {tablePagination.showing_from ?? 0} - {tablePagination.showing_to ?? 0}
            </span>{" "}
            of <span className="font-bold text-white">{tablePagination.total_records ?? 0}</span>
          </div>

          <div className="flex items-center space-x-3">
            {/* Page number buttons */}
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage <= 1}
                className="w-7 h-7 rounded-lg bg-[#090F1E] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {Array.from({ length: tablePagination.total_pages || 1 }, (_, i) => i + 1).map(
                (pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      currentPage === pageNum
                        ? "bg-[#1D68FE] text-white shadow-sm"
                        : "bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage >= (tablePagination.total_pages || 1)}
                className="w-7 h-7 rounded-lg bg-[#090F1E] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Page Size selector */}
            <div className="relative" ref={pageSizeRef}>
              <button
                type="button"
                onClick={() => setIsPageSizeOpen(!isPageSizeOpen)}
                className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-800 rounded-lg text-xs text-slate-300 font-medium cursor-pointer"
              >
                <span>{pageSize}/page</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {isPageSizeOpen && (
                <div className="absolute right-0 bottom-full mb-1 w-24 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1">
                  {[10, 25, 50].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handlePageSizeChange(size)}
                      className={`w-full text-left px-3 py-1.5 text-xs ${
                        pageSize === size
                          ? "text-blue-400 font-semibold bg-blue-500/10"
                          : "text-slate-300 hover:bg-slate-800/70"
                      }`}
                    >
                      {size}/page
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      </>)}

      {/* ------------------------------------------------------------- */}
      {/* 5. EMPLOYEE DETAIL MODAL                                      */}
      {/* ------------------------------------------------------------- */}
      {/* KPI Card Drilldown Modals */}
      {warriorDrilldown?.kind === "calls" && (
        <AutodialerCallsDrilldownModal
          category={warriorDrilldown.category}
          from={dateRange.from}
          to={dateRange.to}
          campaignId={selectedCampaignId}
          designationId={selectedDesignationId}
          onClose={() => setWarriorDrilldown(null)}
        />
      )}
      {warriorDrilldown?.kind === "warriors" && (
        <AutodialerWarriorsDrilldownModal
          status={warriorDrilldown.status}
          from={dateRange.from}
          to={dateRange.to}
          campaignId={selectedCampaignId}
          designationId={selectedDesignationId}
          onClose={() => setWarriorDrilldown(null)}
        />
      )}

      {selectedWarrior && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 shadow-md"
                  style={{ backgroundColor: selectedWarrior.employee.avatar_color }}
                >
                  {selectedWarrior.employee.initials}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {selectedWarrior.employee.name}
                  </h3>
                  <p className="text-xs text-slate-400">{selectedWarrior.designation}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWarrior(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  RANK
                </span>
                <p className="text-base font-extrabold text-white">#{selectedWarrior.rank}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  CAMPAIGNS
                </span>
                <p className="text-base font-extrabold text-white">
                  {selectedWarrior.campaigns_count}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  CALL ATTEMPTS
                </span>
                <p className="text-base font-extrabold text-cyan-400">
                  {selectedWarrior.call_attempts}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  CONNECTED CALLS
                </span>
                <p className="text-base font-extrabold text-emerald-400">
                  {selectedWarrior.connected_calls}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  CONNECT %
                </span>
                <p className="text-base font-extrabold text-white">
                  {selectedWarrior.connect_percentage}%
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  UNSUCCESSFUL
                </span>
                <p className="text-base font-extrabold text-rose-400">
                  {selectedWarrior.unsuccessful}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  AVG DURATION
                </span>
                <p className="text-sm font-mono font-bold text-slate-200">
                  {selectedWarrior.avg_call_duration_formatted}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070D19] border border-slate-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  DIALING TIME
                </span>
                <p className="text-sm font-mono font-bold text-purple-400">
                  {selectedWarrior.total_dialing_time_formatted}
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedWarrior(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
