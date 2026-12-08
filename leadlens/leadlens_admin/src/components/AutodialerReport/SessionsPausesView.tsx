"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Play,
  PhoneCall,
  Pause,
  Clock,
  Users,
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
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  SessionsPausesResponse,
  SessionsPausesQueryParams,
  SessionsPausesTableItem,
  DateRangeOption,
} from "@/types/autodialer-report";
import {
  getSessionsPausesReport,
  exportSessionsPausesCsv,
  MOCK_SESSIONS_PAUSES_REPORT,
} from "@/lib/autodialer-report-api";

interface SessionsPausesViewProps {
  dateRange: DateRangeOption;
}

export function SessionsPausesView({ dateRange }: SessionsPausesViewProps) {
  // Report state
  const [data, setData] = useState<SessionsPausesResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);

  // Filters state
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedDesignationId, setSelectedDesignationId] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Dropdown menus open/close state
  const [isCampaignOpen, setIsCampaignOpen] = useState<boolean>(false);
  const [isEmployeeOpen, setIsEmployeeOpen] = useState<boolean>(false);
  const [isDesignationOpen, setIsDesignationOpen] = useState<boolean>(false);
  const [isStatusOpen, setIsStatusOpen] = useState<boolean>(false);
  const [isColumnsOpen, setIsColumnsOpen] = useState<boolean>(false);
  const [isPageSizeOpen, setIsPageSizeOpen] = useState<boolean>(false);
  const [activityTimeframe, setActivityTimeframe] = useState<"Daily" | "Weekly" | "Monthly">("Daily");
  const [isActivityTimeframeOpen, setIsActivityTimeframeOpen] = useState<boolean>(false);
  const [pauseTimeframe, setPauseTimeframe] = useState<"Daily" | "Weekly" | "Monthly">("Daily");
  const [isPauseTimeframeOpen, setIsPauseTimeframeOpen] = useState<boolean>(false);

  // Table state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [sortBy, setSortBy] = useState<string>("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [selectedSession, setSelectedSession] = useState<SessionsPausesTableItem | null>(null);

  // Column visibility
  const [visibleColumns, setVisibleColumns] = useState<{ [key: string]: boolean }>({
    rank: true,
    dateTime: true,
    employee: true,
    campaign: true,
    duration: true,
    attempts: true,
    connected: true,
    pausedTime: true,
    pauses: true,
  });

  // Click outside refs
  const campaignRef = useRef<HTMLDivElement>(null);
  const employeeRef = useRef<HTMLDivElement>(null);
  const designationRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const pageSizeRef = useRef<HTMLDivElement>(null);
  const activityTimeframeRef = useRef<HTMLDivElement>(null);
  const pauseTimeframeRef = useRef<HTMLDivElement>(null);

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
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setIsStatusOpen(false);
      }
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) {
        setIsColumnsOpen(false);
      }
      if (pageSizeRef.current && !pageSizeRef.current.contains(e.target as Node)) {
        setIsPageSizeOpen(false);
      }
      if (activityTimeframeRef.current && !activityTimeframeRef.current.contains(e.target as Node)) {
        setIsActivityTimeframeOpen(false);
      }
      if (pauseTimeframeRef.current && !pauseTimeframeRef.current.contains(e.target as Node)) {
        setIsPauseTimeframeOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch report data
  const fetchData = useCallback(
    async (overrideParams?: Partial<SessionsPausesQueryParams>) => {
      setLoading(true);
      try {
        const params: SessionsPausesQueryParams = {
          from: overrideParams?.from ?? dateRange.from,
          to: overrideParams?.to ?? dateRange.to,
          range: overrideParams?.range ?? dateRange.preset,
          campaign_id:
            overrideParams?.campaign_id !== undefined ? overrideParams.campaign_id : selectedCampaignId,
          user_id:
            overrideParams?.user_id !== undefined ? overrideParams.user_id : selectedUserId,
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

        const res = await getSessionsPausesReport(params);
        setData(res);
      } catch (err) {
        console.error("Error fetching sessions & pauses report:", err);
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
      selectedStatus,
      searchQuery,
      sortBy,
      sortOrder,
      currentPage,
      pageSize,
    ]
  );

  // Initial load and on dateRange change
  useEffect(() => {
    fetchData({ page: 1 });
  }, [dateRange.from, dateRange.to, dateRange.preset]);

  // Apply filters
  const handleApplyFilters = () => {
    setCurrentPage(1);
    fetchData({ page: 1 });
  };

  // Reset filters
  const handleResetFilters = () => {
    setSelectedCampaignId(null);
    setSelectedUserId(null);
    setSelectedDesignationId(null);
    setSelectedStatus("all");
    setSearchQuery("");
    setCurrentPage(1);
    fetchData({
      campaign_id: null,
      user_id: null,
      designation_id: null,
      status: "all",
      search: "",
      page: 1,
    });
  };

  // Handle Export CSV
  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await exportSessionsPausesCsv(
        {
          from: dateRange.from,
          to: dateRange.to,
          range: dateRange.preset,
          campaign_id: selectedCampaignId,
          user_id: selectedUserId,
          designation_id: selectedDesignationId,
          status: selectedStatus,
          search: searchQuery,
        },
        data?.table?.items
      );
    } catch (err) {
      console.error("Failed to export sessions & pauses CSV:", err);
    } finally {
      setExporting(false);
    }
  };

  // Handle Sort
  const handleSort = (field: string) => {
    let newOrder: "asc" | "desc" = "desc";
    if (sortBy === field) {
      newOrder = sortOrder === "desc" ? "asc" : "desc";
    }
    setSortBy(field);
    setSortOrder(newOrder);
    fetchData({ sort_by: field, sort_order: newOrder, page: 1 });
  };

  // Safe read with fallbacks
  const cards = data?.cards || MOCK_SESSIONS_PAUSES_REPORT.cards;
  const rawViz = data?.visualizations || MOCK_SESSIONS_PAUSES_REPORT.visualizations;

  const sessionTrendList =
    Array.isArray(rawViz?.session_activity_trend) && rawViz.session_activity_trend.length > 0
      ? rawViz.session_activity_trend
      : MOCK_SESSIONS_PAUSES_REPORT.visualizations.session_activity_trend;

  const pauseDistribution =
    rawViz?.pause_reason_distribution?.items && rawViz.pause_reason_distribution.items.length > 0
      ? rawViz.pause_reason_distribution
      : MOCK_SESSIONS_PAUSES_REPORT.visualizations.pause_reason_distribution;

  const pauseTrendList =
    Array.isArray(rawViz?.pause_time_trend) && rawViz.pause_time_trend.length > 0
      ? rawViz.pause_time_trend
      : MOCK_SESSIONS_PAUSES_REPORT.visualizations.pause_time_trend;

  const topWarriorsList =
    Array.isArray(rawViz?.top_warriors_by_pause_time) && rawViz.top_warriors_by_pause_time.length > 0
      ? rawViz.top_warriors_by_pause_time
      : MOCK_SESSIONS_PAUSES_REPORT.visualizations.top_warriors_by_pause_time;

  const topReasonsList =
    Array.isArray(rawViz?.top_pause_reasons_by_frequency) && rawViz.top_pause_reasons_by_frequency.length > 0
      ? rawViz.top_pause_reasons_by_frequency
      : MOCK_SESSIONS_PAUSES_REPORT.visualizations.top_pause_reasons_by_frequency;

  const sessionStatusDist =
    rawViz?.session_status_distribution?.items && rawViz.session_status_distribution.items.length > 0
      ? rawViz.session_status_distribution
      : MOCK_SESSIONS_PAUSES_REPORT.visualizations.session_status_distribution;

  const rawTable = data?.table || MOCK_SESSIONS_PAUSES_REPORT.table;
  const tableItems =
    Array.isArray(rawTable?.items) && rawTable.items.length > 0
      ? rawTable.items
      : MOCK_SESSIONS_PAUSES_REPORT.table.items;
  const tablePagination = rawTable?.pagination || MOCK_SESSIONS_PAUSES_REPORT.table.pagination;

  const rawFilters = data?.filters || MOCK_SESSIONS_PAUSES_REPORT.filters;
  const campaignsList =
    Array.isArray(rawFilters?.available_campaigns) && rawFilters.available_campaigns.length > 0
      ? rawFilters.available_campaigns
      : [];
  const employeesList =
    Array.isArray(rawFilters?.available_employees) && rawFilters.available_employees.length > 0
      ? rawFilters.available_employees
      : MOCK_SESSIONS_PAUSES_REPORT.filters.available_employees;
  const designationsList =
    Array.isArray(rawFilters?.available_designations) && rawFilters.available_designations.length > 0
      ? rawFilters.available_designations
      : MOCK_SESSIONS_PAUSES_REPORT.filters.available_designations;
  const statusesList =
    Array.isArray(rawFilters?.available_statuses) && rawFilters.available_statuses.length > 0
      ? rawFilters.available_statuses
      : MOCK_SESSIONS_PAUSES_REPORT.filters.available_statuses;

  // Selected filter labels
  const selectedCampaignName =
    campaignsList.find((c) => c.id === selectedCampaignId)?.name || "All Campaigns";
  const selectedEmployeeName =
    employeesList.find((e) => e.id === selectedUserId)?.name || "All Employees";
  const selectedDesignationName =
    designationsList.find((d) => d.id === selectedDesignationId)?.title || "All Designations";
  const selectedStatusLabel =
    statusesList.find((s) => s.key === selectedStatus)?.label || "All Status";

  // Helper to format seconds as e.g. "2h 15m" or "45m"
  const formatSecondsShort = (sec: number) => {
    const s = Math.max(0, Math.round(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m.toString().padStart(2, "0")}m`;
    return `${m}m`;
  };

  // Helper to get group key and label from date string
  const getGroupKeyAndLabel = (dateStr: string, timeframe: "Daily" | "Weekly" | "Monthly") => {
    if (!dateStr) return { key: "unknown", label: "N/A", sortTime: 0 };
    const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) {
      return { key: dateStr, label: dateStr, sortTime: 0 };
    }
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    if (timeframe === "Monthly") {
      const mon = monthNames[d.getMonth()];
      const year = d.getFullYear();
      return {
        key: `${year}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: `${mon} ${year}`,
        sortTime: new Date(year, d.getMonth(), 1).getTime(),
      };
    }
    if (timeframe === "Weekly") {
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
      const label = mMon === sMon ? `${mDate} - ${sDate} ${mMon}` : `${mDate} ${mMon} - ${sDate} ${sMon}`;
      return {
        key: `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${mDate}`,
        label,
        sortTime: monday.getTime(),
      };
    }
    // Daily
    const mon = monthNames[d.getMonth()];
    const dateNum = String(d.getDate()).padStart(2, "0");
    return {
      key: dateStr,
      label: `${dateNum} ${mon}`,
      sortTime: d.getTime(),
    };
  };

  // Transformed Chart 1 data (Session Activity Trend)
  const chart1Data = useMemo(() => {
    if (activityTimeframe === "Daily") {
      return sessionTrendList.map((item) => ({
        date: item.formatted_date || item.date,
        sessions: item.sessions ?? 0,
        durationHours: Number(((item.avg_session_duration_seconds ?? 0) / 3600).toFixed(1)),
        durationFormatted: item.avg_session_duration_formatted || "0h 00m",
      }));
    }

    const map = new Map<
      string,
      {
        label: string;
        sortTime: number;
        totalSessions: number;
        totalDurationSeconds: number;
        count: number;
      }
    >();

    sessionTrendList.forEach((item) => {
      const { key, label, sortTime } = getGroupKeyAndLabel(item.date, activityTimeframe);
      const existing = map.get(key) || {
        label,
        sortTime,
        totalSessions: 0,
        totalDurationSeconds: 0,
        count: 0,
      };

      const sessions = item.sessions ?? 0;
      const avgSec = item.avg_session_duration_seconds ?? 0;
      existing.totalSessions += sessions;
      existing.totalDurationSeconds += sessions > 0 ? sessions * avgSec : avgSec;
      existing.count += 1;
      map.set(key, existing);
    });

    return Array.from(map.values())
      .sort((a, b) => a.sortTime - b.sortTime)
      .map((g) => {
        const avgSec =
          g.totalSessions > 0
            ? Math.round(g.totalDurationSeconds / g.totalSessions)
            : Math.round(g.totalDurationSeconds / (g.count || 1));
        return {
          date: g.label,
          sessions: g.totalSessions,
          durationHours: Number((avgSec / 3600).toFixed(1)),
          durationFormatted: formatSecondsShort(avgSec),
        };
      });
  }, [sessionTrendList, activityTimeframe]);

  // Transformed Chart 3 data (Pause Time Trend)
  const chart3Data = useMemo(() => {
    if (pauseTimeframe === "Daily") {
      return pauseTrendList.map((item) => ({
        date: item.formatted_date || item.date,
        pausedMinutes: Math.round((item.paused_time_seconds ?? 0) / 60),
        avgPausePerSession: item.avg_pause_per_session ?? 0,
        pausedFormatted: item.paused_time_formatted || "0m",
      }));
    }

    const map = new Map<
      string,
      {
        label: string;
        sortTime: number;
        totalPausedSeconds: number;
        sumAvgPause: number;
        count: number;
      }
    >();

    pauseTrendList.forEach((item) => {
      const { key, label, sortTime } = getGroupKeyAndLabel(item.date, pauseTimeframe);
      const existing = map.get(key) || {
        label,
        sortTime,
        totalPausedSeconds: 0,
        sumAvgPause: 0,
        count: 0,
      };

      existing.totalPausedSeconds += item.paused_time_seconds ?? 0;
      existing.sumAvgPause += item.avg_pause_per_session ?? 0;
      existing.count += 1;
      map.set(key, existing);
    });

    return Array.from(map.values())
      .sort((a, b) => a.sortTime - b.sortTime)
      .map((g) => {
        const avgPause = g.count > 0 ? Number((g.sumAvgPause / g.count).toFixed(1)) : 0;
        return {
          date: g.label,
          pausedMinutes: Math.round(g.totalPausedSeconds / 60),
          avgPausePerSession: avgPause,
          pausedFormatted: formatSecondsShort(g.totalPausedSeconds),
        };
      });
  }, [pauseTrendList, pauseTimeframe]);

  // Dynamic YAxis Max bounds
  const maxSessions = useMemo(() => {
    const maxVal = Math.max(...chart1Data.map((d) => d.sessions), 0);
    return Math.max(40, Math.ceil(maxVal * 1.15));
  }, [chart1Data]);

  const maxDurationHours = useMemo(() => {
    const maxVal = Math.max(...chart1Data.map((d) => d.durationHours), 0);
    return Math.max(4, Math.ceil(maxVal * 1.15));
  }, [chart1Data]);

  const maxPausedMinutes = useMemo(() => {
    const maxVal = Math.max(...chart3Data.map((d) => d.pausedMinutes), 0);
    return Math.max(80, Math.ceil(maxVal * 1.15));
  }, [chart3Data]);

  const maxAvgPause = useMemo(() => {
    const maxVal = Math.max(...chart3Data.map((d) => d.avgPausePerSession), 0);
    return Math.max(5, Math.ceil(maxVal * 1.15));
  }, [chart3Data]);

  // Toggle column helper
  const toggleColumn = (key: string) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Pagination navigation helper
  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > tablePagination.total_pages) return;
    setCurrentPage(newPage);
    fetchData({ page: newPage });
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
    setIsPageSizeOpen(false);
    fetchData({ page_size: newSize, page: 1 });
  };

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
                {campaignsList.map((campaign) => (
                  <button
                    key={campaign.id}
                    type="button"
                    onClick={() => {
                      setSelectedCampaignId(campaign.id);
                      setIsCampaignOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedCampaignId === campaign.id
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300"
                    }`}
                  >
                    <span className="truncate">{campaign.name}</span>
                    {selectedCampaignId === campaign.id && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Employee Dropdown */}
          <div className="relative" ref={employeeRef}>
            <button
              type="button"
              onClick={() => setIsEmployeeOpen(!isEmployeeOpen)}
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[140px]"
            >
              <span className="truncate">{selectedEmployeeName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isEmployeeOpen && (
              <div className="absolute left-0 mt-1.5 w-56 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserId(null);
                    setIsEmployeeOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                    selectedUserId === null
                      ? "text-blue-400 font-semibold bg-blue-500/10"
                      : "text-slate-300"
                  }`}
                >
                  <span>All Employees</span>
                  {selectedUserId === null && <Check className="w-3.5 h-3.5" />}
                </button>
                {employeesList.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(emp.id);
                      setIsEmployeeOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedUserId === emp.id
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300"
                    }`}
                  >
                    <span className="truncate">{emp.name}</span>
                    {selectedUserId === emp.id && <Check className="w-3.5 h-3.5" />}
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
              className="inline-flex items-center justify-between space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-medium text-slate-300 transition-colors cursor-pointer min-w-[145px]"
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
                    {selectedDesignationId === desig.id && <Check className="w-3.5 h-3.5" />}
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
                {statusesList.map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(st.key);
                      setIsStatusOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${
                      selectedStatus === st.key
                        ? "text-blue-400 font-semibold bg-blue-500/10"
                        : "text-slate-300"
                    }`}
                  >
                    <span>{st.label}</span>
                    {selectedStatus === st.key && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>


          {/* Search Input */}
          <div className="relative min-w-[190px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleApplyFilters()}
              placeholder="Search..."
              className="w-full pl-9 pr-3 py-2 bg-[#090F1E] border border-slate-700/70 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>

        {/* Action Buttons: Reset, Apply, Export Report */}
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
            className="px-4 py-2 bg-[#1D68FE] hover:bg-blue-600 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shadow-md shadow-blue-500/20"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center space-x-2 px-3.5 py-2 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-semibold text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-300" />
            <span>{exporting ? "Exporting..." : "Export Report"}</span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. 6 KPI CARDS (Matching uploaded mockup layout & metrics)     */}
      {/* ------------------------------------------------------------- */}
      {loading ? (
        <div className="flex items-center justify-center py-20 space-x-2">
          <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
          <span className="text-sm text-slate-400">Loading Sessions & Pauses data…</span>
        </div>
      ) : (<>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Card 1: Total Sessions */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700/80 transition-colors shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Play className="w-3.5 h-3.5 fill-current" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.total_sessions.formatted_value || cards.total_sessions.value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Total Sessions</div>
            <div className="text-[10px] font-semibold text-emerald-400 mt-1">
              {cards.total_sessions.delta_formatted || "+10% vs prev"}
            </div>
          </div>
        </div>

        {/* Card 2: Total Dialing Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700/80 transition-colors shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <PhoneCall className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.total_dialing_time.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Total Dialing Time</div>
            <div className="text-[10px] font-semibold text-emerald-400 mt-1">
              {cards.total_dialing_time.delta_formatted || "+12% vs prev"}
            </div>
          </div>
        </div>

        {/* Card 3: Total Paused Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700/80 transition-colors shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Pause className="w-3.5 h-3.5 fill-current" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.total_paused_time.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Total Paused Time</div>
            <div className="text-[10px] font-semibold text-emerald-400 mt-1">
              {cards.total_paused_time.delta_formatted || "-8% vs prev"}
            </div>
          </div>
        </div>

        {/* Card 4: Avg Session Duration */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700/80 transition-colors shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.avg_session_duration.formatted_value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Avg Session Duration</div>
            <div className="text-[10px] font-semibold text-emerald-400 mt-1">
              {cards.avg_session_duration.delta_formatted || "+6% vs prev"}
            </div>
          </div>
        </div>

        {/* Card 5: Active Warriors */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700/80 transition-colors shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.active_warriors.formatted_value || cards.active_warriors.value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Active Warriors</div>
            <div className="text-[10px] font-semibold text-emerald-400 mt-1">
              {cards.active_warriors.delta_formatted || "+4% vs prev"}
            </div>
          </div>
        </div>

        {/* Card 6: Avg Pause / Session */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700/80 transition-colors shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <Pause className="w-3.5 h-3.5 fill-current" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cards.avg_pause_per_session.formatted_value || cards.avg_pause_per_session.value}
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-0.5">Avg Pause / Session</div>
            <div className="text-[10px] font-semibold text-rose-400 mt-1">
              {cards.avg_pause_per_session.delta_formatted || "-14% vs prev"}
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. MIDDLE SECTION ROW 1: 3 CHARTS                             */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart 1: Session Activity Trend */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white tracking-tight">Session Activity Trend</h3>
            <div className="relative" ref={activityTimeframeRef}>
              <button
                type="button"
                onClick={() => setIsActivityTimeframeOpen(!isActivityTimeframeOpen)}
                className="inline-flex items-center space-x-1.5 px-2.5 py-1 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-lg text-[11px] text-slate-300 font-medium cursor-pointer"
              >
                <span>{activityTimeframe}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isActivityTimeframeOpen && (
                <div className="absolute right-0 mt-1 w-28 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {(["Daily", "Weekly", "Monthly"] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        setActivityTimeframe(tf);
                        setIsActivityTimeframeOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                        activityTimeframe === tf
                          ? "text-blue-400 font-semibold bg-blue-600/10"
                          : "text-slate-300 hover:bg-slate-800/70"
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center space-x-4 mt-2 text-[11px] text-slate-400">
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0284C7]" />
              <span>Sessions</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span>Avg Session Duration</span>
            </div>
          </div>

          {/* Mixed Chart: Sessions Bar + Avg Duration Line */}
          <div className="h-56 mt-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart1Data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  axisLine={{ stroke: "#1E293B" }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  domain={[0, maxSessions]}
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, maxDurationHours]}
                  tickFormatter={(v) => `${v}h`}
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#0B1324] border border-slate-700/90 rounded-xl p-2.5 shadow-xl text-xs space-y-1">
                          <div className="font-semibold text-white">{d.date}</div>
                          <div className="text-cyan-400">Sessions: {d.sessions}</div>
                          <div className="text-emerald-400">Avg Duration: {d.durationFormatted}</div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="sessions"
                  fill="#0284C7"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={32}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="durationHours"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={{ fill: "#10B981", r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Pause Reason Distribution Donut */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <h3 className="text-sm font-bold text-white tracking-tight">Pause Reason Distribution</h3>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
            {/* Donut with center text */}
            <div className="relative w-44 h-44 shrink-0 mx-auto">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pauseDistribution.items}
                    dataKey="percentage"
                    nameKey="reason"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {pauseDistribution.items.map((entry, idx) => (
                      <Cell key={`pause-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                          <div className="bg-[#0B1324] border border-slate-700/90 rounded-xl p-2.5 shadow-xl text-xs space-y-1">
                            <div className="font-semibold text-white">{d.reason}</div>
                            <div className="text-slate-300">
                              {d.percentage}% ({d.formatted_time})
                            </div>
                            <div className="text-slate-400">{d.count} occurrences</div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-base font-extrabold text-white">
                  {pauseDistribution.total_paused_formatted}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Total Paused Time</span>
              </div>
            </div>

            {/* Legend on right */}
            <div className="space-y-1.5 w-full sm:w-auto text-xs">
              {pauseDistribution.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between space-x-3 text-[11px]">
                  <div className="flex items-center space-x-2 truncate">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-300 truncate">{item.reason}</span>
                  </div>
                  <span className="font-semibold text-slate-200 shrink-0">{item.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 3: Pause Time Trend */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white tracking-tight">Pause Time Trend</h3>
            <div className="relative" ref={pauseTimeframeRef}>
              <button
                type="button"
                onClick={() => setIsPauseTimeframeOpen(!isPauseTimeframeOpen)}
                className="inline-flex items-center space-x-1.5 px-2.5 py-1 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-lg text-[11px] text-slate-300 font-medium cursor-pointer"
              >
                <span>{pauseTimeframe}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isPauseTimeframeOpen && (
                <div className="absolute right-0 mt-1 w-28 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {(["Daily", "Weekly", "Monthly"] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        setPauseTimeframe(tf);
                        setIsPauseTimeframeOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                        pauseTimeframe === tf
                          ? "text-amber-400 font-semibold bg-amber-600/10"
                          : "text-slate-300 hover:bg-slate-800/70"
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center space-x-4 mt-2 text-[11px] text-slate-400">
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
              <span>Paused Time</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-white" />
              <span>Avg Pause per Session</span>
            </div>
          </div>

          {/* Mixed Chart: Paused Time Bar (Amber) + Avg Pause Line (White) */}
          <div className="h-56 mt-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart3Data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  axisLine={{ stroke: "#1E293B" }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  domain={[0, maxPausedMinutes]}
                  tickFormatter={(v) => `${v}m`}
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, maxAvgPause]}
                  tick={{ fill: "#64748B", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#0B1324] border border-slate-700/90 rounded-xl p-2.5 shadow-xl text-xs space-y-1">
                          <div className="font-semibold text-white">{d.date}</div>
                          <div className="text-amber-400">Paused Time: {d.pausedFormatted}</div>
                          <div className="text-slate-200">Avg Pause/Session: {d.avgPausePerSession}</div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="pausedMinutes"
                  fill="#F59E0B"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={32}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="avgPausePerSession"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  dot={{ fill: "#FFFFFF", r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. MIDDLE SECTION ROW 2: 3 CARDS                              */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Top Warriors by Pause Time */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg space-y-4">
          <h3 className="text-sm font-bold text-white tracking-tight">Top Warriors by Pause Time</h3>
          <div className="space-y-3.5">
            {topWarriorsList.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2.5">
                  <span className="text-[11px] font-semibold text-slate-500 w-3">{item.rank}</span>
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 shadow-sm"
                    style={{ backgroundColor: item.avatar_color }}
                  >
                    {item.initials}
                  </div>
                  <span className="font-semibold text-slate-200 truncate max-w-[110px]">
                    {item.employee_name}
                  </span>
                </div>
                {/* Horizontal Progress */}
                <div className="flex items-center space-x-3">
                  <div className="w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${item.progress_pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-slate-300 w-16 text-right">
                    {item.total_paused_formatted}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Top Pause Reasons by Frequency */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg space-y-4">
          <h3 className="text-sm font-bold text-white tracking-tight">Top Pause Reasons by Frequency</h3>
          <div className="space-y-3.5">
            {topReasonsList.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium truncate max-w-[130px]">{item.reason}</span>
                <div className="flex items-center space-x-3">
                  <div className="w-24 sm:w-28 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.progress_pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                  <span className="font-semibold text-slate-200 w-6 text-right">{item.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card 3: Session Status Donut */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <h3 className="text-sm font-bold text-white tracking-tight">Session Status</h3>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
            {/* Donut */}
            <div className="relative w-40 h-40 shrink-0 mx-auto">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sessionStatusDist.items}
                    dataKey="percentage"
                    nameKey="status_label"
                    innerRadius={50}
                    outerRadius={72}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {sessionStatusDist.items.map((entry, idx) => (
                      <Cell key={`status-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                          <div className="bg-[#0B1324] border border-slate-700/90 rounded-xl p-2.5 shadow-xl text-xs space-y-1">
                            <div className="font-semibold text-white">{d.status_label}</div>
                            <div className="text-slate-300">
                              {d.percentage}% ({d.count} sessions)
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-xl font-extrabold text-white">
                  {sessionStatusDist.total_sessions}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Sessions</span>
              </div>
            </div>

            {/* Legend on right */}
            <div className="space-y-2 w-full sm:w-auto text-xs">
              {sessionStatusDist.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between space-x-3 text-[11px]">
                  <div className="flex items-center space-x-2 truncate">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-300 truncate">{item.status_label}</span>
                  </div>
                  <span className="font-semibold text-slate-200 shrink-0">{item.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. TABLE: AUTO DIALER SESSIONS                                */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg space-y-4">
        {/* Table Header & Columns Toggle */}
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white tracking-tight">Auto Dialer Sessions</h3>

          <div className="relative" ref={columnsRef}>
            <button
              type="button"
              onClick={() => setIsColumnsOpen(!isColumnsOpen)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/70 rounded-xl text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
            >
              <ColumnsIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Columns</span>
            </button>
            {isColumnsOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-[#0B1324] border border-slate-700/80 rounded-2xl shadow-2xl z-30 p-2.5 space-y-1">
                <div className="text-[11px] font-bold text-slate-400 px-2 py-1">Toggle Columns</div>
                {[
                  { key: "rank", label: "#" },
                  { key: "dateTime", label: "Date & Time" },
                  { key: "employee", label: "Employee" },
                  { key: "campaign", label: "Campaign" },
                  { key: "duration", label: "Session Duration" },
                  { key: "attempts", label: "Call Attempts" },
                  { key: "connected", label: "Connected" },
                  { key: "pausedTime", label: "Paused Time" },
                  { key: "pauses", label: "Pauses" },
                ].map((col) => (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => toggleColumn(col.key)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer"
                  >
                    <span>{col.label}</span>
                    <div
                      className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                        visibleColumns[col.key]
                          ? "bg-blue-600 border-blue-500 text-white"
                          : "border-slate-600 bg-transparent"
                      }`}
                    >
                      {visibleColumns[col.key] && <Check className="w-2.5 h-2.5" />}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sessions Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                {visibleColumns.rank && <th className="py-3 pr-3 w-8">#</th>}
                {visibleColumns.dateTime && (
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("date")}
                  >
                    <div className="flex items-center space-x-1.5">
                      <span>DATE & TIME</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </div>
                  </th>
                )}
                {visibleColumns.employee && <th className="py-3 px-3">EMPLOYEE</th>}
                {visibleColumns.campaign && <th className="py-3 px-3">CAMPAIGN</th>}
                {visibleColumns.duration && (
                  <th
                    className="py-3 px-3 text-center cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("session_duration")}
                  >
                    <div className="flex items-center justify-center space-x-1.5">
                      <span>SESSION DURATION</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </div>
                  </th>
                )}
                {visibleColumns.attempts && (
                  <th
                    className="py-3 px-3 text-center cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("call_attempts")}
                  >
                    <div className="flex items-center justify-center space-x-1.5">
                      <span>CALL ATTEMPTS</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </div>
                  </th>
                )}
                {visibleColumns.connected && (
                  <th
                    className="py-3 px-3 text-center cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("connected_calls")}
                  >
                    <div className="flex items-center justify-center space-x-1.5">
                      <span>CONNECTED</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </div>
                  </th>
                )}
                {visibleColumns.pausedTime && (
                  <th
                    className="py-3 px-3 text-center cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("paused_time")}
                  >
                    <div className="flex items-center justify-center space-x-1.5">
                      <span>PAUSED TIME</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </div>
                  </th>
                )}
                {visibleColumns.pauses && (
                  <th
                    className="py-3 px-3 text-center cursor-pointer hover:text-white transition-colors"
                    onClick={() => handleSort("pauses")}
                  >
                    <div className="flex items-center justify-center space-x-1.5">
                      <span>PAUSES</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </div>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {tableItems.map((item, idx) => (
                <tr
                  key={item.session_id || idx}
                  onClick={() => setSelectedSession(item)}
                  className="hover:bg-slate-800/30 transition-colors cursor-pointer"
                >
                  {visibleColumns.rank && (
                    <td className="py-3.5 pr-3 text-slate-500 font-semibold">{item.rank}</td>
                  )}
                  {visibleColumns.dateTime && (
                    <td className="py-3.5 px-3 whitespace-nowrap text-slate-300">
                      {item.date_time_formatted}
                    </td>
                  )}
                  {visibleColumns.employee && (
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-bold text-white hover:text-blue-400 transition-colors">
                        {item.employee.name}
                      </span>
                    </td>
                  )}
                  {visibleColumns.campaign && (
                    <td className="py-3.5 px-3 text-slate-300 whitespace-nowrap">
                      {item.campaign.name}
                    </td>
                  )}
                  {visibleColumns.duration && (
                    <td className="py-3.5 px-3 text-center font-mono text-slate-300">
                      {item.session_duration_formatted}
                    </td>
                  )}
                  {visibleColumns.attempts && (
                    <td className="py-3.5 px-3 text-center text-slate-300 font-medium">
                      {item.call_attempts}
                    </td>
                  )}
                  {visibleColumns.connected && (
                    <td className="py-3.5 px-3 text-center font-bold text-white">
                      {item.connected_calls}
                    </td>
                  )}
                  {visibleColumns.pausedTime && (
                    <td className="py-3.5 px-3 text-center font-mono text-slate-300">
                      {item.paused_time_formatted}
                    </td>
                  )}
                  {visibleColumns.pauses && (
                    <td className="py-3.5 px-3 text-center text-slate-300 font-medium">
                      {item.pause_count}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-800/80 mt-2 text-xs">
          <div className="text-slate-400">
            Showing <span className="font-bold text-white">{tablePagination.showing_from} - {tablePagination.showing_to}</span> of{" "}
            <span className="font-bold text-white">{tablePagination.total_records}</span>
          </div>

          <div className="flex items-center space-x-3">
            {/* Page number buttons */}
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => handlePageChange(tablePagination.page - 1)}
                disabled={tablePagination.page <= 1}
                className="w-7 h-7 rounded-lg bg-[#090F1E] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {/* Numbered pills */}
              {Array.from({ length: Math.min(5, tablePagination.total_pages) }, (_, i) => i + 1).map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => handlePageChange(pg)}
                  className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    tablePagination.page === pg
                      ? "bg-[#1D68FE] text-white shadow-sm"
                      : "bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  {pg}
                </button>
              ))}

              {tablePagination.total_pages > 5 && (
                <>
                  <span className="text-slate-500 px-1 text-xs">...</span>
                  <button
                    type="button"
                    onClick={() => handlePageChange(tablePagination.total_pages)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      tablePagination.page === tablePagination.total_pages
                        ? "bg-[#1D68FE] text-white shadow-sm"
                        : "bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {tablePagination.total_pages}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => handlePageChange(tablePagination.page + 1)}
                disabled={tablePagination.page >= tablePagination.total_pages}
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
      {/* 6. SESSION DETAILS MODAL                                      */}
      {/* ------------------------------------------------------------- */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shadow-md"
                  style={{ backgroundColor: selectedSession.employee.avatar_color }}
                >
                  {selectedSession.employee.initials}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{selectedSession.employee.name}</h3>
                  <p className="text-xs text-slate-400">Session #{selectedSession.session_id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#080E1E] p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 block text-[11px]">Campaign</span>
                <span className="font-bold text-white mt-0.5 block">{selectedSession.campaign.name}</span>
              </div>
              <div className="bg-[#080E1E] p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 block text-[11px]">Date & Time</span>
                <span className="font-bold text-white mt-0.5 block">{selectedSession.date_time_formatted}</span>
              </div>
              <div className="bg-[#080E1E] p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 block text-[11px]">Session Duration</span>
                <span className="font-mono font-bold text-white mt-0.5 block">
                  {selectedSession.session_duration_formatted}
                </span>
              </div>
              <div className="bg-[#080E1E] p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 block text-[11px]">Call Attempts / Connected</span>
                <span className="font-bold text-white mt-0.5 block">
                  {selectedSession.call_attempts} attempts / {selectedSession.connected_calls} connected
                </span>
              </div>
              <div className="bg-[#080E1E] p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 block text-[11px]">Paused Time</span>
                <span className="font-mono font-bold text-amber-400 mt-0.5 block">
                  {selectedSession.paused_time_formatted} ({selectedSession.pause_count} pauses)
                </span>
              </div>
              <div className="bg-[#080E1E] p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 block text-[11px]">Primary Pause Reason</span>
                <span className="font-bold text-blue-400 mt-0.5 block">{selectedSession.pause_reason}</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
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

export default SessionsPausesView;
