"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Users,
  Search,
  Upload,
  RefreshCw,
  Phone,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Tag as TagIcon,
  Loader2,
  PhoneCall,
  UserCheck,
  PhoneOff,
  Filter,
  ChevronDown,
  Check,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";
import { useSession } from "@/lib/session";
import {
  getAdminCampaigns,
  getAdminCampaignLeads,
  getLeadStages,
  getLeadTags,
} from "@/lib/api";
import {
  AdminCampaignLeadItem,
  AdminCampaignLeadsSummary,
  LeadStageItem,
  LeadTagItem,
} from "@/types/api";
import { FrappeLeadImportModal } from "@/components/Campaigns/FrappeLeadImportModal";
import { LeadDetailDrawer } from "@/components/Campaigns/LeadDetailDrawer";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";

interface LeadManagementViewProps {
  initialCampaignId?: number | null;
}

export function LeadManagementView({ initialCampaignId = null }: LeadManagementViewProps) {
  const { addToast } = useSession();

  // Campaign selection
  const [campaigns, setCampaigns] = useState<{ id: number; name: string }[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number>(initialCampaignId || 0);
  const [campaignsLoading, setCampaignsLoading] = useState<boolean>(true);

  // Leads list & summary state
  const [leads, setLeads] = useState<AdminCampaignLeadItem[]>([]);
  const [leadSummary, setLeadSummary] = useState<AdminCampaignLeadsSummary>({
    total: 0,
    assigned: 0,
    retry_pending: 0,
    connected: 0,
    failed: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedStageId, setSelectedStageId] = useState<string>("all");
  const [leadStages, setLeadStages] = useState<LeadStageItem[]>([]);
  const [leadTags, setLeadTags] = useState<LeadTagItem[]>([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize] = useState<number>(15);
  const [totalCount, setTotalCount] = useState<number>(0);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Modals & Drawers
  const [selectedLeadForDrawer, setSelectedLeadForDrawer] = useState<AdminCampaignLeadItem | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);

  // Dropdown open states
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [stageOpen, setStageOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const campaignDropRef = useRef<HTMLDivElement>(null);
  const stageDropRef = useRef<HTMLDivElement>(null);
  const statusDropRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (campaignDropRef.current && !campaignDropRef.current.contains(t)) setCampaignOpen(false);
      if (stageDropRef.current && !stageDropRef.current.contains(t)) setStageOpen(false);
      if (statusDropRef.current && !statusDropRef.current.contains(t)) setStatusOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load campaigns list on mount
  useEffect(() => {
    getAdminCampaigns({ page: 1, page_size: 100, status: "all" })
      .then((res) => {
        if (res?.items && res.items.length > 0) {
          setCampaigns(res.items.map((c) => ({ id: c.id, name: c.name })));
          if (!initialCampaignId) {
            setSelectedCampaignId(res.items[0].id);
          }
        }
      })
      .catch((e) => console.warn("Failed to load campaigns for leads", e))
      .finally(() => setCampaignsLoading(false));
  }, [initialCampaignId]);

  // Load stages & tags for filtering
  useEffect(() => {
    Promise.all([getLeadStages(true), getLeadTags({ include_archived: false })])
      .then(([stages, tags]) => {
        if (Array.isArray(stages)) setLeadStages(stages);
        if (Array.isArray(tags)) setLeadTags(tags);
      })
      .catch((e) => console.warn("Failed to load lead stages/tags", e));
  }, []);

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Fetch Leads from GET /api/v1/admin/campaigns/{id}/leads
  const fetchLeads = useCallback(
    async (showLoader = true) => {
      if (!selectedCampaignId || selectedCampaignId <= 0) return;
      if (showLoader) setIsLoading(true);

      try {
        const response = await getAdminCampaignLeads(selectedCampaignId, {
          page: currentPage,
          page_size: pageSize,
          search: debouncedSearch.trim() || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          status: selectedStatus !== "all" ? selectedStatus : undefined,
          stage_id:
            selectedStageId !== "all"
              ? selectedStageId === "unassigned"
                ? "unassigned"
                : Number(selectedStageId)
              : undefined,
        });

        setLeads(response.items || []);
        if (response.summary) {
          setLeadSummary(response.summary);
        }
        setTotalCount(response.total_count ?? 0);
      } catch (err: any) {
        console.error("Failed to load leads:", err);
        if (addToast) {
          addToast("Unable to fetch leads for this campaign.", "error");
        }
      } finally {
        if (showLoader) setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [selectedCampaignId, currentPage, pageSize, debouncedSearch, startDate, endDate, selectedStatus, selectedStageId, addToast]
  );

  useEffect(() => {
    fetchLeads(true);
  }, [fetchLeads]);

  const selectedCampaignName =
    campaigns.find((c) => c.id === selectedCampaignId)?.name || `Campaign #${selectedCampaignId}`;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 5 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex items-center justify-between animate-pulse">
              <div className="space-y-2">
                <div className="h-2.5 w-20 bg-slate-800 rounded-full" />
                <div className="h-6 w-12 bg-slate-700 rounded-lg" />
                <div className="h-2 w-24 bg-slate-800 rounded-full" />
              </div>
              <div className="w-10 h-10 rounded-xl bg-slate-800 shrink-0" />
            </div>
          ))
        ) : (
          <>
            {/* Total Leads */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Total Leads</div>
                <div className="text-xl font-extrabold text-slate-100 mt-1">
                  {formatNumber(leadSummary.total || totalCount)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Campaign pool</div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
            </div>

            {/* Assigned */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Assigned</div>
                <div className="text-xl font-extrabold text-teal-400 mt-1">
                  {formatNumber(leadSummary.assigned)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">To dialling agents</div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
            </div>

            {/* Connected */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Connected</div>
                <div className="text-xl font-extrabold text-emerald-400 mt-1">
                  {formatNumber(leadSummary.connected)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Completed calls</div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            {/* Retry Pending */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Retry Pending</div>
                <div className="text-xl font-extrabold text-amber-400 mt-1">
                  {formatNumber(leadSummary.retry_pending)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Scheduled to redial</div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
            </div>

            {/* Failed */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">Failed / Dropped</div>
                <div className="text-xl font-extrabold text-rose-400 mt-1">
                  {formatNumber(leadSummary.failed)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Unreachable</div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <PhoneOff className="w-5 h-5" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Control Bar: Campaign Select + Search + Filter Selects + Import Button */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-lg space-y-3">
        {/* Top Row: Campaign Selector + Import Leads */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Campaign Selector */}
          <div className="relative" ref={campaignDropRef}>
            {campaignsLoading ? (
              <div className="flex items-center gap-2 bg-[#090F1E] border border-slate-700/60 rounded-xl px-3 py-2 text-xs text-slate-500">
                <Loader2 className="w-3 h-3 animate-spin" /> Loading campaigns…
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { setCampaignOpen(!campaignOpen); setStageOpen(false); setStatusOpen(false); }}
                className="flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C] sm:min-w-[200px]"
              >
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">Campaign:</span>
                <span className="truncate flex-1 text-left text-blue-400">
                  {campaigns.find((c) => c.id === selectedCampaignId)?.name || "Select Campaign"}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${campaignOpen ? "rotate-180" : ""}`} />
              </button>
            )}
            {campaignOpen && campaigns.length > 0 && (
              <div className="absolute left-0 top-full mt-1.5 w-64 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {campaigns.map((c) => {
                    const isSelected = c.id === selectedCampaignId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => { setSelectedCampaignId(c.id); setCurrentPage(1); setCampaignOpen(false); }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                          isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Import Leads Button */}
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md shadow-teal-600/30 transition cursor-pointer w-full sm:w-auto shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Leads</span>
          </button>
        </div>

        {/* Bottom Row: Search + Filters + Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          {/* Search Box */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search leads by name or phone…"
              className="w-full bg-[#0B1324] border border-slate-700/60 focus:border-blue-500 text-slate-200 placeholder-slate-500 text-xs rounded-xl pl-8 pr-3 py-2 focus:outline-none transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date Filter */}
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

            {/* Stage Filter */}
            <div className="relative" ref={stageDropRef}>
              <button
                type="button"
                onClick={() => { setStageOpen(!stageOpen); setCampaignOpen(false); setStatusOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  selectedStageId !== "all"
                    ? "bg-[#11203B] text-blue-300 border-blue-500/40"
                    : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                }`}
              >
                <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate max-w-[110px]">
                  {selectedStageId === "all" ? "All Stages" : selectedStageId === "unassigned" ? "Unassigned" : leadStages.find((s) => String(s.id) === selectedStageId)?.name || "All Stages"}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${stageOpen ? "rotate-180" : ""}`} />
              </button>
              {stageOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-52 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="max-h-56 overflow-y-auto space-y-0.5">
                    {[{ id: "all", name: "All Stages" }, { id: "unassigned", name: "Unassigned" }, ...leadStages.map((s) => ({ id: String(s.id), name: s.name }))].map((opt) => {
                      const isSelected = selectedStageId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => { setSelectedStageId(opt.id); setCurrentPage(1); setStageOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                            isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"
                          }`}
                        >
                          <span>{opt.name}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Status Filter */}
            <div className="relative" ref={statusDropRef}>
              <button
                type="button"
                onClick={() => { setStatusOpen(!statusOpen); setCampaignOpen(false); setStageOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  selectedStatus !== "all"
                    ? "bg-[#11203B] text-blue-300 border-blue-500/40"
                    : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                }`}
              >
                <span className="truncate max-w-[110px]">
                  {selectedStatus === "all" ? "All Statuses" : selectedStatus === "pending" ? "Pending" : selectedStatus === "connected" ? "Connected" : selectedStatus === "retry_pending" ? "Retry Pending" : selectedStatus === "failed" ? "Failed" : "All Statuses"}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${statusOpen ? "rotate-180" : ""}`} />
              </button>
              {statusOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-44 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="space-y-0.5">
                    {[
                      { value: "all", label: "All Statuses" },
                      { value: "pending", label: "Pending" },
                      { value: "connected", label: "Connected" },
                      { value: "retry_pending", label: "Retry Pending" },
                      { value: "failed", label: "Failed" },
                    ].map((opt) => {
                      const isSelected = selectedStatus === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => { setSelectedStatus(opt.value); setCurrentPage(1); setStatusOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                            isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                fetchLeads(false);
              }}
              disabled={isRefreshing}
              className="p-2 rounded-xl border border-slate-700/60 bg-[#0B1324] hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer shrink-0"
              title="Refresh Leads"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-blue-400" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Leads Table */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-lg overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
            <div className="text-xs font-semibold text-slate-400">Loading leads for {selectedCampaignName}…</div>
          </div>
        ) : leads.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Users className="w-10 h-10 text-slate-600 mx-auto" />
            <h4 className="text-sm font-bold text-slate-300">No leads found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery
                ? `No results matching "${searchQuery}". Try a different keyword.`
                : "No leads found for the selected filters. Click 'Import Leads' to add contacts."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1324]/50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Lead Contact</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Call Status</th>
                  <th className="py-3 px-4">Assigned Agent</th>
                  <th className="py-3 px-4">Tags</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {leads.map((lead) => {
                  const status = (lead.status || "pending").toLowerCase();
                  let statusBadge = (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                      Pending
                    </span>
                  );
                  if (status === "connected" || status === "completed") {
                    statusBadge = (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Connected
                      </span>
                    );
                  } else if (status === "retry_pending") {
                    statusBadge = (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        <Clock className="w-3 h-3 mr-1" />
                        Retry Pending
                      </span>
                    );
                  } else if (status === "failed") {
                    statusBadge = (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        Failed
                      </span>
                    );
                  }

                  return (
                    <tr key={lead.id} className="hover:bg-slate-800/30 transition-colors">
                      {/* Contact Info */}
                      <td className="py-3.5 px-4">
                        <div
                          className="font-bold text-slate-100 hover:text-blue-400 transition cursor-pointer"
                          onClick={() => setSelectedLeadForDrawer(lead)}
                        >
                          {lead.first_name || lead.last_name
                            ? `${lead.first_name || ""} ${lead.last_name || ""}`.trim()
                            : `Lead #${lead.id}`}
                        </div>
                        <div className="flex items-center space-x-1.5 text-slate-400 font-mono text-[11px] mt-0.5">
                          <Phone className="w-3 h-3 text-slate-500" />
                          <span>{lead.phone || "No phone"}</span>
                        </div>
                      </td>

                      {/* Stage */}
                      <td className="py-3.5 px-4">
                        {lead.stage ? (
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                            style={{
                              backgroundColor: `${lead.stage.color || "#3B82F6"}15`,
                              borderColor: `${lead.stage.color || "#3B82F6"}35`,
                              color: lead.stage.color || "#60A5FA",
                            }}
                          >
                            {lead.stage.name}
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[11px]">Unassigned</span>
                        )}
                      </td>

                      {/* Call Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">{statusBadge}</td>

                      {/* Assigned Agent */}
                      <td className="py-3.5 px-4 text-slate-300">
                        {lead.assigned_user_name ? (
                          <div className="flex items-center space-x-1.5">
                            <span className="w-5 h-5 rounded-full bg-blue-600/20 text-blue-400 flex items-center justify-center text-[10px] font-bold border border-blue-500/30">
                              {lead.assigned_user_name.charAt(0).toUpperCase()}
                            </span>
                            <span className="font-medium text-xs">{lead.assigned_user_name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-[11px]">Unassigned</span>
                        )}
                      </td>

                      {/* Tags */}
                      <td className="py-3.5 px-4">
                        {lead.tags && lead.tags.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {lead.tags.map((t) => (
                              <span
                                key={t.id}
                                className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700"
                              >
                                {t.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-600 text-[11px]">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLeadForDrawer(lead)}
                          className="p-1.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-400 hover:text-blue-300 transition cursor-pointer"
                          title="View Lead Details & Activity"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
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
              <strong className="text-slate-200">{totalPages}</strong> ({totalCount} leads)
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

      {/* Lead Detail Drawer */}
      {selectedLeadForDrawer && (
        <LeadDetailDrawer
          lead={selectedLeadForDrawer}
          isOpen={true}
          onClose={() => setSelectedLeadForDrawer(null)}
          onLeadUpdated={() => fetchLeads(false)}
        />
      )}

      {/* Frappe Lead Import Modal */}
      {isImportModalOpen && (
        <FrappeLeadImportModal
          campaignId={selectedCampaignId}
          campaignName={selectedCampaignName}
          isOpen={true}
          onClose={() => setIsImportModalOpen(false)}
          onImportSuccess={() => {
            setIsImportModalOpen(false);
            if (addToast) addToast("Leads imported successfully", "success");
            fetchLeads(true);
          }}
        />
      )}
    </div>
  );
}
