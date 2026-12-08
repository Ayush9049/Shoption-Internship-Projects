"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  PhoneCall,
  PhoneOff,
  Clock,
  CheckCircle2,
  Hourglass,
  Trophy,
  Eye,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Download,
  Check,
  Columns as ColumnsIcon,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  Calendar,
  AlertCircle,
  FileSpreadsheet,
  User,
  Hash,
  Activity,
  Layers,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  LeadOutcomesResponse,
  LeadOutcomesQueryParams,
  LeadOutcomesTableItem,
  DateRangeOption,
} from "@/types/autodialer-report";
import {
  getLeadOutcomesReport,
  exportLeadOutcomesCsv,
  MOCK_LEAD_OUTCOMES_REPORT,
} from "@/lib/autodialer-report-api";
import { AutodialerCallsDrilldownModal } from "./AutodialerCallsDrilldownModal";
import { AutodialerLeadsDrilldownModal } from "./AutodialerLeadsDrilldownModal";
import type {
  AutodialerCallsDrilldownCategory,
  AutodialerLeadsDrilldownCategory,
} from "@/types/autodialer-drilldown";

interface LeadOutcomesViewProps {
  dateRange: DateRangeOption;
}

export function LeadOutcomesView({ dateRange }: LeadOutcomesViewProps) {
  // Report state
  const [data, setData] = useState<LeadOutcomesResponse>(MOCK_LEAD_OUTCOMES_REPORT);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);

  // Filter dropdown state
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedDesignationId, setSelectedDesignationId] = useState<number | null>(null);
  const [selectedOutcome, setSelectedOutcome] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Dropdown open states
  const [isCampaignOpen, setIsCampaignOpen] = useState<boolean>(false);
  const [isEmployeeOpen, setIsEmployeeOpen] = useState<boolean>(false);
  const [isDesignationOpen, setIsDesignationOpen] = useState<boolean>(false);
  const [isOutcomeOpen, setIsOutcomeOpen] = useState<boolean>(false);
  const [isColumnsOpen, setIsColumnsOpen] = useState<boolean>(false);
  const [isPageSizeOpen, setIsPageSizeOpen] = useState<boolean>(false);

  // Timeframes / metrics dropdowns for charts
  const [trendTimeframe, setTrendTimeframe] = useState<"Daily" | "Weekly" | "Monthly">("Daily");
  const [isTrendTimeframeOpen, setIsTrendTimeframeOpen] = useState<boolean>(false);
  const [distributionMetric, setDistributionMetric] = useState<string>("Total Calls");
  const [isDistributionMetricOpen, setIsDistributionMetricOpen] = useState<boolean>(false);
  const [campaignMetric, setCampaignMetric] = useState<string>("Total Calls");
  const [isCampaignMetricOpen, setIsCampaignMetricOpen] = useState<boolean>(false);
  const [topOutcomesMetric, setTopOutcomesMetric] = useState<string>("Total Calls");
  const [isTopOutcomesMetricOpen, setIsTopOutcomesMetricOpen] = useState<boolean>(false);

  // Table sorting & pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [sortBy, setSortBy] = useState<string>("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Selected lead outcome item for details modal
  const [selectedItem, setSelectedItem] = useState<LeadOutcomesTableItem | null>(null);

  // Drilldown modal state for KPI cards
  type LeadDrilldown =
    | { kind: "calls"; category: AutodialerCallsDrilldownCategory }
    | { kind: "leads"; category: AutodialerLeadsDrilldownCategory }
    | null;
  const [leadDrilldown, setLeadDrilldown] = useState<LeadDrilldown>(null);

  // Column visibility
  const [visibleColumns, setVisibleColumns] = useState<{ [key: string]: boolean }>({
    rank: true,
    dateTime: true,
    leadName: true,
    phoneNumber: true,
    campaign: true,
    employee: true,
    callDuration: true,
    outcome: true,
    leadStatus: true,
  });

  // Dropdown refs for click-outside
  const campaignRef = useRef<HTMLDivElement>(null);
  const employeeRef = useRef<HTMLDivElement>(null);
  const designationRef = useRef<HTMLDivElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const pageSizeRef = useRef<HTMLDivElement>(null);
  const trendTimeframeRef = useRef<HTMLDivElement>(null);
  const distributionMetricRef = useRef<HTMLDivElement>(null);
  const campaignMetricRef = useRef<HTMLDivElement>(null);
  const topOutcomesMetricRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (campaignRef.current && !campaignRef.current.contains(e.target as Node)) {
        setIsCampaignOpen(false);
      }
      if (employeeRef.current && !employeeRef.current.contains(e.target as Node)) {
        setIsEmployeeOpen(false);
      }
      if (designationRef.current && !designationRef.current.contains(e.target as Node)) {
        setIsDesignationOpen(false);
      }
      if (outcomeRef.current && !outcomeRef.current.contains(e.target as Node)) {
        setIsOutcomeOpen(false);
      }
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) {
        setIsColumnsOpen(false);
      }
      if (pageSizeRef.current && !pageSizeRef.current.contains(e.target as Node)) {
        setIsPageSizeOpen(false);
      }
      if (trendTimeframeRef.current && !trendTimeframeRef.current.contains(e.target as Node)) {
        setIsTrendTimeframeOpen(false);
      }
      if (distributionMetricRef.current && !distributionMetricRef.current.contains(e.target as Node)) {
        setIsDistributionMetricOpen(false);
      }
      if (campaignMetricRef.current && !campaignMetricRef.current.contains(e.target as Node)) {
        setIsCampaignMetricOpen(false);
      }
      if (topOutcomesMetricRef.current && !topOutcomesMetricRef.current.contains(e.target as Node)) {
        setIsTopOutcomesMetricOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch report data
  const fetchReport = useCallback(
    async (overrideParams?: Partial<LeadOutcomesQueryParams>) => {
      setLoading(true);
      try {
        const params: LeadOutcomesQueryParams = {
          from: overrideParams?.from ?? dateRange.from,
          to: overrideParams?.to ?? dateRange.to,
          range: overrideParams?.range ?? dateRange.preset,
          campaign_id:
            overrideParams?.campaign_id !== undefined
              ? overrideParams.campaign_id
              : selectedCampaignId,
          user_id:
            overrideParams?.user_id !== undefined ? overrideParams.user_id : selectedUserId,
          designation_id:
            overrideParams?.designation_id !== undefined
              ? overrideParams.designation_id
              : selectedDesignationId,
          outcome:
            overrideParams?.outcome !== undefined ? overrideParams.outcome : selectedOutcome,
          search:
            overrideParams?.search !== undefined ? overrideParams.search : searchQuery,
          sort_by: overrideParams?.sort_by !== undefined ? overrideParams.sort_by : sortBy,
          sort_order:
            overrideParams?.sort_order !== undefined ? overrideParams.sort_order : sortOrder,
          page: overrideParams?.page !== undefined ? overrideParams.page : currentPage,
          page_size:
            overrideParams?.page_size !== undefined ? overrideParams.page_size : pageSize,
        };

        const res = await getLeadOutcomesReport(params);
        setData(res);
      } catch (err) {
        console.error("Error fetching lead outcomes report:", err);
      } finally {
        setLoading(false);
      }
    },
    [
      dateRange.from,
      dateRange.to,
      dateRange.preset,
      selectedCampaignId,
      selectedUserId,
      selectedDesignationId,
      selectedOutcome,
      searchQuery,
      sortBy,
      sortOrder,
      currentPage,
      pageSize,
    ]
  );

  // Trigger fetch when dateRange changes
  useEffect(() => {
    fetchReport();
  }, [dateRange.from, dateRange.to, dateRange.preset]);

  // Apply button handler
  const handleApplyFilters = () => {
    setCurrentPage(1);
    fetchReport({ page: 1 });
  };

  // Reset button handler
  const handleResetFilters = () => {
    setSelectedCampaignId(null);
    setSelectedUserId(null);
    setSelectedDesignationId(null);
    setSelectedOutcome("all");
    setSearchQuery("");
    setCurrentPage(1);
    fetchReport({
      campaign_id: null,
      user_id: null,
      designation_id: null,
      outcome: "all",
      search: "",
      page: 1,
    });
  };

  // Export CSV handler
  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await exportLeadOutcomesCsv(
        {
          from: dateRange.from,
          to: dateRange.to,
          range: dateRange.preset,
          campaign_id: selectedCampaignId,
          user_id: selectedUserId,
          designation_id: selectedDesignationId,
          outcome: selectedOutcome,
          search: searchQuery,
          sort_by: sortBy,
          sort_order: sortOrder,
        },
        data?.table?.items || []
      );
    } catch (err) {
      console.error("Error exporting lead outcomes CSV:", err);
    } finally {
      setExporting(false);
    }
  };

  // Sorting handler
  const handleSort = (field: string) => {
    let newOrder: "asc" | "desc" = "desc";
    if (sortBy === field) {
      newOrder = sortOrder === "asc" ? "desc" : "asc";
    }
    setSortBy(field);
    setSortOrder(newOrder);
    fetchReport({ sort_by: field, sort_order: newOrder, page: 1 });
    setCurrentPage(1);
  };

  // Pagination handler
  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    fetchReport({ page: newPage });
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
    setIsPageSizeOpen(false);
    fetchReport({ page_size: newSize, page: 1 });
  };

  // Safe fallback objects
  const cards = data?.cards || MOCK_LEAD_OUTCOMES_REPORT.cards;
  const visualizations = data?.visualizations || MOCK_LEAD_OUTCOMES_REPORT.visualizations;
  const table = data?.table || MOCK_LEAD_OUTCOMES_REPORT.table;
  const filters = data?.filters || MOCK_LEAD_OUTCOMES_REPORT.filters;

  const distributionItems = visualizations?.lead_outcome_distribution?.items || [];
  const outcomeTrend = visualizations?.outcome_trend || [];

  // Transformed Outcome Trend by timeframe (Daily, Weekly, Monthly)
  const filteredOutcomeTrend = useMemo(() => {
    if (trendTimeframe === "Daily") {
      return outcomeTrend;
    }

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const map = new Map<
      string,
      {
        formatted_date: string;
        sortTime: number;
        connected: number;
        no_answer: number;
        busy: number;
        not_interested: number;
      }
    >();

    outcomeTrend.forEach((item) => {
      const dateStr = item.date;
      if (!dateStr) return;
      const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
      if (isNaN(d.getTime())) return;

      let key = dateStr;
      let label = item.formatted_date || dateStr;
      let sortTime = d.getTime();

      if (trendTimeframe === "Monthly") {
        const mon = monthNames[d.getMonth()];
        const year = d.getFullYear();
        key = `${year}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        label = `${mon} ${year}`;
        sortTime = new Date(year, d.getMonth(), 1).getTime();
      } else if (trendTimeframe === "Weekly") {
        const day = d.getDay();
        const diffToMonday = (day === 0 ? -6 : 1) - day;
        const monday = new Date(d);
        monday.setDate(d.getDate() + diffToMonday);
        monday.setHours(0, 0, 0, 0);

        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);

        const mMon = monthNames[monday.getMonth()];
        const sMon = monthNames[sunday.getMonth()];
        const mDate = String(monday.getDate()).padStart(2, "0");
        const sDate = String(sunday.getDate()).padStart(2, "0");
        label = mMon === sMon ? `${mDate} - ${sDate} ${mMon}` : `${mDate} ${mMon} - ${sDate} ${sMon}`;
        key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${mDate}`;
        sortTime = monday.getTime();
      }

      const existing = map.get(key) || {
        formatted_date: label,
        sortTime,
        connected: 0,
        no_answer: 0,
        busy: 0,
        not_interested: 0,
      };

      existing.connected += item.connected ?? 0;
      existing.no_answer += item.no_answer ?? 0;
      existing.busy += item.busy ?? 0;
      existing.not_interested += item.not_interested ?? 0;
      map.set(key, existing);
    });

    return Array.from(map.values())
      .sort((a, b) => a.sortTime - b.sortTime)
      .map((g) => ({
        date: g.formatted_date,
        formatted_date: g.formatted_date,
        connected: g.connected,
        no_answer: g.no_answer,
        busy: g.busy,
        not_interested: g.not_interested,
      }));
  }, [outcomeTrend, trendTimeframe]);

  const maxOutcomeTrendVal = useMemo(() => {
    let max = 0;
    filteredOutcomeTrend.forEach((item) => {
      max = Math.max(max, item.connected ?? 0, item.no_answer ?? 0, item.busy ?? 0, item.not_interested ?? 0);
    });
    return Math.max(200, Math.ceil(max * 1.15));
  }, [filteredOutcomeTrend]);
  const outcomeByCampaign = visualizations?.leads_outcome_by_campaign || [];
  const topOutcomes = visualizations?.top_outcomes_by_count || [];
  const topCampaigns = visualizations?.top_campaigns_by_connect_rate || [];
  const leadStatusItems = visualizations?.outcome_by_lead_status?.items || [];
  const tableItems = table?.items || [];
  const pagination = table?.pagination || {
    total_records: tableItems.length,
    page: 1,
    page_size: 10,
    total_pages: 1,
    showing_from: 1,
    showing_to: tableItems.length,
  };

  // Selected filter labels
  const selectedCampaignName =
    filters?.available_campaigns?.find((c) => c.id === selectedCampaignId)?.name ||
    "All Campaigns";
  const selectedEmployeeName =
    filters?.available_employees?.find((e) => e.id === selectedUserId)?.name ||
    "All Employees";
  const selectedDesignationTitle =
    filters?.available_designations?.find((d) => d.id === selectedDesignationId)?.title ||
    "All Designations";
  const selectedOutcomeLabel =
    filters?.available_outcomes?.find((o) => o.key === selectedOutcome)?.label ||
    "All Outcomes";

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------- */}
      {/* 1. FILTER BAR                                                 */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Dropdowns & Search */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Campaign Filter */}
          <div className="relative" ref={campaignRef}>
            <button
              type="button"
              onClick={() => setIsCampaignOpen(!isCampaignOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-medium text-slate-200 transition-all cursor-pointer min-w-[145px]"
            >
              <span className="truncate">{selectedCampaignName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 opacity-70 shrink-0" />
            </button>
            {isCampaignOpen && (
              <div className="absolute left-0 mt-2 w-56 bg-[#0B1324] border border-slate-700/80 rounded-2xl shadow-2xl z-30 py-1.5 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCampaignId(null);
                    setIsCampaignOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                    selectedCampaignId === null
                      ? "text-blue-400 font-semibold bg-blue-500/10"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <span>All Campaigns</span>
                  {selectedCampaignId === null && <Check className="w-3.5 h-3.5 text-blue-400" />}
                </button>
                {filters?.available_campaigns?.map((camp) => (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => {
                      setSelectedCampaignId(camp.id);
                      setIsCampaignOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                      selectedCampaignId === camp.id
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <span className="truncate">{camp.name}</span>
                    {selectedCampaignId === camp.id && (
                      <Check className="w-3.5 h-3.5 text-blue-400" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Employee Filter */}
          <div className="relative" ref={employeeRef}>
            <button
              type="button"
              onClick={() => setIsEmployeeOpen(!isEmployeeOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-medium text-slate-200 transition-all cursor-pointer min-w-[145px]"
            >
              <span className="truncate">{selectedEmployeeName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 opacity-70 shrink-0" />
            </button>
            {isEmployeeOpen && (
              <div className="absolute left-0 mt-2 w-56 bg-[#0B1324] border border-slate-700/80 rounded-2xl shadow-2xl z-30 py-1.5 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserId(null);
                    setIsEmployeeOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                    selectedUserId === null
                      ? "text-blue-400 font-semibold bg-blue-500/10"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <span>All Employees</span>
                  {selectedUserId === null && <Check className="w-3.5 h-3.5 text-blue-400" />}
                </button>
                {filters?.available_employees?.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(emp.id);
                      setIsEmployeeOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                      selectedUserId === emp.id
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <span className="truncate">{emp.name}</span>
                    {selectedUserId === emp.id && (
                      <Check className="w-3.5 h-3.5 text-blue-400" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Designation Filter */}
          <div className="relative" ref={designationRef}>
            <button
              type="button"
              onClick={() => setIsDesignationOpen(!isDesignationOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-medium text-slate-200 transition-all cursor-pointer min-w-[150px]"
            >
              <span className="truncate">{selectedDesignationTitle}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 opacity-70 shrink-0" />
            </button>
            {isDesignationOpen && (
              <div className="absolute left-0 mt-2 w-56 bg-[#0B1324] border border-slate-700/80 rounded-2xl shadow-2xl z-30 py-1.5 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDesignationId(null);
                    setIsDesignationOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                    selectedDesignationId === null
                      ? "text-blue-400 font-semibold bg-blue-500/10"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <span>All Designations</span>
                  {selectedDesignationId === null && (
                    <Check className="w-3.5 h-3.5 text-blue-400" />
                  )}
                </button>
                {filters?.available_designations?.map((des) => (
                  <button
                    key={des.id}
                    type="button"
                    onClick={() => {
                      setSelectedDesignationId(des.id);
                      setIsDesignationOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                      selectedDesignationId === des.id
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <span className="truncate">{des.title}</span>
                    {selectedDesignationId === des.id && (
                      <Check className="w-3.5 h-3.5 text-blue-400" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Outcome Filter */}
          <div className="relative" ref={outcomeRef}>
            <button
              type="button"
              onClick={() => setIsOutcomeOpen(!isOutcomeOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-medium text-slate-200 transition-all cursor-pointer min-w-[145px]"
            >
              <span className="truncate">{selectedOutcomeLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 opacity-70 shrink-0" />
            </button>
            {isOutcomeOpen && (
              <div className="absolute left-0 mt-2 w-52 bg-[#0B1324] border border-slate-700/80 rounded-2xl shadow-2xl z-30 py-1.5 max-h-60 overflow-y-auto">
                {filters?.available_outcomes?.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setSelectedOutcome(item.key);
                      setIsOutcomeOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                      selectedOutcome === item.key
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {selectedOutcome === item.key && (
                      <Check className="w-3.5 h-3.5 text-blue-400" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by lead name, number, ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleApplyFilters();
              }}
              className="w-full pl-9 pr-3 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>

        {/* Buttons: Reset, Apply, Export */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleApplyFilters}
            className="px-5 py-2 bg-[#1D68FE] hover:bg-blue-600 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-md shadow-blue-500/20"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-semibold text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>{exporting ? "Exporting..." : "Export Report"}</span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. 6 KPI CARDS                                                */}
      {/* ------------------------------------------------------------- */}
      {loading ? (
        <div className="flex items-center justify-center py-20 space-x-2">
          <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
          <span className="text-sm text-slate-400">Loading Lead Outcomes data…</span>
        </div>
      ) : (<>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* Card 1: Total Call Attempts */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-blue-500/40 rounded-2xl p-4 space-y-2 relative shadow-lg cursor-pointer transition-all"
          onClick={() => setLeadDrilldown({ kind: "calls", category: "all" })}
        >
          <Eye className="absolute bottom-3 right-3 w-3 h-3 text-slate-700 group-hover:text-blue-400 transition-colors" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">Total Call Attempts</span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center">
              <PhoneCall className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {cards.total_call_attempts.formatted_value || cards.total_call_attempts.value.toLocaleString()}
          </div>
          <div className="flex items-center space-x-1 text-[11px] font-semibold text-emerald-400">
            <ArrowUp className="w-3 h-3" />
            <span>{cards.total_call_attempts.delta_formatted || "+12%"}</span>
            <span className="text-slate-500 font-normal ml-0.5 truncate">vs previous period</span>
          </div>
        </div>

        {/* Card 2: Connected Calls */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-emerald-500/40 rounded-2xl p-4 space-y-2 relative shadow-lg cursor-pointer transition-all"
          onClick={() => setLeadDrilldown({ kind: "calls", category: "connected" })}
        >
          <Eye className="absolute bottom-3 right-3 w-3 h-3 text-slate-700 group-hover:text-emerald-400 transition-colors" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">Connected Calls</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {cards.connected_calls.formatted_value || cards.connected_calls.value.toLocaleString()}
          </div>
          <div className="flex items-center space-x-1 text-[11px] font-semibold text-emerald-400">
            <ArrowUp className="w-3 h-3" />
            <span>{cards.connected_calls.delta_formatted || "+8%"}</span>
            <span className="text-slate-500 font-normal ml-0.5 truncate">vs previous period</span>
          </div>
        </div>

        {/* Card 3: Unsuccessful Calls */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-rose-500/40 rounded-2xl p-4 space-y-2 relative shadow-lg cursor-pointer transition-all"
          onClick={() => setLeadDrilldown({ kind: "calls", category: "unsuccessful" })}
        >
          <Eye className="absolute bottom-3 right-3 w-3 h-3 text-slate-700 group-hover:text-rose-400 transition-colors" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">Unsuccessful Calls</span>
            <div className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
              <PhoneOff className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {cards.unsuccessful_calls.formatted_value || cards.unsuccessful_calls.value.toLocaleString()}
          </div>
          <div className="flex items-center space-x-1 text-[11px] font-semibold text-rose-400">
            <ArrowDown className="w-3 h-3" />
            <span>{cards.unsuccessful_calls.delta_formatted || "-5%"}</span>
            <span className="text-slate-500 font-normal ml-0.5 truncate">vs previous period</span>
          </div>
        </div>

        {/* Card 4: Call Backs Scheduled */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-purple-500/40 rounded-2xl p-4 space-y-2 relative shadow-lg cursor-pointer transition-all"
          onClick={() => setLeadDrilldown({ kind: "calls", category: "callbacks" })}
        >
          <Eye className="absolute bottom-3 right-3 w-3 h-3 text-slate-700 group-hover:text-purple-400 transition-colors" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">Call Backs Scheduled</span>
            <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {cards.callbacks_scheduled.formatted_value || cards.callbacks_scheduled.value.toLocaleString()}
          </div>
          <div className="flex items-center space-x-1 text-[11px] font-semibold text-emerald-400">
            <ArrowUp className="w-3 h-3" />
            <span>{cards.callbacks_scheduled.delta_formatted || "+14%"}</span>
            <span className="text-slate-500 font-normal ml-0.5 truncate">vs previous period</span>
          </div>
        </div>

        {/* Card 5: Leads Pending */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-cyan-500/40 rounded-2xl p-4 space-y-2 relative shadow-lg cursor-pointer transition-all"
          onClick={() => setLeadDrilldown({ kind: "leads", category: "pending" })}
        >
          <Eye className="absolute bottom-3 right-3 w-3 h-3 text-slate-700 group-hover:text-cyan-400 transition-colors" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">Leads Pending</span>
            <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
              <Hourglass className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {cards.leads_pending.formatted_value || cards.leads_pending.value.toLocaleString()}
          </div>
          <div className="flex items-center space-x-1 text-[11px] font-semibold text-rose-400">
            <ArrowDown className="w-3 h-3" />
            <span>{cards.leads_pending.delta_formatted || "-8%"}</span>
            <span className="text-slate-500 font-normal ml-0.5 truncate">vs previous period</span>
          </div>
        </div>

        {/* Card 6: Leads Converted */}
        <div
          className="group bg-[#080E1E] border border-slate-800/80 hover:border-emerald-500/40 rounded-2xl p-4 space-y-2 relative shadow-lg cursor-pointer transition-all"
          onClick={() => setLeadDrilldown({ kind: "leads", category: "converted" })}
        >
          <Eye className="absolute bottom-3 right-3 w-3 h-3 text-slate-700 group-hover:text-emerald-400 transition-colors" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">Leads Converted</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <Trophy className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {cards.leads_converted.formatted_value || cards.leads_converted.value.toLocaleString()}
          </div>
          <div className="flex items-center space-x-1 text-[11px] font-semibold text-emerald-400">
            <ArrowUp className="w-3 h-3" />
            <span>{cards.leads_converted.delta_formatted || "+10%"}</span>
            <span className="text-slate-500 font-normal ml-0.5 truncate">vs previous period</span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. ROW 1 VISUALIZATIONS                                       */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Visual 1: Lead Outcome Distribution (Donut Chart) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Lead Outcome Distribution
            </h3>
            <div className="relative" ref={distributionMetricRef}>
              <button
                type="button"
                onClick={() => setIsDistributionMetricOpen(!isDistributionMetricOpen)}
                className="inline-flex items-center space-x-1 px-2.5 py-1 bg-[#090F1E] border border-slate-700/80 rounded-lg text-[11px] font-medium text-slate-300 hover:bg-[#0E172C] cursor-pointer"
              >
                <span>{distributionMetric}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isDistributionMetricOpen && (
                <div className="absolute right-0 mt-1 w-32 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {["Total Calls", "Percentages"].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setDistributionMetric(opt);
                        setIsDistributionMetricOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-800/70 transition-colors ${
                        distributionMetric === opt ? "text-blue-400 font-semibold" : "text-slate-300"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 my-auto pt-2">
            {/* Donut Chart with center label */}
            <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distributionItems}
                    dataKey="count"
                    nameKey="outcome_label"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {distributionItems.map((entry, index) => (
                      <Cell key={`dist-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#1E293B",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                      color: "#F8FAFC",
                    }}
                    formatter={(val: any, name: any, item: any) => [
                      `${val} (${item.payload.percentage}%)`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Center text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-xl font-extrabold text-white leading-tight">
                  {visualizations?.lead_outcome_distribution?.total_calls?.toLocaleString() || "1,248"}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Total Calls</span>
              </div>
            </div>

            {/* Legend List */}
            <div className="w-full space-y-1.5 flex-1 pr-1">
              {distributionItems.map((item) => (
                <div
                  key={item.outcome_key}
                  className="flex items-center justify-between text-xs py-0.5"
                >
                  <div className="flex items-center space-x-2 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-300 truncate">{item.outcome_label}</span>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0 ml-2">
                    <span className="font-semibold text-white">{item.count}</span>
                    <span className="text-slate-500 text-[11px] w-9 text-right">
                      {item.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Visual 2: Outcome Trend (Multi-Line Chart) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-white tracking-tight">Outcome Trend</h3>
            <div className="relative" ref={trendTimeframeRef}>
              <button
                type="button"
                onClick={() => setIsTrendTimeframeOpen(!isTrendTimeframeOpen)}
                className="inline-flex items-center space-x-1 px-2.5 py-1 bg-[#090F1E] border border-slate-700/80 rounded-lg text-[11px] font-medium text-slate-300 hover:bg-[#0E172C] cursor-pointer"
              >
                <span>{trendTimeframe}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isTrendTimeframeOpen && (
                <div className="absolute right-0 mt-1 w-28 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {(["Daily", "Weekly", "Monthly"] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        setTrendTimeframe(tf);
                        setIsTrendTimeframeOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-800/70 transition-colors ${
                        trendTimeframe === tf ? "text-blue-400 font-semibold" : "text-slate-300"
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Line Chart */}
          <div className="h-44 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredOutcomeTrend} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <XAxis
                  dataKey="formatted_date"
                  stroke="#475569"
                  fontSize={10}
                  tickLine={false}
                  dy={4}
                />
                <YAxis stroke="#475569" fontSize={10} tickLine={false} dx={-4} domain={[0, maxOutcomeTrendVal]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0B1324",
                    borderColor: "#1E293B",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="connected"
                  name="Connected"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#10B981" }}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="no_answer"
                  name="No Answer"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#3B82F6" }}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="busy"
                  name="Busy"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#F59E0B" }}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="not_interested"
                  name="Not Interested"
                  stroke="#EF4444"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#EF4444" }}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Bottom Legend */}
          <div className="flex items-center justify-center flex-wrap gap-x-4 gap-y-1 pt-3 text-[11px]">
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span className="text-slate-300">Connected</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
              <span className="text-slate-300">No Answer</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
              <span className="text-slate-300">Busy</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
              <span className="text-slate-300">Not Interested</span>
            </div>
          </div>
        </div>

        {/* Visual 3: Leads Outcome by Campaign (Stacked Bar Chart / Rows) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Leads Outcome by Campaign
            </h3>
            <div className="relative" ref={campaignMetricRef}>
              <button
                type="button"
                onClick={() => setIsCampaignMetricOpen(!isCampaignMetricOpen)}
                className="inline-flex items-center space-x-1 px-2.5 py-1 bg-[#090F1E] border border-slate-700/80 rounded-lg text-[11px] font-medium text-slate-300 hover:bg-[#0E172C] cursor-pointer"
              >
                <span>{campaignMetric}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isCampaignMetricOpen && (
                <div className="absolute right-0 mt-1 w-32 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {["Total Calls", "Attempts"].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setCampaignMetric(opt);
                        setIsCampaignMetricOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-800/70 transition-colors ${
                        campaignMetric === opt ? "text-blue-400 font-semibold" : "text-slate-300"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Stacked campaign bar items */}
          <div className="space-y-3.5 my-auto pt-2">
            {outcomeByCampaign.slice(0, 5).map((camp) => {
              const total = camp.total_calls || 1;
              const connPct = (camp.connected / total) * 100;
              const noAnsPct = (camp.no_answer / total) * 100;
              const busyPct = (camp.busy / total) * 100;
              const notIntPct = (camp.not_interested / total) * 100;
              const otherPct = Math.max(0, 100 - (connPct + noAnsPct + busyPct + notIntPct));

              return (
                <div key={camp.campaign_id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium truncate max-w-[200px]">
                      {camp.campaign_name}
                    </span>
                    <span className="text-white font-semibold">{camp.total_calls}</span>
                  </div>
                  {/* Segmented Bar */}
                  <div className="h-2 w-full rounded-full bg-slate-800/80 flex overflow-hidden">
                    <div
                      style={{ width: `${connPct}%` }}
                      className="bg-[#10B981] h-full"
                      title={`Connected: ${camp.connected}`}
                    />
                    <div
                      style={{ width: `${noAnsPct}%` }}
                      className="bg-[#3B82F6] h-full"
                      title={`No Answer: ${camp.no_answer}`}
                    />
                    <div
                      style={{ width: `${busyPct}%` }}
                      className="bg-[#F59E0B] h-full"
                      title={`Busy: ${camp.busy}`}
                    />
                    <div
                      style={{ width: `${notIntPct}%` }}
                      className="bg-[#EF4444] h-full"
                      title={`Not Interested: ${camp.not_interested}`}
                    />
                    <div
                      style={{ width: `${otherPct}%` }}
                      className="bg-[#8B5CF6] h-full"
                      title={`Others: ${camp.other}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Legend */}
          <div className="flex items-center justify-between flex-wrap gap-x-2 gap-y-1 pt-3 text-[11px]">
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span className="text-slate-300">Connected</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
              <span className="text-slate-300">No Answer</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
              <span className="text-slate-300">Busy</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
              <span className="text-slate-300">Not Interested</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#8B5CF6]" />
              <span className="text-slate-300">Others</span>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. ROW 2 VISUALIZATIONS                                       */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Visual 4: Top Outcomes by Count (Progress Bars) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-white tracking-tight">Top Outcomes by Count</h3>
            <div className="relative" ref={topOutcomesMetricRef}>
              <button
                type="button"
                onClick={() => setIsTopOutcomesMetricOpen(!isTopOutcomesMetricOpen)}
                className="inline-flex items-center space-x-1 px-2.5 py-1 bg-[#090F1E] border border-slate-700/80 rounded-lg text-[11px] font-medium text-slate-300 hover:bg-[#0E172C] cursor-pointer"
              >
                <span>{topOutcomesMetric}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isTopOutcomesMetricOpen && (
                <div className="absolute right-0 mt-1 w-32 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {["Total Calls", "Relative %"].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setTopOutcomesMetric(opt);
                        setIsTopOutcomesMetricOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-800/70 transition-colors ${
                        topOutcomesMetric === opt ? "text-blue-400 font-semibold" : "text-slate-300"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4 my-auto pt-2">
            {topOutcomes.map((item) => (
              <div key={item.outcome_key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-200 font-medium">{item.outcome_label}</span>
                  </div>
                  <span className="text-white font-semibold">{item.count}</span>
                </div>
                {/* Horizontal Progress Bar */}
                <div className="h-2 w-full rounded-full bg-slate-800/80 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${item.progress_pct}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Visual 5: Top 5 Campaigns by Connect Rate (Mini Table) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Top 5 Campaigns by Connect Rate
            </h3>
          </div>

          <div className="overflow-x-auto my-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase font-bold text-slate-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 px-2">Campaign Name</th>
                  <th className="py-2 px-2 text-right">Call Attempts</th>
                  <th className="py-2 px-2 text-right">Connected</th>
                  <th className="py-2 pl-2 text-right">Connect %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-xs">
                {topCampaigns.map((camp) => (
                  <tr key={camp.campaign_id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="py-2.5 pr-2 font-semibold text-slate-400">{camp.rank}</td>
                    <td className="py-2.5 px-2 font-medium text-slate-200 truncate max-w-[130px]">
                      {camp.campaign_name}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-300 font-medium">
                      {camp.call_attempts}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-300 font-medium">
                      {camp.connected}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <span className="font-semibold text-emerald-400 mr-1.5">
                        {camp.connect_percentage}%
                      </span>
                      <span className="inline-block w-8 h-1.5 rounded-full bg-slate-800 overflow-hidden align-middle">
                        <span
                          className="block h-full bg-emerald-400 rounded-full"
                          style={{ width: `${Math.min(100, camp.progress_pct)}%` }}
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Visual 6: Outcome by Lead Status (Donut Chart) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-white tracking-tight">Outcome by Lead Status</h3>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 my-auto pt-2">
            {/* Donut Chart with center label */}
            <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={leadStatusItems}
                    dataKey="count"
                    nameKey="status_label"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {leadStatusItems.map((entry, index) => (
                      <Cell key={`status-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B1324",
                      borderColor: "#1E293B",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                      color: "#F8FAFC",
                    }}
                    formatter={(val: any, name: any, item: any) => [
                      `${val} (${item.payload.percentage}%)`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Center text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-xl font-extrabold text-white leading-tight">
                  {visualizations?.outcome_by_lead_status?.total_leads?.toLocaleString() || "1,540"}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Total Leads</span>
              </div>
            </div>

            {/* Legend List */}
            <div className="w-full space-y-1.5 flex-1 pr-1">
              {leadStatusItems.map((item) => (
                <div
                  key={item.status_key}
                  className="flex items-center justify-between text-xs py-0.5"
                >
                  <div className="flex items-center space-x-2 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-300 truncate">{item.status_label}</span>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0 ml-2">
                    <span className="font-semibold text-white">{item.count}</span>
                    <span className="text-slate-500 text-[11px] w-9 text-right">
                      {item.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. INTERACTIVE TABLE: LEAD OUTCOME DETAILS                    */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl overflow-hidden shadow-lg space-y-0">
        {/* Table Top Toolbar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <h3 className="text-sm font-bold text-white tracking-tight">Lead Outcome Details</h3>
          <div className="flex items-center space-x-3">
            {/* Columns Visibility Toggle Dropdown */}
            <div className="relative" ref={columnsRef}>
              <button
                type="button"
                onClick={() => setIsColumnsOpen(!isColumnsOpen)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/80 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer"
              >
                <ColumnsIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>Columns</span>
              </button>
              {isColumnsOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-[#0B1324] border border-slate-700/80 rounded-2xl shadow-2xl z-30 p-2.5 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-400 px-2 py-1 uppercase">
                    Visible Columns
                  </div>
                  {[
                    { key: "rank", label: "#" },
                    { key: "dateTime", label: "Date & Time" },
                    { key: "leadName", label: "Lead Name" },
                    { key: "phoneNumber", label: "Phone Number" },
                    { key: "campaign", label: "Campaign" },
                    { key: "employee", label: "Employee" },
                    { key: "callDuration", label: "Call Duration" },
                    { key: "outcome", label: "Outcome" },
                    { key: "leadStatus", label: "Lead Status" },
                  ].map((col) => (
                    <label
                      key={col.key}
                      className="flex items-center space-x-2.5 px-2 py-1 rounded-lg hover:bg-slate-800/60 cursor-pointer text-xs text-slate-300"
                    >
                      <input
                        type="checkbox"
                        checked={visibleColumns[col.key]}
                        onChange={(e) =>
                          setVisibleColumns((prev) => ({
                            ...prev,
                            [col.key]: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-700 text-blue-600 focus:ring-0 bg-slate-900 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>{col.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* The Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B1324] border-b border-slate-800/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                {visibleColumns.rank && <th className="py-3 px-4 w-12">#</th>}
                {visibleColumns.dateTime && (
                  <th
                    className="py-3 px-4 cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("date")}
                  >
                    <div className="inline-flex items-center space-x-1">
                      <span>Date & Time</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-500" />
                    </div>
                  </th>
                )}
                {visibleColumns.leadName && (
                  <th
                    className="py-3 px-4 cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("lead_name")}
                  >
                    <div className="inline-flex items-center space-x-1">
                      <span>Lead Name</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-500" />
                    </div>
                  </th>
                )}
                {visibleColumns.phoneNumber && <th className="py-3 px-4">Phone Number</th>}
                {visibleColumns.campaign && <th className="py-3 px-4">Campaign</th>}
                {visibleColumns.employee && <th className="py-3 px-4">Employee</th>}
                {visibleColumns.callDuration && (
                  <th
                    className="py-3 px-4 cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("call_duration")}
                  >
                    <div className="inline-flex items-center space-x-1">
                      <span>Call Duration</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-500" />
                    </div>
                  </th>
                )}
                {visibleColumns.outcome && (
                  <th
                    className="py-3 px-4 cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("outcome")}
                  >
                    <div className="inline-flex items-center space-x-1">
                      <span>Outcome</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-500" />
                    </div>
                  </th>
                )}
                {visibleColumns.leadStatus && (
                  <th
                    className="py-3 px-4 cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("lead_status")}
                  >
                    <div className="inline-flex items-center space-x-1">
                      <span>Lead Status</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-500" />
                    </div>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-xs">
              {tableItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No lead outcome records found.
                  </td>
                </tr>
              ) : (
                tableItems.map((item) => {
                  // Badge styling for outcome
                  let outcomeBadgeClass =
                    "bg-slate-800/60 border border-slate-700/60 text-slate-300";
                  if (item.outcome_key === "connected") {
                    outcomeBadgeClass =
                      "bg-emerald-950/60 border border-emerald-500/30 text-emerald-400";
                  } else if (item.outcome_key === "no_answer") {
                    outcomeBadgeClass =
                      "bg-blue-950/60 border border-blue-500/30 text-blue-400";
                  } else if (item.outcome_key === "busy") {
                    outcomeBadgeClass =
                      "bg-amber-950/60 border border-amber-500/30 text-amber-400";
                  } else if (item.outcome_key === "callback") {
                    outcomeBadgeClass =
                      "bg-purple-950/60 border border-purple-500/30 text-purple-400";
                  } else if (item.outcome_key === "not_interested") {
                    outcomeBadgeClass =
                      "bg-rose-950/60 border border-rose-500/30 text-rose-400";
                  } else if (item.outcome_key === "invalid_number") {
                    outcomeBadgeClass =
                      "bg-slate-800/80 border border-slate-600/40 text-slate-400";
                  }

                  // Badge styling for lead status
                  let statusBadgeClass =
                    "bg-slate-800/60 border border-slate-700/60 text-slate-300";
                  if (item.lead_status_key === "contacted") {
                    statusBadgeClass =
                      "bg-emerald-950/60 border border-emerald-500/30 text-emerald-400";
                  } else if (item.lead_status_key === "pending") {
                    statusBadgeClass =
                      "bg-amber-950/60 border border-amber-500/30 text-amber-400";
                  } else if (item.lead_status_key === "callback") {
                    statusBadgeClass =
                      "bg-purple-950/60 border border-purple-500/30 text-purple-400";
                  } else if (item.lead_status_key === "converted") {
                    statusBadgeClass =
                      "bg-cyan-950/60 border border-cyan-500/30 text-cyan-400";
                  } else if (item.lead_status_key === "not_eligible") {
                    statusBadgeClass =
                      "bg-rose-950/60 border border-rose-500/30 text-rose-400";
                  } else if (item.lead_status_key === "closed") {
                    statusBadgeClass =
                      "bg-slate-800/80 border border-slate-600/40 text-slate-400";
                  }

                  return (
                    <tr
                      key={item.call_log_id}
                      onClick={() => setSelectedItem(item)}
                      className="hover:bg-[#0D162B] transition-colors cursor-pointer group"
                    >
                      {visibleColumns.rank && (
                        <td className="py-3.5 px-4 font-semibold text-slate-500 group-hover:text-slate-300">
                          {item.rank}
                        </td>
                      )}
                      {visibleColumns.dateTime && (
                        <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                          {item.date_time_formatted}
                        </td>
                      )}
                      {visibleColumns.leadName && (
                        <td className="py-3.5 px-4 font-semibold text-white truncate max-w-[150px]">
                          {item.lead_name}
                        </td>
                      )}
                      {visibleColumns.phoneNumber && (
                        <td className="py-3.5 px-4 text-slate-300 font-mono text-xs whitespace-nowrap">
                          {item.phone_number}
                        </td>
                      )}
                      {visibleColumns.campaign && (
                        <td className="py-3.5 px-4 text-slate-300 truncate max-w-[150px]">
                          {item.campaign.name}
                        </td>
                      )}
                      {visibleColumns.employee && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 shadow-sm"
                              style={{ backgroundColor: item.employee.avatar_color }}
                            >
                              {item.employee.initials}
                            </div>
                            <span className="text-slate-200 truncate">{item.employee.name}</span>
                          </div>
                        </td>
                      )}
                      {visibleColumns.callDuration && (
                        <td className="py-3.5 px-4 font-mono text-slate-300 whitespace-nowrap">
                          {item.call_duration_formatted}
                        </td>
                      )}
                      {visibleColumns.outcome && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${outcomeBadgeClass}`}
                          >
                            {item.outcome}
                          </span>
                        </td>
                      )}
                      {visibleColumns.leadStatus && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeClass}`}
                          >
                            {item.lead_status}
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Bottom Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between px-5 py-3.5 border-t border-slate-800/80 gap-3">
          <div className="text-xs text-slate-400">
            Showing{" "}
            <span className="font-semibold text-white">
              {pagination.showing_from} - {pagination.showing_to}
            </span>{" "}
            of <span className="font-semibold text-white">{pagination.total_records.toLocaleString()}</span>
          </div>

          <div className="flex items-center space-x-3">
            {/* Pagination Controls */}
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="w-7 h-7 rounded-lg bg-[#090F1E] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {Array.from({ length: Math.min(5, pagination.total_pages) }, (_, i) => i + 1).map(
                (pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      pagination.page === pageNum
                        ? "bg-[#1D68FE] text-white shadow-sm"
                        : "bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              )}

              {pagination.total_pages > 5 && (
                <>
                  <span className="text-slate-500 px-1 text-xs">...</span>
                  <button
                    type="button"
                    onClick={() => handlePageChange(pagination.total_pages)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      pagination.page === pagination.total_pages
                        ? "bg-[#1D68FE] text-white shadow-sm"
                        : "bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {pagination.total_pages}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page >= pagination.total_pages}
                className="w-7 h-7 rounded-lg bg-[#090F1E] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Page Size Selector */}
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
                <div className="absolute right-0 bottom-full mb-1.5 w-24 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {[10, 25, 50, 100].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handlePageSizeChange(size)}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-800/70 transition-colors ${
                        pageSize === size ? "text-blue-400 font-semibold" : "text-slate-300"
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
      {/* 6. CALL RECORD DETAILS MODAL                                  */}
      {/* ------------------------------------------------------------- */}
      {/* KPI Card Drilldown Modals */}
      {leadDrilldown?.kind === "calls" && (
        <AutodialerCallsDrilldownModal
          category={leadDrilldown.category}
          from={dateRange.from}
          to={dateRange.to}
          campaignId={selectedCampaignId}
          userId={selectedUserId}
          designationId={selectedDesignationId}
          onClose={() => setLeadDrilldown(null)}
        />
      )}
      {leadDrilldown?.kind === "leads" && (
        <AutodialerLeadsDrilldownModal
          category={leadDrilldown.category}
          from={dateRange.from}
          to={dateRange.to}
          campaignId={selectedCampaignId}
          userId={selectedUserId}
          onClose={() => setLeadDrilldown(null)}
        />
      )}

      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shadow-md shrink-0"
                  style={{ backgroundColor: selectedItem.employee.avatar_color }}
                >
                  {selectedItem.employee.initials}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{selectedItem.lead_name}</h3>
                  <p className="text-xs text-slate-400">Call Log #{selectedItem.call_log_id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                <span className="text-slate-400 block text-[11px] mb-1">Phone Number</span>
                <span className="font-mono text-white text-sm">{selectedItem.phone_number}</span>
              </div>
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                <span className="text-slate-400 block text-[11px] mb-1">Call Duration</span>
                <span className="font-mono text-white text-sm">
                  {selectedItem.call_duration_formatted} ({selectedItem.call_duration_seconds}s)
                </span>
              </div>
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                <span className="text-slate-400 block text-[11px] mb-1">Campaign</span>
                <span className="font-semibold text-white">{selectedItem.campaign.name}</span>
              </div>
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                <span className="text-slate-400 block text-[11px] mb-1">Employee</span>
                <span className="font-semibold text-white">{selectedItem.employee.name}</span>
              </div>
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                <span className="text-slate-400 block text-[11px] mb-1">Outcome</span>
                <span className="font-semibold text-emerald-400">{selectedItem.outcome}</span>
              </div>
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                <span className="text-slate-400 block text-[11px] mb-1">Lead Status</span>
                <span className="font-semibold text-cyan-400">{selectedItem.lead_status}</span>
              </div>
            </div>

            <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3 text-xs">
              <span className="text-slate-400 block text-[11px] mb-1">Call Timestamp</span>
              <span className="font-medium text-slate-200">{selectedItem.date_time_formatted}</span>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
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

export default LeadOutcomesView;
