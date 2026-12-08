"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Layers,
  Search,
  Plus,
  Clock,
  Trash2,
  CheckCircle2,
  Edit2,
  Loader2,
  Users,
  AlertCircle,
  RefreshCw,
  TrendingUp,
  Eye,
  Sliders,
  Calendar,
  PhoneCall,
  PlayCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";
import { useSession } from "@/lib/session";
import {
  getAdminCampaigns,
  updateCampaign,
  deleteCampaign,
  getCampaignFields,
  updateCampaignFields,
} from "@/lib/api";
import {
  SuperAdminCampaignItem,
  SuperAdminStatusCounts,
  CampaignStatusFilter,
  CampaignFieldCreate,
} from "@/types/api";
import { DynamicColumnBuilder } from "@/components/Campaigns/DynamicColumnBuilder";
import { CampaignDetailsModal } from "@/components/Campaigns/CampaignDetailsModal";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";

interface CampaignManagementViewProps {
  onNavigateToLeads?: (campaignId?: number) => void;
}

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

export function CampaignManagementView({ onNavigateToLeads }: CampaignManagementViewProps) {
  const { addToast } = useSession();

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

  // Search & Pagination
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize] = useState<number>(10);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Modals
  const [detailsCampaignId, setDetailsCampaignId] = useState<number | null>(null);

  // Dynamic Column Builder Modal
  const [columnBuilderCampaign, setColumnBuilderCampaign] = useState<SuperAdminCampaignItem | null>(null);
  const [campaignFields, setCampaignFields] = useState<CampaignFieldCreate[]>([]);
  const [isSavingFields, setIsSavingFields] = useState<boolean>(false);

  // Edit Campaign Modal
  const [editingCampaign, setEditingCampaign] = useState<SuperAdminCampaignItem | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editDescription, setEditDescription] = useState<string>("");
  const [editHoursStart, setEditHoursStart] = useState<string>("09:30");
  const [editHoursEnd, setEditHoursEnd] = useState<string>("19:00");
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  // Delete Campaign Modal
  const [deletingCampaign, setDeletingCampaign] = useState<SuperAdminCampaignItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Debounce search query input (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Fetch campaigns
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

  useEffect(() => {
    fetchCampaigns(true);
  }, [fetchCampaigns]);

  // Open Column Builder
  const handleOpenColumnBuilder = async (campaign: SuperAdminCampaignItem) => {
    setColumnBuilderCampaign(campaign);
    try {
      const res = await getCampaignFields(campaign.id);
      if (Array.isArray(res)) {
        setCampaignFields(res);
      } else {
        setCampaignFields([]);
      }
    } catch {
      setCampaignFields([]);
    }
  };

  const handleSaveFields = async () => {
    if (!columnBuilderCampaign) return;
    setIsSavingFields(true);
    try {
      await updateCampaignFields(columnBuilderCampaign.id, campaignFields);
      if (addToast) addToast("Dynamic columns updated successfully", "success");
      setColumnBuilderCampaign(null);
    } catch (err: any) {
      if (addToast) addToast(err?.message || "Failed to save dynamic columns", "error");
    } finally {
      setIsSavingFields(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (campaign: SuperAdminCampaignItem) => {
    setEditingCampaign(campaign);
    setEditName(campaign.name || "");
    setEditDescription(campaign.description || "");
    setEditHoursStart(campaign.calling_hours_start || "09:30");
    setEditHoursEnd(campaign.calling_hours_end || "19:00");
  };

  const handleSaveEdit = async () => {
    if (!editingCampaign) return;
    setIsUpdating(true);
    try {
      await updateCampaign(editingCampaign.id, {
        name: editName,
        description: editDescription,
        calling_hours_start: editHoursStart,
        calling_hours_end: editHoursEnd,
      });
      if (addToast) addToast("Campaign updated successfully", "success");
      setEditingCampaign(null);
      fetchCampaigns(false);
    } catch (err: any) {
      if (addToast) addToast(err?.message || "Failed to update campaign", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle Delete
  const handleDeleteConfirm = async () => {
    if (!deletingCampaign) return;
    setIsDeleting(true);
    try {
      await deleteCampaign(deletingCampaign.id, {
        reason: "Deleted from Campaign Management",
        notify_agents: true,
      });
      if (addToast) addToast("Campaign deleted successfully", "success");
      setDeletingCampaign(null);
      fetchCampaigns(false);
    } catch (err: any) {
      if (addToast) addToast(err?.message || "Failed to delete campaign", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Campaigns */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-400">Total Campaigns</div>
            <div className="text-2xl font-extrabold text-slate-100 mt-1">
              {formatNumber(statusCounts.all)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Across all lifecycle states</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* Ongoing */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-400">Ongoing Campaigns</div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1">
              {formatNumber(statusCounts.ongoing)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Actively dialling leads</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <PlayCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Upcoming */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-400">Upcoming Campaigns</div>
            <div className="text-2xl font-extrabold text-amber-400 mt-1">
              {formatNumber(statusCounts.upcoming)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Scheduled to start</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Completed */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-400">Completed Campaigns</div>
            <div className="text-2xl font-extrabold text-indigo-400 mt-1">
              {formatNumber(statusCounts.completed)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Finished outreach</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Control Bar: Status Tabs + Search + Create Button */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg space-y-3">
        {/* Top Row: Status Tabs + Create Campaign */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="bg-[#0B1324] p-1 rounded-xl border border-slate-800/80 inline-flex flex-wrap items-center gap-1 shadow-inner">
            {STATUS_TABS.map((tab) => {
              const count = statusCounts[tab.countKey] || 0;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key);
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                      : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold leading-none ${
                      isActive ? "bg-white/20 text-white" : "bg-slate-700/80 text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Create Campaign Button */}
          <Link
            href="/auto-dialer/campaigns/create"
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/30 transition-all cursor-pointer shrink-0 w-full sm:w-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Campaign</span>
          </Link>
        </div>

        {/* Bottom Row: Search + Date Filter + Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          {/* Search Box */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search campaigns…"
              className="w-full bg-[#0B1324] border border-slate-700/60 focus:border-blue-500 text-slate-200 placeholder-slate-500 text-xs rounded-xl pl-8 pr-3 py-2 focus:outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Date Filter */}
            <div className="flex-1 sm:flex-none">
              <ThemedDateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => {
                  setStartDate(start);
                  setEndDate(end);
                  setCurrentPage(1);
                }}
                placeholder="Filter by date..."
                align="right"
              />
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                fetchCampaigns(false);
              }}
              disabled={isRefreshing}
              className="p-2 rounded-xl border border-slate-700/60 bg-[#0B1324] hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer shrink-0"
              title="Refresh Campaigns"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-blue-400" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Campaigns Table / Cards Container */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-lg overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
            <div className="text-xs font-semibold text-slate-400">Loading campaigns…</div>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Layers className="w-10 h-10 text-slate-600 mx-auto" />
            <h4 className="text-sm font-bold text-slate-300">No campaigns found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery
                ? `No results matching "${searchQuery}". Try a different keyword.`
                : "No campaigns found in this status category. Click 'Create Campaign' to launch a new campaign."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1324]/50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Progress / Leads</th>
                  <th className="py-3 px-4">Calling Hours</th>
                  <th className="py-3 px-4">Squad / Agents</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {campaigns.map((camp) => {
                  const status = (camp.status || "upcoming").toLowerCase();
                  const totalLeads = camp.total_leads_count || 0;
                  const completedLeads = camp.completed_leads_count || 0;
                  const progressPct =
                    totalLeads > 0 ? Math.min(100, Math.round((completedLeads / totalLeads) * 100)) : 0;

                  let statusBadge = (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5" />
                      Upcoming
                    </span>
                  );
                  if (status === "ongoing") {
                    statusBadge = (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 animate-pulse" />
                        Ongoing
                      </span>
                    );
                  } else if (status === "completed") {
                    statusBadge = (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mr-1.5" />
                        Completed
                      </span>
                    );
                  } else if (status === "deleted") {
                    statusBadge = (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mr-1.5" />
                        Deleted
                      </span>
                    );
                  }

                  return (
                    <tr key={camp.id} className="hover:bg-slate-800/30 transition-colors">
                      {/* Name & Dates */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-100 hover:text-blue-400 transition cursor-pointer" onClick={() => setDetailsCampaignId(camp.id)}>
                          {camp.name}
                        </div>
                        {camp.description && (
                          <div className="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">
                            {camp.description}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-500 mt-1 flex items-center space-x-2">
                          <Calendar className="w-3 h-3 text-slate-500 inline mr-1" />
                          <span>{camp.start_date || "N/A"} to {camp.end_date || "N/A"}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">{statusBadge}</td>

                      {/* Leads Progress */}
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-slate-200">
                            {formatNumber(completedLeads)} / {formatNumber(totalLeads)}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400">{progressPct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </td>

                      {/* Calling Hours */}
                      <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                        <div className="flex items-center space-x-1.5 text-xs font-mono">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{camp.calling_hours_start || "09:30"} - {camp.calling_hours_end || "19:00"}</span>
                        </div>
                      </td>

                      {/* Squad / Agents */}
                      <td className="py-3.5 px-4 text-slate-300">
                        {camp.group_name ? (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300 text-[11px] font-medium">
                            <Users className="w-3 h-3" />
                            <span>{camp.group_name}</span>
                          </span>
                        ) : (
                          <span className="text-slate-500 text-xs">
                            {camp.assigned_agents_count ? `${camp.assigned_agents_count} Callers` : "No Squad"}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1.5">
                          {/* View Leads */}
                          <button
                            type="button"
                            onClick={() => {
                              if (onNavigateToLeads) {
                                onNavigateToLeads(camp.id);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-400 hover:text-emerald-300 transition cursor-pointer"
                            title="View Leads for this campaign"
                          >
                            <Users className="w-3.5 h-3.5" />
                          </button>

                          {/* Details */}
                          <button
                            type="button"
                            onClick={() => setDetailsCampaignId(camp.id)}
                            className="p-1.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-400 hover:text-blue-300 transition cursor-pointer"
                            title="View Campaign Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Dynamic Columns */}
                          <button
                            type="button"
                            onClick={() => handleOpenColumnBuilder(camp)}
                            className="p-1.5 rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
                            title="Configure Dynamic Columns"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(camp)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
                            title="Edit Campaign Settings"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => setDeletingCampaign(camp)}
                            className="p-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-rose-400 hover:text-rose-300 transition cursor-pointer"
                            title="Delete Campaign"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div>
              Showing page <strong className="text-slate-200">{currentPage}</strong> of{" "}
              <strong className="text-slate-200">{totalPages}</strong> ({totalCount} campaigns)
            </div>
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="p-1.5 rounded-lg bg-[#0B1324] border border-slate-700/60 hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg bg-[#0B1324] border border-slate-700/60 hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {detailsCampaignId && (
        <CampaignDetailsModal
          campaignId={detailsCampaignId}
          isOpen={true}
          onClose={() => setDetailsCampaignId(null)}
        />
      )}

      {/* Dynamic Columns Modal */}
      {columnBuilderCampaign && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  Custom Columns — {columnBuilderCampaign.name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure extra custom data attributes for leads in this campaign
                </p>
              </div>
              <button
                onClick={() => setColumnBuilderCampaign(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                ✕
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <DynamicColumnBuilder
                campaignId={columnBuilderCampaign.id}
                fields={campaignFields}
                onChange={setCampaignFields}
              />
            </div>
            <div className="p-4 border-t border-slate-800 flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setColumnBuilderCampaign(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveFields}
                disabled={isSavingFields}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition flex items-center space-x-1.5"
              >
                {isSavingFields && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Columns</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingCampaign && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl w-full max-w-lg p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100">Edit Campaign</h3>
              <button onClick={() => setEditingCampaign(null)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Campaign Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-[#060B16] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Description</label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={2}
                  className="w-full bg-[#060B16] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">Calling Start</label>
                  <input
                    type="time"
                    value={editHoursStart}
                    onChange={(e) => setEditHoursStart(e.target.value)}
                    className="w-full bg-[#060B16] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">Calling End</label>
                  <input
                    type="time"
                    value={editHoursEnd}
                    onChange={(e) => setEditHoursEnd(e.target.value)}
                    className="w-full bg-[#060B16] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditingCampaign(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={isUpdating || !editName.trim()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition flex items-center space-x-1.5 disabled:opacity-50"
              >
                {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCampaign && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0B1324] border border-rose-500/30 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
            <div className="flex items-center space-x-3 text-rose-400">
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-100">Delete Campaign</h3>
            </div>
            <p className="text-xs text-slate-400">
              Are you sure you want to delete <strong className="text-slate-200">"{deletingCampaign.name}"</strong>?
              This will stop calling for all uncalled leads under this campaign.
            </p>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingCampaign(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition flex items-center space-x-1.5 disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
