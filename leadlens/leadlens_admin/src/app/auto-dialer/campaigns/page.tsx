"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell/AppShell";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Plus,
  Clock,
  MoreVertical,
  Layers,
  X,
  Trash2,
  CheckCircle2,
  Edit2,
  Loader2,
  Check,
  Users,
  AlertCircle,
  AlertTriangle,
  RotateCw,
  TrendingUp,
  FileText,
  ShieldAlert,
  FileSpreadsheet,
  Eye,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";
import { useSession } from "@/lib/session";
import {
  getAdminCampaigns,
  updateCampaign,
  deleteCampaign,
  getEmployeeRegistry,
  getCampaignFields,
  updateCampaignFields,
} from "@/lib/api";
import {
  SuperAdminCampaignItem,
  SuperAdminStatusCounts,
  CampaignStatusFilter,
  CampaignUpdateRequest,
  CampaignDeleteRequest,
  CampaignFieldCreate,
} from "@/types/api";
import { DynamicColumnBuilder } from "@/components/Campaigns/DynamicColumnBuilder";
import { FrappeLeadImportModal } from "@/components/Campaigns/FrappeLeadImportModal";
import { AssignCampaignGroupModal } from "@/components/Campaigns/AssignCampaignGroupModal";
import { CampaignDetailsModal } from "@/components/Campaigns/CampaignDetailsModal";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";
import { ThemedDatePicker } from "@/components/Common/ThemedDatePicker";

export interface AgentItem {
  id: number;
  full_name: string;
  email: string;
  role: string;
  designation: string;
  status: string;
}

const FALLBACK_AGENTS: AgentItem[] = [
  { id: 102, full_name: "Aakash Verma", email: "aakash@leadlens.ai", role: "employee", designation: "Senior Telecaller", status: "active" },
  { id: 105, full_name: "Pooja Sharma", email: "pooja@leadlens.ai", role: "employee", designation: "Outbound Lead Specialist", status: "active" },
  { id: 108, full_name: "Rohan Nair", email: "rohan@leadlens.ai", role: "employee", designation: "Inside Sales Executive", status: "active" },
  { id: 112, full_name: "Sneha Patel", email: "sneha@leadlens.ai", role: "employee", designation: "Account Executive", status: "active" },
  { id: 115, full_name: "Vikram Malhotra", email: "vikram@leadlens.ai", role: "employee", designation: "Telecalling Agent", status: "active" },
  { id: 120, full_name: "Deepika Rao", email: "deepika@leadlens.ai", role: "employee", designation: "Senior Calling Officer", status: "active" },
];

const STATUS_TABS: {
  key: CampaignStatusFilter;
  label: string;
  countKey: keyof SuperAdminStatusCounts;
}[] = [
  { key: "all", label: "All Campaigns", countKey: "all" },
  { key: "ongoing", label: "Ongoing", countKey: "ongoing" },
  { key: "upcoming", label: "Upcoming", countKey: "upcoming" },
  { key: "completed", label: "Completed", countKey: "completed" },
  { key: "deleted", label: "Deleted", countKey: "deleted" },
];

