"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Phone, PhoneCall, PhoneOff, Clock, Users, Loader2, Sliders, RefreshCw, Radio, Layers, MessageSquare } from "lucide-react";
import { AppShell } from "@/components/AppShell/AppShell";
import { DateRangePopover } from "@/components/Dashboard/DateRangePopover";
import { FilterDropdownPopover, FilterOption } from "@/components/Dashboard/FilterDropdownPopover";
import { GlobalSearchPopover } from "@/components/AppShell/GlobalSearchPopover";
import { KpiCard } from "@/components/Dashboard/KpiCard";
import { MissedRecoveryKpiCard } from "@/components/Dashboard/MissedRecoveryKpiCard";
import { MissedRecoveryCard } from "@/components/Dashboard/MissedRecoveryCard";
import { TalkTimeCard } from "@/components/Dashboard/TalkTimeCard";
import { ActiveAgentsCard } from "@/components/Dashboard/ActiveAgentsCard";
import { MissedRecoveryCallsModal, MissedResponseFilterTab } from "@/components/Dashboard/MissedRecoveryCallsModal";
import { ActiveAgentsModal } from "@/components/Dashboard/ActiveAgentsModal";
import { AutodialerAnalyticsView } from "@/components/Dashboard/AutodialerAnalyticsView";
import { AutodialerReportPage } from "@/components/AutodialerReport/AutodialerReportPage";
import { CampaignManagementView } from "@/components/Campaigns/CampaignManagementView";
import { LeadManagementView } from "@/components/Campaigns/LeadManagementView";
import { WhatsAppDashboardView } from "@/components/whatsapp/WhatsAppDashboardView";
import { TrendChart } from "@/components/Dashboard/TrendChart";
import { OutcomesChart } from "@/components/Dashboard/OutcomesChart";
import { HourlyChart } from "@/components/Dashboard/HourlyChart";
import { RatioRecoveryChart } from "@/components/Dashboard/RatioRecoveryChart";
import { useSession } from "@/lib/session";
import {
  getDashboardFilters,
  getDashboardSummary,
  getDashboardTrend,
  getDashboardOutcomes,
  getDashboardHourly,
  getDashboardRatioRecovery,
  getDashboardAutodialer,
  DashboardQueryParams
} from "@/lib/api";
import {
  DashboardFiltersResponse,
  DashboardSummaryResponse,
  DashboardTrendResponse,
  DashboardOutcomesResponse,
  DashboardHourlyResponse,
  DashboardRatioRecoveryResponse,
  AutodialerAnalyticsResponse,
  CallFilterType,
  DashboardDesignation,
  DashboardManager
} from "@/types/api";
import {
  formatNumber,
  formatDuration,
  getTodayInTimezone,
  subtractDays,
  getSubtreeEmployees
} from "@/lib/formatters";

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useSession();

  // Tab State: "sync" | "autodialing" | "campaigns" | "leads" | "whatsapp"
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"sync" | "autodialing" | "campaigns" | "leads" | "whatsapp">(
    tabParam === "autodialing" || tabParam === "campaigns" || tabParam === "leads" || tabParam === "whatsapp"
      ? tabParam
      : "sync"
  );

  useEffect(() => {
    if (
      tabParam === "autodialing" ||
      tabParam === "sync" ||
      tabParam === "campaigns" ||
      tabParam === "leads" ||
      tabParam === "whatsapp"
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    const cId = searchParams.get("campaign_id");
    setCampaignId(cId ? Number(cId) : null);
  }, [searchParams]);

  const timezone = session?.organization?.timezone || "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);
  const defaultFrom = subtractDays(todayStr, 6);

  // Filter States from URL or defaults
  const from = searchParams.get("from") || defaultFrom;
  const to = searchParams.get("to") || todayStr;
  const designationId = searchParams.get("designation_id")
    ? Number(searchParams.get("designation_id"))
    : null;
  const managerId = searchParams.get("manager_id")
    ? Number(searchParams.get("manager_id"))
    : null;
  const userId = searchParams.get("user_id")
    ? Number(searchParams.get("user_id"))
    : null;

  // Header Auto-Refresh & Live Pill State
  const [isLive, setIsLive] = useState<boolean>(true);
  const [isMissedCallsModalOpen, setIsMissedCallsModalOpen] = useState<boolean>(false);
  const [missedCallsInitialTab, setMissedCallsInitialTab] = useState<MissedResponseFilterTab>("all");
  const [isActiveAgentsModalOpen, setIsActiveAgentsModalOpen] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  // Filters Data
  const [filtersData, setFiltersData] = useState<DashboardFiltersResponse | null>(null);

  // Widgets Independent Data States
  const [summaryData, setSummaryData] = useState<DashboardSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [trendMetric, setTrendMetric] = useState<"calls" | "talk_time">("calls");
  const [trendData, setTrendData] = useState<DashboardTrendResponse | null>(null);
  const [trendLoading, setTrendLoading] = useState<boolean>(true);
  const [trendError, setTrendError] = useState<string | null>(null);

  const [outcomesFilter, setOutcomesFilter] = useState<CallFilterType>("outgoing");
  const [outcomesData, setOutcomesData] = useState<DashboardOutcomesResponse | null>(null);
  const [outcomesLoading, setOutcomesLoading] = useState<boolean>(true);
  const [outcomesError, setOutcomesError] = useState<string | null>(null);

  const [hourlyMetric, setHourlyMetric] = useState<"calls" | "talk_time" | "avg">("calls");
  const [hourlyData, setHourlyData] = useState<DashboardHourlyResponse | null>(null);
  const [hourlyLoading, setHourlyLoading] = useState<boolean>(true);
  const [hourlyError, setHourlyError] = useState<string | null>(null);

  const [ratioData, setRatioData] = useState<DashboardRatioRecoveryResponse | null>(null);
  const [ratioLoading, setRatioLoading] = useState<boolean>(true);
  const [ratioError, setRatioError] = useState<string | null>(null);

  // Auto Dialing Analytics State
  const [campaignId, setCampaignId] = useState<number | null>(
    searchParams.get("campaign_id") ? Number(searchParams.get("campaign_id")) : null
  );
  const [autodialerData, setAutodialerData] = useState<AutodialerAnalyticsResponse | null>(null);
  const [autodialerLoading, setAutodialerLoading] = useState<boolean>(true);
  const [autodialerError, setAutodialerError] = useState<string | null>(null);

  // Helper to update URL query params
  const updateQueryParams = useCallback(
    (newParams: Partial<{
      from: string;
      to: string;
      designation_id: number | null;
      manager_id: number | null;
      user_id: number | null;
      campaign_id: number | null;
      tab: "sync" | "autodialing" | "campaigns" | "leads" | "whatsapp";
    }>) => {
      const params = new URLSearchParams(searchParams.toString());

      if (newParams.from !== undefined) params.set("from", newParams.from);
      if (newParams.to !== undefined) params.set("to", newParams.to);

      if (newParams.designation_id !== undefined) {
        if (newParams.designation_id !== null) params.set("designation_id", String(newParams.designation_id));
        else params.delete("designation_id");
      }
      if (newParams.manager_id !== undefined) {
        if (newParams.manager_id !== null) params.set("manager_id", String(newParams.manager_id));
        else params.delete("manager_id");
      }
      if (newParams.user_id !== undefined) {
        if (newParams.user_id !== null) params.set("user_id", String(newParams.user_id));
        else params.delete("user_id");
      }
      if (newParams.campaign_id !== undefined) {
        if (newParams.campaign_id !== null) params.set("campaign_id", String(newParams.campaign_id));
        else params.delete("campaign_id");
      }
      if (newParams.tab !== undefined) {
        params.set("tab", newParams.tab);
      }

      router.replace(`/dashboard?${params.toString()}`);
    },
    [router, searchParams]
  );

  const handleTabChange = (tab: "sync" | "autodialing" | "campaigns" | "leads" | "whatsapp") => {
    setActiveTab(tab);
    updateQueryParams({ tab });
  };

  // Load Filters dataset on mount
  useEffect(() => {
    getDashboardFilters().then(setFiltersData).catch(() => { });
  }, []);

  // Fetch functions for each widget
  const currentParams: DashboardQueryParams = {
    from,
    to,
    designation_id: designationId || undefined,
    manager_id: managerId || undefined,
    user_id: userId || undefined,
  };

  const fetchSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const data = await getDashboardSummary(currentParams);
      setSummaryData(data);
    } catch (err: any) {
      setSummaryError(err.message || "Failed to load summary");
    } finally {
      setSummaryLoading(false);
    }
  }, [from, to, designationId, managerId, userId]);

  const fetchTrend = useCallback(async () => {
    setTrendLoading(true);
    setTrendError(null);
    try {
      const data = await getDashboardTrend({ ...currentParams, metric: trendMetric });
      setTrendData(data);
    } catch (err: any) {
      setTrendError(err.message || "Failed to load trend");
    } finally {
      setTrendLoading(false);
    }
  }, [from, to, designationId, managerId, userId, trendMetric]);

  const fetchOutcomes = useCallback(async () => {
    setOutcomesLoading(true);
    setOutcomesError(null);
    try {
      const data = await getDashboardOutcomes({ ...currentParams, call_filter: outcomesFilter });
      setOutcomesData(data);
    } catch (err: any) {
      setOutcomesError(err.message || "Failed to load outcomes");
    } finally {
      setOutcomesLoading(false);
    }
  }, [from, to, designationId, managerId, userId, outcomesFilter]);

  const fetchHourly = useCallback(async () => {
    setHourlyLoading(true);
    setHourlyError(null);
    try {
      const data = await getDashboardHourly({ ...currentParams, metric: hourlyMetric });
      setHourlyData(data);
    } catch (err: any) {
      setHourlyError(err.message || "Failed to load hourly distribution");
    } finally {
      setHourlyLoading(false);
    }
  }, [from, to, designationId, managerId, userId, hourlyMetric]);

  const fetchRatio = useCallback(async () => {
    setRatioLoading(true);
    setRatioError(null);
    try {
      const data = await getDashboardRatioRecovery(currentParams);
      setRatioData(data);
    } catch (err: any) {
      setRatioError(err.message || "Failed to load ratio & recovery");
    } finally {
      setRatioLoading(false);
    }
  }, [from, to, designationId, managerId, userId]);

  const fetchAutodialer = useCallback(async () => {
    setAutodialerLoading(true);
    setAutodialerError(null);
    try {
      const data = await getDashboardAutodialer({
        from,
        to,
        campaign_id: campaignId || undefined,
        designation_id: designationId || undefined,
        manager_id: managerId || undefined,
        user_id: userId || undefined,
      });
      setAutodialerData(data);
      const now = new Date();
      setLastUpdated(now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }));
    } catch (err: any) {
      setAutodialerError(err.message || "Failed to load autodialer analytics");
    } finally {
      setAutodialerLoading(false);
    }
  }, [from, to, campaignId, designationId, managerId, userId]);

  useEffect(() => {
    if (activeTab === "autodialing") {
      fetchAutodialer();
    }
  }, [fetchAutodialer, activeTab]);

  const fetchAllWidgets = useCallback(() => {
    fetchSummary();
    fetchTrend();
    fetchOutcomes();
    fetchHourly();
    fetchRatio();
    const now = new Date();
    setLastUpdated(now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }));
  }, [fetchSummary, fetchTrend, fetchOutcomes, fetchHourly, fetchRatio]);

  useEffect(() => {
    if (activeTab === "sync") {
      fetchAllWidgets();
    }
  }, [fetchAllWidgets, activeTab]);

  // Auto-refresh every 45s when Live is enabled
  useEffect(() => {
    if (!isLive) return;

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        if (activeTab === "sync") {
          fetchAllWidgets();
        } else if (activeTab === "autodialing") {
          fetchAutodialer();
        }
      }
    }, 45000);

    return () => clearInterval(interval);
  }, [isLive, activeTab, fetchAllWidgets, fetchAutodialer]);

  const handleDateChange = (newFrom: string, newTo: string) => {
    updateQueryParams({ from: newFrom, to: newTo });
  };

  const handleDateClear = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("from");
    params.delete("to");
    router.replace(`/dashboard?${params.toString()}`);
  };

  const handleDesignationSelect = (id: number | null) => {
    updateQueryParams({ designation_id: id });
  };

  const handleManagerSelect = (id: number | null) => {
    updateQueryParams({ manager_id: id, user_id: null });
  };

  const handleEmployeeSelect = (id: number | null) => {
    updateQueryParams({ user_id: id });
  };

  const allEmployees = filtersData?.employees || [];
  const narrowedEmployees = getSubtreeEmployees(allEmployees, managerId);
  const selectedManager = filtersData?.managers.find((m) => Number(m.id) === Number(managerId));

  const designationOptions: FilterOption[] = [
    { id: null, label: "All Designations" },
    ...(filtersData?.designations.map((d: DashboardDesignation) => ({ id: d.id, label: d.title })) || []),
  ];

  const managerOptions: FilterOption[] = [
    { id: null, label: "All Managers" },
    ...(filtersData?.managers.map((m: DashboardManager) => ({ id: m.id, label: m.full_name, subtitle: m.designation_title })) || []),
  ];

  const employeeOptions: FilterOption[] =
    managerId !== null && narrowedEmployees.length === 0
      ? [
        {
          id: null,
          label: selectedManager
            ? `No employees under ${selectedManager.full_name}`
            : "No employees under this manager",
        },
      ]
      : [
        {
          id: null,
          label: selectedManager
            ? `All Employees under ${selectedManager.full_name} (${narrowedEmployees.length})`
            : "All Employees",
        },
        ...narrowedEmployees.map((e) => ({
          id: e.id,
          label: e.full_name,
          subtitle: e.designation_title,
        })),
      ];

  const totals = summaryData?.totals;
  const series = summaryData?.series;
  const deltas = summaryData?.delta_pct;
  const rates = summaryData?.rates;

  const isZeroCalls = totals && totals.total_calls === 0;

  return (
    <AppShell
      title="Dashboard"
      subtitle={
        activeTab === "sync"
          ? "Monitor your organization's calling performance and lead engagement."
          : activeTab === "autodialing"
            ? "Real-time auto dialer calling performance, campaigns, and queue statistics."
            : activeTab === "campaigns"
              ? "Manage, schedule, and configure automated calling campaigns and caller squads."
              : activeTab === "leads"
                ? "View, filter, and import leads with stage transitions and caller assignment."
                : "Meta WhatsApp broadcast campaigns, template metrics, and message delivery intelligence."
      }
      isLive={isLive}
      onToggleLive={() => setIsLive(!isLive)}
      onRefreshAll={activeTab === "sync" ? fetchAllWidgets : fetchAutodialer}
      lastUpdated={lastUpdated}
    >
      <div className="space-y-6">
        {/* Dashboard Navigation Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="bg-[#0B1324] p-1 rounded-xl border border-slate-800/90 inline-flex flex-wrap items-center gap-1 shadow-md">
            {/* 1. Sync Dashboard */}
            <button
              type="button"
              onClick={() => handleTabChange("sync")}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === "sync"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${activeTab === "sync" ? "text-white" : "text-blue-400"}`} />
              <span>Call Log</span>
            </button>

            {/* 2. Auto Dialing Dashboard */}
            <button
              type="button"
              onClick={() => handleTabChange("autodialing")}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === "autodialing"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
            >
              <Radio className={`w-3.5 h-3.5 ${activeTab === "autodialing" ? "text-white" : "text-amber-400"}`} />
              <span>Auto Dialing</span>
            </button>

            {/* 3. Campaign Management */}
            <button
              type="button"
              onClick={() => handleTabChange("campaigns")}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === "campaigns"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
            >
              <Layers className={`w-3.5 h-3.5 ${activeTab === "campaigns" ? "text-white" : "text-indigo-400"}`} />
              <span>Campaign Management</span>
            </button>

            {/* 4. Lead Management */}
            <button
              type="button"
              onClick={() => handleTabChange("leads")}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === "leads"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
            >
              <Users className={`w-3.5 h-3.5 ${activeTab === "leads" ? "text-white" : "text-teal-400"}`} />
              <span>Lead Management</span>
            </button>

            {/* 5. WhatsApp Channel Dashboard */}
            <button
              type="button"
              onClick={() => handleTabChange("whatsapp")}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === "whatsapp"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
            >
              <MessageSquare className={`w-3.5 h-3.5 ${activeTab === "whatsapp" ? "text-white" : "text-emerald-400"}`} />
              <span>WhatsApp Channel</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Sync Dashboard */}
        {activeTab === "sync" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Sticky Filter Bar */}
            <div className="sticky top-[69px] z-20 bg-[#030712]/95 backdrop-blur-md py-3 border-b border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <DateRangePopover
                  from={from}
                  to={to}
                  timezone={timezone}
                  onApply={handleDateChange}
                  onClear={searchParams.get("from") ? handleDateClear : undefined}
                />

                <FilterDropdownPopover
                  defaultLabel="All Managers"
                  options={managerOptions}
                  selectedId={managerId}
                  onSelect={handleManagerSelect}
                />

                <FilterDropdownPopover
                  defaultLabel={
                    selectedManager
                      ? `All Employees (${narrowedEmployees.length})`
                      : "All Employees"
                  }
                  options={employeeOptions}
                  selectedId={userId}
                  onSelect={handleEmployeeSelect}
                />

                {/* <Link
                  href="/employee-registry"
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-700/60 bg-[#0B1324] hover:bg-slate-800/80 hover:border-slate-500 text-xs text-slate-300 hover:text-white font-medium transition-colors"
                >
                  <Users className="w-3.5 h-3.5 text-blue-400" />
                  <span>Employee Registry</span>
                </Link>

                <Link
                  href="/manage-access"
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-700/60 bg-[#0B1324] hover:bg-slate-800/80 hover:border-slate-500 text-xs text-slate-300 hover:text-white font-medium transition-colors"
                >
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Autodialer Settings</span>
                </Link> */}
              </div>

              <div className="w-full md:w-auto">
                <GlobalSearchPopover
                  employees={managerId ? narrowedEmployees : allEmployees}
                  selectedEmployeeId={userId}
                  onSelectEmployee={handleEmployeeSelect}
                />
              </div>
            </div>

            {/* Page Level Zero State */}
            {isZeroCalls && !summaryLoading && (
              <div className="p-8 bg-[#080E1E] border border-slate-800 rounded-2xl text-center space-y-2">
                <PhoneOff className="w-8 h-8 text-slate-500 mx-auto" />
                <h3 className="text-base font-bold text-slate-200">No calls synced for this period</h3>
                <p className="text-xs text-slate-400">Try changing your date range or filter selection.</p>
              </div>
            )}

            {/* 4 KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard
                title="Total Calls"
                value={formatNumber(totals?.total_calls || 0)}
                deltaPct={deltas?.total_calls ?? null}
                secondaryText={`vs previous ${summaryData?.range.days || 7} days`}
                icon={Phone}
                colorScheme="blue"
                seriesData={series?.total_calls}
                loading={summaryLoading}
                onClick={() => {
                  setMissedCallsInitialTab("total");
                  setIsMissedCallsModalOpen(true);
                }}
              />
              <KpiCard
                title="Answered Calls"
                value={formatNumber(totals?.answered_calls || 0)}
                deltaPct={deltas?.answered_calls ?? null}
                secondaryText={`${rates?.answer_rate_pct || 0}% answer rate`}
                icon={PhoneCall}
                colorScheme="green"
                seriesData={series?.answered_calls}
                loading={summaryLoading}
                onClick={() => {
                  setMissedCallsInitialTab("answered");
                  setIsMissedCallsModalOpen(true);
                }}
              />
              <KpiCard
                title="Missed Calls"
                value={formatNumber(totals?.missed_calls || 0)}
                deltaPct={deltas?.missed_calls ?? null}
                secondaryText={`${rates?.missed_rate_pct || 0}% missed rate`}
                icon={PhoneOff}
                colorScheme="red"
                seriesData={series?.missed_calls}
                isInvertedDelta={true}
                loading={summaryLoading}
                onClick={() => {
                  setMissedCallsInitialTab("missed");
                  setIsMissedCallsModalOpen(true);
                }}
              />
              <MissedRecoveryKpiCard
                title="Unresponded Calls"
                missedCalls={totals?.missed_calls || 0}
                respondedCalls={totals?.responded_calls || 0}
                unrespondedCalls={totals?.unresponded_calls || 0}
                responseRatePct={rates?.response_rate_pct || 0}
                deltaResponseRate={deltas?.responded_calls ?? null}
                periodDays={summaryData?.range.days || 7}
                onOpenDetails={(tab) => {
                  setMissedCallsInitialTab(tab || "unresponded");
                  setIsMissedCallsModalOpen(true);
                }}
                loading={summaryLoading}
              />
            </div>

            {/* Missed Call Recovery Banner (Only Numbers for Responded & Unresponded) */}
            <MissedRecoveryCard
              missedCalls={totals?.missed_calls || 0}
              respondedCalls={totals?.responded_calls || 0}
              unrespondedCalls={totals?.unresponded_calls || 0}
              responseRatePct={rates?.response_rate_pct || 0}
              deltaResponseRate={deltas?.responded_calls ?? null}
              periodDays={summaryData?.range.days || 7}
              onOpenDetails={(tab) => {
                setMissedCallsInitialTab(tab === "all" ? "missed" : (tab || "missed"));
                setIsMissedCallsModalOpen(true);
              }}
              loading={summaryLoading}
            />

            {/* Separate Total Talk Time & Active Agents Horizontal Banners */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <TalkTimeCard
                talkTimeSeconds={totals?.talk_time_seconds || 0}
                avgDurationSeconds={totals?.avg_duration_seconds || 0}
                deltaTalkTime={deltas?.talk_time_seconds ?? null}
                periodDays={summaryData?.range.days || 7}
                loading={summaryLoading}
              />

              <ActiveAgentsCard
                activeAgents={totals?.active_agents || 0}
                totalAgents={totals?.total_agents || 0}
                activeAgentPct={rates?.active_agent_pct || 0}
                deltaActiveAgents={deltas?.active_agents ?? null}
                periodDays={summaryData?.range.days || 7}
                loading={summaryLoading}
                onViewAgents={() => setIsActiveAgentsModalOpen(true)}
              />
            </div>

            {/* 2-Column Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <TrendChart
                data={trendData}
                loading={trendLoading}
                error={trendError}
                onRetry={fetchTrend}
                metric={trendMetric}
                onMetricChange={setTrendMetric}
              />

              <OutcomesChart
                data={outcomesData}
                loading={outcomesLoading}
                error={outcomesError}
                onRetry={fetchOutcomes}
                callFilter={outcomesFilter}
                onFilterChange={setOutcomesFilter}
              />

              <HourlyChart
                data={hourlyData}
                loading={hourlyLoading}
                error={hourlyError}
                onRetry={fetchHourly}
                metric={hourlyMetric}
                onMetricChange={setHourlyMetric}
              />

              <RatioRecoveryChart
                data={ratioData}
                loading={ratioLoading}
                error={ratioError}
                onRetry={fetchRatio}
                onOpenDetails={(tab) => {
                  setMissedCallsInitialTab(tab || "all");
                  setIsMissedCallsModalOpen(true);
                }}
              />
            </div>
          </div>
        )}

        {/* Tab 2: Auto Dialing Dashboard */}
        {activeTab === "autodialing" && (
          <div className="animate-in fade-in duration-200">
            <Suspense fallback={
              <div className="py-24 flex items-center justify-center space-x-2 text-xs font-semibold text-blue-400">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Loading Auto Dialer Reports…</span>
              </div>
            }>
              <AutodialerReportPage />
            </Suspense>
          </div>
        )}

        {/* Tab 3: Campaign Management */}
        {activeTab === "campaigns" && (
          <CampaignManagementView
            onNavigateToLeads={(campId) => {
              if (campId) setCampaignId(campId);
              handleTabChange("leads");
            }}
          />
        )}

        {/* Tab 4: Lead Management */}
        {activeTab === "leads" && (
          <LeadManagementView initialCampaignId={campaignId} />
        )}

        {/* Tab 5: WhatsApp Channel Dashboard */}
        {activeTab === "whatsapp" && (
          <WhatsAppDashboardView />
        )}
      </div>
      <MissedRecoveryCallsModal
        isOpen={isMissedCallsModalOpen}
        onClose={() => setIsMissedCallsModalOpen(false)}
        initialFilter={missedCallsInitialTab}
        initialEmployeeId={userId}
        managerId={managerId}
        managerName={selectedManager?.full_name}
        employees={managerId ? narrowedEmployees : allEmployees}
        dashboardRange={{
          range:
            searchParams.get("range") ||
            (from === defaultFrom && to === todayStr
              ? "7d"
              : from === todayStr && to === todayStr
              ? "today"
              : from === subtractDays(todayStr, 1) && to === subtractDays(todayStr, 1)
              ? "yesterday"
              : from === subtractDays(todayStr, 29) && to === todayStr
              ? "30d"
              : "custom"),
          from,
          to,
        }}
      />

      <ActiveAgentsModal
        isOpen={isActiveAgentsModalOpen}
        onClose={() => setIsActiveAgentsModalOpen(false)}
        managerId={managerId}
        dashboardRange={{ range: searchParams.get("range") || "7d", from, to }}
      />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#030712] flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
          <div className="text-sm font-semibold text-slate-300">Loading Dashboard…</div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