export default function CampaignManagementPage() {
  const { addToast } = useSession();

  // Campaign List & Status Counts State from GET /api/v1/admin/campaigns
  const [campaigns, setCampaigns] = useState<SuperAdminCampaignItem[]>([]);
  const [statusCounts, setStatusCounts] = useState<SuperAdminStatusCounts>({
    all: 0,
    upcoming: 0,
    ongoing: 0,
    completed: 0,
    deleted: 0,
  });
  const [activeTab, setActiveTab] = useState<CampaignStatusFilter>("all");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Actions Popover State
  const [activeActionMenuId, setActiveActionMenuId] = useState<number | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right: number } | null>(null);

  // Update Campaign Modal State (PUT /api/v1/admin/campaigns/{id})
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState<boolean>(false);
  const [editingCampaign, setEditingCampaign] = useState<SuperAdminCampaignItem | null>(null);
  const [updateName, setUpdateName] = useState<string>("");
  const [updateDescription, setUpdateDescription] = useState<string>("");
  const [updateStartDate, setUpdateStartDate] = useState<string>("2026-10-18");
  const [updateEndDate, setUpdateEndDate] = useState<string>("2026-11-15");
  const [updateCallingHoursStart, setUpdateCallingHoursStart] = useState<string>("09:30");
  const [updateCallingHoursEnd, setUpdateCallingHoursEnd] = useState<string>("19:00");
  const [updateCallGapSeconds, setUpdateCallGapSeconds] = useState<number>(25);
  const [updateAssignmentMode, setUpdateAssignmentMode] = useState<"all" | "specific">("all");
  const [updateSelectedAgentIds, setUpdateSelectedAgentIds] = useState<number[]>([]);
  const [updateCustomFields, setUpdateCustomFields] = useState<CampaignFieldCreate[]>([]);
  const [isLoadingFields, setIsLoadingFields] = useState<boolean>(false);
  const [agents, setAgents] = useState<AgentItem[]>(FALLBACK_AGENTS);
  const [agentSearch, setAgentSearch] = useState<string>("");
  const [isLoadingAgents, setIsLoadingAgents] = useState<boolean>(false);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  // Safe Soft-Delete Campaign Modal State (DELETE /api/v1/admin/campaigns/{id})
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [campaignToDelete, setCampaignToDelete] = useState<SuperAdminCampaignItem | null>(null);
  const [deleteReason, setDeleteReason] = useState<string>("");
  const [deleteNotifyAgents, setDeleteNotifyAgents] = useState<boolean>(true);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Frappe Lead Import Modal State
  const [importModalCampaign, setImportModalCampaign] = useState<SuperAdminCampaignItem | null>(null);
  const [assignGroupModalCampaign, setAssignGroupModalCampaign] = useState<SuperAdminCampaignItem | null>(null);
  const [detailsModalCampaignId, setDetailsModalCampaignId] = useState<number | null>(null);

  // Debounce search query input (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Fetch campaigns from GET /api/v1/admin/campaigns
  const fetchCampaigns = useCallback(
    async (showLoader = true) => {
      if (showLoader) setIsLoading(true);
      try {
        const response = await getAdminCampaigns({
          status: activeTab,
          search: debouncedSearch.trim() || null,
          start_date: startDate || null,
          end_date: endDate || null,
          page: currentPage,
          page_size: pageSize,
        });

        setCampaigns(response.items || []);
        if (response.status_counts) {
          setStatusCounts(response.status_counts);
        }
        setTotalCount(response.total ?? 0);
        setTotalPages(Math.max(1, response.total_pages ?? 1));
      } catch (err: any) {
        console.error("Failed to load campaigns:", err);
        if (addToast) {
          addToast("Unable to fetch centralized campaigns. Using cached view.", "info");
        }
      } finally {
        if (showLoader) setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [activeTab, debouncedSearch, startDate, endDate, currentPage, pageSize, addToast]
  );

  // Trigger fetch on tab, debounced search, date filters, or pagination change
  useEffect(() => {
    fetchCampaigns(true);
  }, [fetchCampaigns]);

  // Close popovers on click outside, window resize, or scroll
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-action-menu="true"]')) {
        setActiveActionMenuId(null);
        setMenuPosition(null);
      }
    };
    const handleCloseMenu = () => {
      setActiveActionMenuId(null);
      setMenuPosition(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("resize", handleCloseMenu);
    window.addEventListener("scroll", handleCloseMenu, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", handleCloseMenu);
      window.removeEventListener("scroll", handleCloseMenu, true);
    };
  }, []);

  const activeCampaign = useMemo(() => {
    return campaigns.find((c) => c.id === activeActionMenuId) || null;
  }, [campaigns, activeActionMenuId]);

  // Load agents from employee registry for assignment editor
  useEffect(() => {
    let isMounted = true;
    async function loadAgents() {
      setIsLoadingAgents(true);
      try {
        const res = await getEmployeeRegistry({
          page: 1,
          page_size: 100,
          from: "2026-10-01",
          to: "2026-10-31",
        });
        if (isMounted && res?.items && res.items.length > 0) {
          const mapped: AgentItem[] = res.items.map((item) => ({
            id: item.id,
            full_name: item.full_name,
            email: item.email,
            role: item.role,
            designation: item.designation_title || "Calling Agent",
            status: item.status || "active",
          }));
          setAgents(mapped);
        }
      } catch (err) {
        // Fallback to FALLBACK_AGENTS
      } finally {
        if (isMounted) setIsLoadingAgents(false);
      }
    }
    loadAgents();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handle Export CSV
  const handleExport = () => {
    if (campaigns.length === 0) {
      if (addToast) addToast("No campaigns available to export.", "info");
      return;
    }
    const headers = [
      "ID",
      "Campaign Name",
      "Type",
      "Status",
      "Total Leads",
      "Completed Leads",
      "Pending Leads",
      "Retry Leads",
      "Assigned Agents",
      "Start Date",
      "End Date",
      "Calling Hours",
      "Call Gap Seconds",
      "Creator",
      "Created At",
      "Deleted At",
      "Deletion Reason",
    ];
    const rows = campaigns.map((c) => [
      c.id,
      `"${c.name.replace(/"/g, '""')}"`,
      c.campaign_type || "autodialer",
      c.status,
      c.total_leads_count,
      c.completed_leads_count,
      c.pending_leads_count,
      c.retry_leads_count,
      c.assigned_to_all ? "All" : c.assigned_agents_count,
      c.start_date || "",
      c.end_date || "",
      `"${c.calling_hours_start || ""}-${c.calling_hours_end || ""}"`,
      c.call_gap_seconds ?? "",
      `"${c.creator_name || ""}"`,
      `"${c.created_at || ""}"`,
      `"${c.deleted_at || ""}"`,
      `"${(c.deletion_reason || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `campaigns_${activeTab}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (addToast) addToast(`Exported ${campaigns.length} campaigns to CSV.`, "success");
  };

  // Open Update Modal
  const handleOpenUpdateModal = async (campaign: SuperAdminCampaignItem) => {
    setEditingCampaign(campaign);
    setUpdateName(campaign.name || "");
    setUpdateDescription(campaign.description || "");
    setUpdateStartDate(campaign.start_date || "2026-10-18");
    setUpdateEndDate(campaign.end_date || "2026-11-15");
    setUpdateCallingHoursStart(campaign.calling_hours_start || "09:30");
    setUpdateCallingHoursEnd(campaign.calling_hours_end || "19:00");
    setUpdateCallGapSeconds(campaign.call_gap_seconds ?? 25);
    setUpdateAssignmentMode(campaign.assigned_to_all === false ? "specific" : "all");
    setUpdateSelectedAgentIds(campaign.assigned_user_ids || []);
    setUpdateCustomFields([]);
    setUpdateError(null);
    setActiveActionMenuId(null);
    setMenuPosition(null);
    setIsUpdateModalOpen(true);

    // Fetch existing custom columns for this campaign
    setIsLoadingFields(true);
    try {
      const existingFields = await getCampaignFields(campaign.id);
      if (Array.isArray(existingFields)) {
        setUpdateCustomFields(existingFields);
      }
    } catch (fErr) {
      console.warn("Could not load existing campaign fields:", fErr);
    } finally {
      setIsLoadingFields(false);
    }
  };

  // Submit PUT /api/v1/admin/campaigns/{id}
  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCampaign) return;

    if (!updateName.trim() || updateName.trim().length < 2) {
      setUpdateError("Campaign name must be at least 2 characters long.");
      return;
    }

    if (updateStartDate && updateEndDate && updateStartDate > updateEndDate) {
      setUpdateError("End date must be greater than or equal to start date.");
      return;
    }

    // Validate custom fields
    const invalidField = updateCustomFields.find((f) => !f.label.trim());
    if (invalidField) {
      setUpdateError("Please enter a label for all custom columns or delete empty ones.");
      return;
    }

    setIsUpdating(true);
    setUpdateError(null);

    const payload: CampaignUpdateRequest = {
      name: updateName.trim(),
      description: updateDescription.trim() || null,
      start_date: updateStartDate,
      end_date: updateEndDate,
      calling_hours_start: updateCallingHoursStart || null,
      calling_hours_end: updateCallingHoursEnd || null,
      call_gap_seconds: Number(updateCallGapSeconds) || 0,
      assigned_user_ids: updateAssignmentMode === "all" ? [] : updateSelectedAgentIds,
    };

    try {
      const response = await updateCampaign(editingCampaign.id, payload);

      // Persist custom fields
      try {
        await updateCampaignFields(editingCampaign.id, updateCustomFields);
      } catch (fErr: any) {
        console.warn("Could not update campaign fields:", fErr);
      }

      setIsUpdateModalOpen(false);
      setEditingCampaign(null);
      if (addToast) {
        addToast(`Campaign "${response.name}" updated successfully!`, "success");
      }
      // Re-fetch centralized campaigns list to sync all metrics
      fetchCampaigns(false);
    } catch (err: any) {
      const msg = err?.data?.detail || err?.message || "Failed to update campaign.";
      setUpdateError(typeof msg === "string" ? msg : JSON.stringify(msg));
      if (addToast) {
        addToast(typeof msg === "string" ? msg : "Failed to update campaign", "error");
      }
    } finally {
      setIsUpdating(false);
    }
  };

  // Open Safe Soft-Delete Modal
  const handleOpenDeleteModal = (campaign: SuperAdminCampaignItem) => {
    setCampaignToDelete(campaign);
    setDeleteReason("Campaign targets achieved ahead of schedule.");
    setDeleteNotifyAgents(true);
    setDeleteError(null);
    setActiveActionMenuId(null);
    setMenuPosition(null);
    setIsDeleteModalOpen(true);
  };

  // Submit DELETE /api/v1/admin/campaigns/{id}
  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignToDelete) return;

    if (!deleteReason.trim() || deleteReason.trim().length < 3) {
      setDeleteError("Audit reason is required (minimum 3 characters).");
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    const payload: CampaignDeleteRequest = {
      reason: deleteReason.trim(),
      notify_agents: deleteNotifyAgents,
    };

    try {
      const res = await deleteCampaign(campaignToDelete.id, payload);
      setIsDeleteModalOpen(false);
      const stoppedSessions = res.impact_summary?.sessions_force_stopped ?? 0;
      const agentsNotified = res.impact_summary?.agents_notified ?? 0;
      if (addToast) {
        addToast(
          `Campaign "${res.campaign_name || campaignToDelete.name}" soft-deleted successfully. (${stoppedSessions} sessions stopped, ${agentsNotified} agents notified)`,
          "info"
        );
      }
      setCampaignToDelete(null);
      // Re-fetch campaigns to reflect updated badge counts and moved status
      fetchCampaigns(false);
    } catch (err: any) {
      const msg =
        err?.data?.detail ||
        err?.message ||
        "Failed to delete campaign. Only Super Administrators can perform this action.";
      setDeleteError(typeof msg === "string" ? msg : JSON.stringify(msg));
      if (addToast) {
        addToast(typeof msg === "string" ? msg : "Delete campaign failed", "error");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const breadcrumbNode = (
    <div className="flex items-center text-xs sm:text-sm font-medium font-['Plus_Jakarta_Sans']">
      <span className="text-white">Campaign Management</span>
    </div>
  );

  return (
    <AppShell breadcrumbs={breadcrumbNode} hideFooter={true} fullHeight={true}>
      <div className="flex-1 flex flex-col justify-between overflow-hidden font-['Plus_Jakarta_Sans']">
        {/* Top Control Bar: Status Tabs Pills with Live Badge Counts + Create Campaign Button */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 pb-3">
          {/* Live Tab Badge Counts ([ All (12) ]  [ Ongoing (5) ]  [ Upcoming (3) ]  [ Completed (2) ]  [ Deleted (2) ]) */}
          <div className="bg-[#0B1324] p-1 rounded-xl border border-slate-800/90 flex items-center space-x-1 overflow-x-auto shadow-md max-w-full">
            {STATUS_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const count = statusCounts[tab.countKey] ?? 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key);
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${
                    isActive
                      ? "bg-[#1D68FE] text-white shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  {tab.key === "ongoing" && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isActive ? "bg-white" : "bg-emerald-400"
                      } animate-pulse`}
                    />
                  )}
                  {tab.key === "deleted" && (
                    <Trash2 className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-red-400"}`} />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-800/90 text-slate-400 group-hover:text-slate-300"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Action Tools: Refresh & Create Campaign */}
          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                fetchCampaigns(false);
              }}
              title="Refresh Campaigns"
              disabled={isRefreshing}
              className="p-2 rounded-xl bg-[#0B1324] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer shadow-sm disabled:opacity-50"
            >
              <RotateCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-blue-400" : ""}`} />
            </button>

            <Link
              href="/auto-dialer/campaigns/create"
              className="bg-[#1D68FE] hover:bg-[#1657D9] text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-xl flex items-center justify-center space-x-2 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/35 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Create Campaign</span>
            </Link>
          </div>
        </div>

        {/* Centralized Campaigns Table Container */}
        <div className="flex-1 flex flex-col justify-between min-h-0 overflow-hidden">
          <div className="space-y-3 flex-1 flex flex-col min-h-0">
            {/* Filter / Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              {/* 1. Themed Date Filter */}
              <ThemedDateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => {
                  setStartDate(start);
                  setEndDate(end);
                  setCurrentPage(1);
                }}
                placeholder="Filter campaigns by date..."
                align="left"
              />

              {/* 2. Search Bar (Debounced to name or description) */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search campaign name or description..."
                  className="w-full bg-[#0B1324] border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors shadow-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* 3. Export Button */}
              <button
                type="button"
                onClick={handleExport}
                className="bg-[#0B1324] hover:bg-[#0E182E] border border-slate-800 rounded-xl px-4 py-2 text-xs text-slate-300 hover:text-white flex items-center justify-center space-x-2 transition-colors cursor-pointer shrink-0 shadow-sm"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>Export ({campaigns.length})</span>
              </button>
            </div>

            {/* Campaign Table Container */}
            <div className="bg-[#081023] border border-slate-800/90 rounded-2xl overflow-hidden shadow-xl flex-1 flex flex-col min-h-0">
              <div className="w-full overflow-x-auto min-h-0 flex-1">
                <table className="w-full text-left border-collapse min-w-[850px]">
                  <thead>
                    <tr className="border-b border-slate-800/90 bg-[#060B18]/70 text-[11px] font-bold text-slate-400 uppercase tracking-wider sticky top-0 z-10 backdrop-blur-md">
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">CAMPAIGN</th>
                      <th className="py-3 px-4">STATUS</th>
                      <th className="py-3 px-4">LEAD PROGRESS & BREAKDOWN</th>
                      <th className="py-3 px-4">ASSIGNED AGENTS</th>
                      <th className="py-3 px-4">CALLING WINDOW & GAP</th>
                      {activeTab === "deleted" ? (
                        <th className="py-3 px-4">DELETION AUDIT TRAIL</th>
                      ) : (
                        <th className="py-3 px-4">TIMEFRAME & CREATOR</th>
                      )}
                      <th className="py-3 px-4 w-16 text-center">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-['Plus_Jakarta_Sans']">
                    {/* Loading State */}
                    {isLoading ? (
                      <tr>
                        <td colSpan={activeTab === "deleted" ? 8 : 8} className="py-16 text-center">
                          <div className="flex flex-col items-center justify-center space-y-3">
                            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                            <p className="text-xs text-slate-400 font-medium">
                              Loading centralized autodialer campaigns...
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : campaigns.length === 0 ? (
                      /* Zero State */
                      <tr>
                        <td colSpan={activeTab === "deleted" ? 8 : 8} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center max-w-md mx-auto space-y-3">
                            <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shadow-lg shadow-blue-500/10">
                              <Layers className="w-7 h-7 text-blue-400" />
                            </div>
                            <div className="space-y-1">
                              <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                                {searchQuery
                                  ? "No Matching Campaigns Found"
                                  : startDate || endDate
                                  ? "No Campaigns in Date Range"
                                  : activeTab === "deleted"
                                  ? "No Soft-Deleted Campaigns"
                                  : activeTab !== "all"
                                  ? `No ${activeTab.toUpperCase()} Campaigns`
                                  : "No Campaigns Found"}
                              </h3>
                              <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                                {searchQuery
                                  ? "No campaigns match your search query. Try clearing the filter."
                                  : startDate || endDate
                                  ? `No campaigns were scheduled or active within the selected date range (${startDate || 'Start'} to ${endDate || 'End'}).`
                                  : activeTab === "deleted"
                                  ? "No soft-deleted campaigns were found in your organization's audit log."
                                  : "Create your first autodialer campaign to distribute leads and begin calling."}
                              </p>
                            </div>

                            <div className="flex items-center space-x-3 pt-1">
                              {searchQuery ? (
                                <button
                                  type="button"
                                  onClick={() => setSearchQuery("")}
                                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer border border-slate-700"
                                >
                                  Reset Search
                                </button>
                              ) : startDate || endDate ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStartDate("");
                                    setEndDate("");
                                    setCurrentPage(1);
                                  }}
                                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer border border-slate-700"
                                >
                                  Clear Date Filter
                                </button>
                              ) : (
                                <Link
                                  href="/auto-dialer/campaigns/create"
                                  className="px-3.5 py-1.5 rounded-xl bg-[#1D68FE] hover:bg-[#1557DB] text-white text-xs font-bold flex items-center space-x-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>Create Campaign</span>
                                </Link>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      /* Campaign Data Rows */
                      campaigns.map((campaign, index) => {
                        const globalIndex = (currentPage - 1) * pageSize + index + 1;
                        const isDeleted = campaign.status === "deleted";
                        const totalLeads = campaign.total_leads_count || 0;
                        const completedLeads = campaign.completed_leads_count || 0;
                        const pendingLeads = campaign.pending_leads_count || 0;
                        const retryLeads = campaign.retry_leads_count || 0;
                        const completionPct =
                          totalLeads > 0 ? Math.round((completedLeads / totalLeads) * 100) : 0;

                        return (
                          <tr
                            key={campaign.id}
                            className={`hover:bg-slate-900/40 transition-colors group ${
                              isDeleted ? "bg-red-950/5" : ""
                            }`}
                          >
                            {/* 1. # Index */}
                            <td className="py-3.5 px-4 text-center text-xs font-mono text-slate-500">
                              {globalIndex}
                            </td>

                            {/* 2. Campaign Name, Type, Description & Org */}
                            <td className="py-3.5 px-4">
                              <div className="space-y-1">
                                <div className="flex items-center space-x-2">
                                  <button
                                    type="button"
                                    onClick={() => setDetailsModalCampaignId(campaign.id)}
                                    className="text-left text-xs sm:text-sm font-semibold text-white hover:text-blue-400 group-hover:text-blue-300 transition-colors cursor-pointer"
                                    title="Click to view full campaign details"
                                  >
                                    {campaign.name}
                                  </button>
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-800 text-slate-400 border border-slate-700/80">
                                    #{campaign.id}
                                  </span>
                                  {campaign.campaign_type && (
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase font-semibold ${
                                      campaign.campaign_type === "general"
                                        ? "bg-purple-500/15 text-purple-300 border border-purple-500/30"
                                        : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                    }`}>
                                      {campaign.campaign_type === "general" ? "General / Manual" : "Auto-Dialer"}
                                    </span>
                                  )}
                                </div>

                                {campaign.description && (
                                  <p className="text-[11px] text-slate-400 line-clamp-1 max-w-xs">
                                    {campaign.description}
                                  </p>
                                )}

                                {campaign.organization && (
                                  <p className="text-[10px] text-slate-500 font-mono">
                                    {campaign.organization.org_name} ({campaign.organization.org_code})
                                  </p>
                                )}
                              </div>
                            </td>

                            {/* 3. Status Badge */}
                            <td className="py-3.5 px-4">
                              {campaign.status === "ongoing" || campaign.status === "active" ? (
                                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm shadow-emerald-500/5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>Ongoing</span>
                                </span>
                              ) : campaign.status === "upcoming" ? (
                                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                  <span>Upcoming</span>
                                </span>
                              ) : campaign.status === "completed" ? (
                                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Completed</span>
                                </span>
                              ) : campaign.status === "deleted" ? (
                                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-500/10 text-red-400 border border-red-500/25">
                                  <Trash2 className="w-3 h-3" />
                                  <span>Deleted</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-800 text-slate-300">
                                  {campaign.status}
                                </span>
                              )}
                            </td>

                            {/* 4. Real-Time Lead Progress Breakdown */}
                            <td className="py-3.5 px-4">
                              <div className="space-y-1.5 min-w-[170px]">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-semibold text-white">
                                    {formatNumber(totalLeads)} leads
                                  </span>
                                  <span className="font-mono text-slate-400">
                                    {completionPct}% done
                                  </span>
                                </div>

                                {/* Progress Bar */}
                                <div className="w-full bg-slate-800/80 rounded-full h-1.5 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${
                                      isDeleted
                                        ? "bg-slate-600"
                                        : "bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400"
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(0, completionPct))}%` }}
                                  />
                                </div>

                                {/* Live Breakdown Counts */}
                                <div className="flex items-center space-x-2 text-[10px] font-mono">
                                  <span className="text-emerald-400" title="Connected / Disposed Leads">
                                    ✓ {formatNumber(completedLeads)}
                                  </span>
                                  <span className="text-slate-500">•</span>
                                  <span className="text-slate-300" title="Pending Fresh Leads">
                                    ⏳ {formatNumber(pendingLeads)}
                                  </span>
                                  {retryLeads > 0 && (
                                    <>
                                      <span className="text-slate-500">•</span>
                                      <span className="text-amber-400" title="Leads in Retry Cooldown">
                                        ↻ {formatNumber(retryLeads)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* 5. Assigned Agents Count */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center space-x-2">
                                <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                                  <Users className="w-3.5 h-3.5" />
                                </div>
                                <div>
                                  <p className="text-xs font-semibold text-slate-200">
                                    {campaign.group_name
                                      ? campaign.group_name
                                      : campaign.assigned_to_all
                                      ? "All Agents"
                                      : `${campaign.assigned_agents_count} Agents`}
                                  </p>
                                  <div className="flex items-center space-x-1.5">
                                    <span className="text-[10px] text-slate-500">
                                      {campaign.group_name
                                        ? `${campaign.assigned_agents_count} callers`
                                        : campaign.assigned_to_all
                                        ? "Org-wide pool"
                                        : "Dedicated team"}
                                    </span>
                                    {!isDeleted && (
                                      <button
                                        type="button"
                                        onClick={() => setAssignGroupModalCampaign(campaign)}
                                        className="text-[10px] font-semibold text-blue-400 hover:text-blue-300 hover:underline cursor-pointer"
                                      >
                                        {campaign.group_name ? "Switch" : "+ Assign Squad"}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* 6. Calling Window & Buffer Gap */}
                            <td className="py-3.5 px-4">
                              <div className="space-y-0.5">
                                <div className="flex items-center space-x-1.5 text-xs font-medium text-slate-200">
                                  <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                  <span>
                                    {campaign.calling_hours_start && campaign.calling_hours_end
                                      ? `${campaign.calling_hours_start} - ${campaign.calling_hours_end}`
                                      : "Default (09:00 - 19:00)"}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {campaign.call_gap_seconds !== null &&
                                  campaign.call_gap_seconds !== undefined &&
                                  campaign.call_gap_seconds > 0
                                    ? `${campaign.call_gap_seconds}s wrap-up gap`
                                    : "No dial gap"}
                                </div>
                              </div>
                            </td>

                            {/* 7. Timeframe & Creator OR Deletion Audit Trail */}
                            {activeTab === "deleted" || isDeleted ? (
                              <td className="py-3.5 px-4">
                                <div className="space-y-1 max-w-xs">
                                  <div className="text-xs text-red-300 font-mono flex items-center space-x-1.5">
                                    <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
                                    <span>
                                      {campaign.deleted_at
                                        ? new Date(campaign.deleted_at).toLocaleString("en-GB", {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                          })
                                        : "Deleted"}
                                    </span>
                                  </div>
                                  {campaign.deletion_reason && (
                                    <p
                                      className="text-[10px] text-red-200/90 italic bg-red-950/50 p-1.5 rounded-lg border border-red-500/20 line-clamp-2"
                                      title={campaign.deletion_reason}
                                    >
                                      &ldquo;{campaign.deletion_reason}&rdquo;
                                    </p>
                                  )}
                                </div>
                              </td>
                            ) : (
                              <td className="py-3.5 px-4">
                                <div className="space-y-0.5">
                                  <div className="text-xs text-slate-200 font-mono">
                                    {campaign.start_date || "-"} to {campaign.end_date || "-"}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    by {campaign.creator_name || "Admin"}
                                  </div>
                                </div>
                              </td>
                            )}

                            {/* 8. Actions Three Dots Menu */}
                            <td className="py-3.5 px-4 text-center">
                              <button
                                type="button"
                                data-action-menu="true"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (activeActionMenuId === campaign.id) {
                                    setActiveActionMenuId(null);
                                    setMenuPosition(null);
                                    return;
                                  }
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const spaceBelow = window.innerHeight - rect.bottom;
                                  const menuHeight = isDeleted ? 60 : 110;
                                  const openUpward = spaceBelow < menuHeight + 20;
                                  setMenuPosition({
                                    top: openUpward
                                      ? Math.max(10, rect.top - menuHeight - 4)
                                      : rect.bottom + 4,
                                    right: window.innerWidth - rect.right,
                                  });
                                  setActiveActionMenuId(campaign.id);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 text-xs text-slate-400 shrink-0">
            <div>
              Showing{" "}
              <span className="font-semibold text-white">
                {totalCount === 0
                  ? "0-0"
                  : `${(currentPage - 1) * pageSize + 1}-${Math.min(
                      currentPage * pageSize,
                      totalCount
                    )}`}
              </span>{" "}
              of <span className="font-semibold text-white">{totalCount}</span> campaigns
            </div>

            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                disabled={currentPage <= 1 || isLoading}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#0B1324] text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {Array.from({ length: Math.min(5, totalPages) }).map((_, idx) => {
                const pageNum = idx + 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    disabled={isLoading}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      currentPage === pageNum
                        ? "bg-[#1D68FE] text-white shadow-sm"
                        : "border border-slate-800 bg-[#0B1324] text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              {totalPages > 5 && (
                <span className="px-1 text-slate-500 font-mono">...</span>
              )}

              <button
                type="button"
                disabled={currentPage >= totalPages || isLoading}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#0B1324] text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Floating Action Menu (Fixed z-50: Never clipped by overflow) */}
        {activeActionMenuId !== null && menuPosition !== null && activeCampaign && (
          <div
            data-action-menu="true"
            className="fixed z-50 w-44 bg-[#0B1324] border border-slate-700/90 rounded-xl shadow-2xl py-1 text-left animate-in fade-in zoom-in-95 duration-100"
            style={{
              top: `${menuPosition.top}px`,
              right: `${menuPosition.right}px`,
            }}
          >
            {activeCampaign.status !== "deleted" ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDetailsModalCampaignId(activeCampaign.id);
                    setActiveActionMenuId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800/80 flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>View Details</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenUpdateModal(activeCampaign)}
                  className="w-full px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800/80 flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Update Campaign</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAssignGroupModalCampaign(activeCampaign);
                    setActiveActionMenuId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800/80 flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>Assign / Switch Squad</span>
                </button>

                <Link
                  href={`/auto-dialer/leads?campaign_id=${activeCampaign.id}`}
                  className="w-full px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800/80 flex items-center space-x-2 transition-colors cursor-pointer"
                  onClick={() => {
                    setActiveActionMenuId(null);
                    setMenuPosition(null);
                  }}
                >
                  <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>View Leads ({activeCampaign.total_leads_count})</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setImportModalCampaign(activeCampaign);
                    setActiveActionMenuId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800/80 flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Import Leads (.xlsx)</span>
                </button>

                <div className="border-t border-slate-800/80 my-0.5" />

                <button
                  type="button"
                  onClick={() => handleOpenDeleteModal(activeCampaign)}
                  className="w-full px-3 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Soft-Delete</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDetailsModalCampaignId(activeCampaign.id);
                    setActiveActionMenuId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800/80 flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>View Details</span>
                </button>

                <Link
                  href={`/auto-dialer/leads?campaign_id=${activeCampaign.id}`}
                  className="w-full px-3 py-2 text-xs text-slate-200 hover:text-white hover:bg-slate-800/80 flex items-center space-x-2 transition-colors cursor-pointer"
                  onClick={() => {
                    setActiveActionMenuId(null);
                    setMenuPosition(null);
                  }}
                >
                  <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>View Leads ({activeCampaign.total_leads_count})</span>
                </Link>
                <div className="px-3 py-1.5 text-[10px] text-red-400/90 italic">
                  Campaign is archived
                </div>
              </>
            )}
          </div>
        )}

        {/* Modal: Update Campaign (PUT /api/v1/admin/campaigns/{id}) */}
        {isUpdateModalOpen && editingCampaign && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="fixed inset-0"
              onClick={() => !isUpdating && setIsUpdateModalOpen(false)}
            />
            <div className="relative w-full max-w-4xl bg-[#0A1326] border border-slate-700/80 rounded-3xl shadow-2xl p-6 sm:p-7 z-10 flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150 font-['Plus_Jakarta_Sans']">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shadow-md">
                    <Edit2 className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-lg font-bold text-white tracking-tight">
                        Update Campaign
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[10px] font-mono font-semibold">
                        ID #{editingCampaign.id}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Modify parameters, calling timeframe, dialing buffer, or agent assignments.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => setIsUpdateModalOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form Body - Scrollable */}
              <form onSubmit={handleSaveUpdate} className="flex-1 overflow-y-auto space-y-4 py-4 pr-1 min-h-0">
                {/* Error Banner */}
                {updateError && (
                  <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-red-300 text-xs flex items-start space-x-2.5">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="flex-1">{updateError}</div>
                  </div>
                )}

                {/* 1. Name & Description */}
                <div className="space-y-3 bg-[#060D1E] p-4 rounded-2xl border border-slate-800/80">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 block">
                      Campaign Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={updateName}
                      onChange={(e) => setUpdateName(e.target.value)}
                      placeholder="e.g. Q4 High-Value Inbound Followups"
                      className="w-full bg-[#0A1326] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 block">
                      Description / Target Calling Segment
                    </label>
                    <textarea
                      rows={2}
                      value={updateDescription}
                      onChange={(e) => setUpdateDescription(e.target.value)}
                      placeholder="Outbound sprint notes or audience criteria..."
                      className="w-full bg-[#0A1326] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>
                </div>

                {/* 2. Campaign Timeframe (Start & End Date) */}
                <div className="bg-[#060D1E] p-4 rounded-2xl border border-slate-800/80 space-y-3">
                  <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                    <Calendar className="w-3.5 h-3.5 text-blue-400" />
                    <span>Campaign Timeframe Window</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-slate-400 block">
                        Start Date (YYYY-MM-DD)
                      </label>
                      <ThemedDatePicker
                        value={updateStartDate}
                        onChange={(val) => setUpdateStartDate(val)}
                        placeholder="Start date..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-slate-400 block">
                        End Date (YYYY-MM-DD)
                      </label>
                      <ThemedDatePicker
                        value={updateEndDate}
                        minDate={updateStartDate || undefined}
                        onChange={(val) => setUpdateEndDate(val)}
                        placeholder="End date..."
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Daily Calling Hours & Buffer Times */}
                <div className="bg-[#060D1E] p-4 rounded-2xl border border-slate-800/80 space-y-3">
                  <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Daily Calling Hours & Wrap-Up Buffer</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-slate-400 block">
                        Calling Start (HH:MM)
                      </label>
                      <input
                        type="time"
                        value={updateCallingHoursStart}
                        onChange={(e) => setUpdateCallingHoursStart(e.target.value)}
                        className="w-full bg-[#0A1326] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors font-mono cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-slate-400 block">
                        Calling End (HH:MM)
                      </label>
                      <input
                        type="time"
                        value={updateCallingHoursEnd}
                        onChange={(e) => setUpdateCallingHoursEnd(e.target.value)}
                        className="w-full bg-[#0A1326] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors font-mono cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-medium text-slate-400 block">
                        Call Gap Buffer (Seconds)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={3600}
                        value={updateCallGapSeconds}
                        onChange={(e) => setUpdateCallGapSeconds(Number(e.target.value))}
                        className="w-full bg-[#0A1326] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Agent Assignment Logic */}
                <div className="bg-[#060D1E] p-4 rounded-2xl border border-slate-800/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Agent Reassignment</span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {updateAssignmentMode === "all"
                        ? "All Agents Permitted"
                        : `${updateSelectedAgentIds.length} Agents Selected`}
                    </span>
                  </div>

                  {/* Toggle Mode */}
                  <div className="grid grid-cols-2 gap-2 bg-[#0A1326] p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setUpdateAssignmentMode("all")}
                      className={`py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        updateAssignmentMode === "all"
                          ? "bg-blue-600 text-white shadow-sm font-semibold"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      All Calling Agents
                    </button>
                    <button
                      type="button"
                      onClick={() => setUpdateAssignmentMode("specific")}
                      className={`py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        updateAssignmentMode === "specific"
                          ? "bg-blue-600 text-white shadow-sm font-semibold"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Specific Agents
                    </button>
                  </div>

                  {/* Agent Selector List */}
                  {updateAssignmentMode === "specific" && (
                    <div className="space-y-2.5 pt-1 animate-in fade-in duration-150">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={agentSearch}
                          onChange={(e) => setAgentSearch(e.target.value)}
                          placeholder="Search agent by name or email..."
                          className="w-full bg-[#0A1326] border border-slate-700/80 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                        />
                      </div>

                      <div className="max-h-40 overflow-y-auto space-y-1.5 border border-slate-800/80 rounded-xl p-2 bg-[#0A1326]/60">
                        {agents
                          .filter(
                            (a) =>
                              !agentSearch ||
                              a.full_name.toLowerCase().includes(agentSearch.toLowerCase()) ||
                              a.email.toLowerCase().includes(agentSearch.toLowerCase())
                          )
                          .map((agent) => {
                            const isSelected = updateSelectedAgentIds.includes(agent.id);
                            return (
                              <div
                                key={agent.id}
                                onClick={() => {
                                  setUpdateSelectedAgentIds((prev) =>
                                    isSelected
                                      ? prev.filter((id) => id !== agent.id)
                                      : [...prev, agent.id]
                                  );
                                }}
                                className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all border ${
                                  isSelected
                                    ? "bg-blue-600/15 border-blue-500/40 text-white"
                                    : "bg-slate-900/40 border-transparent hover:bg-slate-800/50 text-slate-300"
                                }`}
                              >
                                <div className="flex items-center space-x-2.5">
                                  <div
                                    className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                                      isSelected
                                        ? "bg-blue-600 border-blue-500 text-white"
                                        : "border-slate-600 bg-slate-800"
                                    }`}
                                  >
                                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold">{agent.full_name}</p>
                                    <p className="text-[10px] text-slate-400">{agent.email}</p>
                                  </div>
                                </div>
                                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                                  {agent.designation}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Lead Schema & Dynamic Columns */}
                {isLoadingFields ? (
                  <div className="p-8 rounded-2xl bg-[#060D1E] border border-slate-800 text-center flex flex-col items-center justify-center space-y-2">
                    <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                    <p className="text-xs text-slate-400">Loading custom schema columns…</p>
                  </div>
                ) : (
                  <DynamicColumnBuilder
                    campaignId={editingCampaign.id}
                    fields={updateCustomFields}
                    onChange={setUpdateCustomFields}
                    titlePrefix="5"
                  />
                )}

                {/* Modal Actions */}
                <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800 shrink-0">
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => setIsUpdateModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer border border-slate-800 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="px-5 py-2.5 rounded-xl bg-[#1D68FE] hover:bg-[#1657D9] text-white text-xs font-bold transition-all shadow-md shadow-blue-500/25 cursor-pointer disabled:opacity-50 flex items-center space-x-2"
                  >
                    {isUpdating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Update Campaign</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Safe Soft-Delete Campaign (DELETE /api/v1/admin/campaigns/{id}) */}
        {isDeleteModalOpen && campaignToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="fixed inset-0"
              onClick={() => !isDeleting && setIsDeleteModalOpen(false)}
            />
            <div className="relative w-full max-w-lg bg-[#0A1326] border border-red-500/30 rounded-3xl shadow-2xl p-6 sm:p-7 z-10 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 font-['Plus_Jakarta_Sans']">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
                <div className="flex items-center space-x-3">
                  <div className="w-11 h-11 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-400 flex items-center justify-center shadow-lg shadow-red-500/10">
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-lg font-bold text-white tracking-tight">
                        Delete Campaign
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-red-500/10 border border-red-500/30 text-red-400 text-[10px] font-mono font-semibold">
                        ID #{campaignToDelete.id}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Safe soft-delete with session force-stop and audit logging.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleConfirmDelete} className="space-y-4 pt-4">
                {/* Target Campaign Summary Card */}
                <div className="p-3.5 rounded-2xl bg-[#060D1E] border border-slate-800/80 space-y-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 font-bold">
                    Target Campaign
                  </div>
                  <div className="text-sm font-bold text-white">
                    {campaignToDelete.name}
                  </div>
                  <div className="flex items-center space-x-3 text-xs text-slate-400 pt-0.5">
                    <span>Leads: {formatNumber(campaignToDelete.total_leads_count)}</span>
                    <span>&bull;</span>
                    <span>Status: {campaignToDelete.status}</span>
                  </div>
                </div>

                {/* Error Banner */}
                {deleteError && (
                  <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-red-300 text-xs flex items-start space-x-2.5">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="flex-1">{deleteError}</div>
                  </div>
                )}

                {/* Mandatory Audit Reason */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-200">
                      Audit Deletion Reason <span className="text-red-400">*</span>
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Min 3 chars ({deleteReason.trim().length}/3)
                    </span>
                  </div>
                  <textarea
                    required
                    rows={3}
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    placeholder="e.g. Campaign targets achieved ahead of schedule or lead pool exhausted..."
                    className="w-full bg-[#060D1E] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition-colors"
                  />
                  <p className="text-[11px] text-slate-400">
                    Mandatory audit explanation saved permanently with deletion log.
                  </p>
                </div>

                {/* Notify Assigned Agents Checkbox */}
                <div
                  onClick={() => setDeleteNotifyAgents(!deleteNotifyAgents)}
                  className="p-3.5 rounded-2xl bg-[#060D1E] border border-slate-800/80 hover:border-slate-700 flex items-start space-x-3 cursor-pointer transition-colors"
                >
                  <div
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      deleteNotifyAgents
                        ? "bg-blue-600 border-blue-500 text-white"
                        : "border-slate-600 bg-slate-800"
                    }`}
                  >
                    {deleteNotifyAgents && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <div className="space-y-0.5">
                    <label className="text-xs font-semibold text-white block cursor-pointer">
                      Notify assigned agents via email
                    </label>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Sends an automated cancellation email to all assigned agents detailing who deleted the campaign and why.
                    </p>
                  </div>
                </div>

                {/* Safety Guarantee Info */}
                <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-500/20 text-blue-300 text-[11px] leading-relaxed space-y-1">
                  <div className="font-semibold text-blue-200">
                    🛡️ Soft-Delete & Data Preservation Guarantee:
                  </div>
                  <div>
                    Ongoing dialing sessions are stopped immediately. All lead contact details, call recordings, and historical outcomes remain fully preserved for compliance and analytics.
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800 shrink-0">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setIsDeleteModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer border border-slate-800 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isDeleting || deleteReason.trim().length < 3}
                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all shadow-lg shadow-red-600/25 cursor-pointer disabled:opacity-50 flex items-center space-x-2"
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Deleting...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Campaign</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Frappe-Style Excel Lead Import */}
        {importModalCampaign && (
          <FrappeLeadImportModal
            isOpen={true}
            onClose={() => setImportModalCampaign(null)}
            campaignId={importModalCampaign.id}
            campaignName={importModalCampaign.name}
            onImportSuccess={() => fetchCampaigns(false)}
          />
        )}

        {/* Modal: Assign / Switch Agent Squad (POST /api/v1/admin/campaigns/{id}/assign-group) */}
        <AssignCampaignGroupModal
          campaign={assignGroupModalCampaign}
          isOpen={Boolean(assignGroupModalCampaign)}
          onClose={() => setAssignGroupModalCampaign(null)}
          onSuccess={(res) => {
            if (addToast) {
              addToast(
                `Squad "${res.group_name}" assigned! ${res.leads_reassigned_count} leads redistributed across ${res.assigned_agents_count} agents.`,
                "success"
              );
            }
            fetchCampaigns(false);
          }}
        />

        {/* Modal: View Single Campaign Details (GET /api/v1/admin/campaigns/{id}) */}
        <CampaignDetailsModal
          campaignId={detailsModalCampaignId}
          isOpen={detailsModalCampaignId !== null}
          onClose={() => setDetailsModalCampaignId(null)}
          onEdit={(detail) => {
            const mapped = campaigns.find((c) => c.id === detail.id);
            if (mapped) handleOpenUpdateModal(mapped);
          }}
          onAssignSquad={(detail) => {
            const mapped = campaigns.find((c) => c.id === detail.id);
            if (mapped) setAssignGroupModalCampaign(mapped);
          }}
        />
      </div>
    </AppShell>
  );
}
