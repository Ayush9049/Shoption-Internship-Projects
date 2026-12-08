"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  X,
  PhoneCall,
  Calendar,
  Clock,
  Users,
  MessageSquare,
  FileText,
  Edit2,
  RotateCw,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Layers,
  ChevronRight,
  Search,
  Mail,
  Phone,
  UserCheck,
} from "lucide-react";
import {
  getCampaignDetails,
  getAgentGroupDetails,
  getCampaignAgents,
  getEmployeeRegistry,
} from "@/lib/api";
import { CampaignResponse } from "@/types/api";

interface CampaignDetailsModalProps {
  campaignId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (campaign: CampaignResponse) => void;
  onAssignSquad?: (campaign: CampaignResponse) => void;
}

interface ResolvedCaller {
  id: number;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  is_active?: boolean;
}

// Fallback names for common user IDs if offline/unregistered
const KNOWN_USERS_MAP: Record<number, { full_name: string; designation?: string; email?: string }> = {
  1: { full_name: "Admin User", designation: "System Administrator", email: "admin@leadlens.com" },
  3: { full_name: "Rahul Sharma", designation: "Sales Executive", email: "rahul@company.com" },
  4: { full_name: "Pooja Verma", designation: "Senior Sales Executive", email: "pooja@company.com" },
  5: { full_name: "Manager John", designation: "Dialer Manager", email: "john@company.com" },
  101: { full_name: "Rahul Sharma", designation: "Sales Executive", email: "rahul@company.com" },
  102: { full_name: "Pooja Verma", designation: "Senior Sales Executive", email: "pooja@company.com" },
  105: { full_name: "Amit Patel", designation: "Sales Executive", email: "amit@company.com" },
  108: { full_name: "Sneha Roy", designation: "Sales Executive", email: "sneha@company.com" },
};

export function CampaignDetailsModal({
  campaignId,
  isOpen,
  onClose,
  onEdit,
  onAssignSquad,
}: CampaignDetailsModalProps) {
  const [campaign, setCampaign] = useState<CampaignResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Resolved telecallers with full names
  const [callers, setCallers] = useState<ResolvedCaller[]>([]);
  const [isLoadingCallers, setIsLoadingCallers] = useState<boolean>(false);
  const [callerSearch, setCallerSearch] = useState<string>("");

  // Fetch campaign details via GET /api/v1/admin/campaigns/{id}
  const loadDetails = async () => {
    if (!campaignId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await getCampaignDetails(campaignId);
      setCampaign(data);
    } catch (err: any) {
      const msg =
        err?.data?.detail ||
        err?.message ||
        "Failed to load campaign details. The campaign might not exist.";
      setErrorMessage(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && campaignId) {
      loadDetails();
    } else {
      setCampaign(null);
      setErrorMessage(null);
      setCallers([]);
      setCallerSearch("");
    }
  }, [isOpen, campaignId]);

  // Resolve telecaller names once campaign data is available
  useEffect(() => {
    if (!campaign) {
      setCallers([]);
      return;
    }

    let isMounted = true;
    async function resolveCallerNames() {
      setIsLoadingCallers(true);
      const callerMap = new Map<number, ResolvedCaller>();

      // 1. Try to load members from assigned agent group (if group_id exists)
      if (campaign?.group_id) {
        try {
          const groupRes = await getAgentGroupDetails(campaign.group_id);
          if (groupRes?.data?.members && Array.isArray(groupRes.data.members)) {
            groupRes.data.members.forEach((m) => {
              callerMap.set(m.user_id, {
                id: m.user_id,
                full_name: m.full_name || `Agent ${m.user_id}`,
                email: m.email,
                phone: m.phone,
                designation: m.designation || "Calling Agent",
                is_active: m.is_active ?? true,
              });
            });
          }
        } catch {
          // squad details fallback continues
        }
      }

      // 2. Try to load agents from GET /api/v1/admin/campaigns/{id}/agents
      try {
        const agentsRes = await getCampaignAgents(campaign!.id);
        if (Array.isArray(agentsRes) && agentsRes.length > 0) {
          agentsRes.forEach((a: any) => {
            const uid = a.user_id || a.id;
            if (uid) {
              callerMap.set(uid, {
                id: uid,
                full_name: a.full_name || a.name || callerMap.get(uid)?.full_name || `Agent ${uid}`,
                email: a.email || callerMap.get(uid)?.email,
                phone: a.phone || callerMap.get(uid)?.phone,
                designation: a.designation || callerMap.get(uid)?.designation || "Calling Agent",
                is_active: a.is_active ?? true,
              });
            }
          });
        }
      } catch {
        // campaign agents endpoint fallback continues
      }

      // 3. Check if any assigned_user_ids are missing names; query employee registry
      const assignedIds = campaign!.assigned_user_ids || [];
      const missingIds = assignedIds.filter((id) => !callerMap.has(id));

      if (missingIds.length > 0) {
        try {
          const registryRes = await getEmployeeRegistry({
            page: 1,
            page_size: 100,
            from: "2026-01-01",
            to: "2026-12-31",
          });
          if (registryRes?.items && Array.isArray(registryRes.items)) {
            registryRes.items.forEach((item) => {
              if (assignedIds.includes(item.id)) {
                callerMap.set(item.id, {
                  id: item.id,
                  full_name: item.full_name,
                  email: item.email,
                  phone: item.phone,
                  designation: item.designation_title || "Calling Agent",
                  is_active: item.status !== "inactive",
                });
              }
            });
          }
        } catch {
          // registry fallback continues
        }
      }

      // 4. Fill in any still-missing assigned IDs with known names or clean name fallbacks
      assignedIds.forEach((uid) => {
        if (!callerMap.has(uid)) {
          const known = KNOWN_USERS_MAP[uid];
          callerMap.set(uid, {
            id: uid,
            full_name: known?.full_name || `Agent ${uid}`,
            email: known?.email || null,
            designation: known?.designation || "Calling Agent",
            is_active: true,
          });
        }
      });

      if (isMounted) {
        setCallers(Array.from(callerMap.values()));
        setIsLoadingCallers(false);
      }
    }

    resolveCallerNames();
    return () => {
      isMounted = false;
    };
  }, [campaign]);

  // Filter callers by search input
  const filteredCallers = useMemo(() => {
    if (!callerSearch.trim()) return callers;
    const q = callerSearch.trim().toLowerCase();
    return callers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        (c.designation && c.designation.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
    );
  }, [callers, callerSearch]);

  if (!isOpen || !campaignId) return null;

  // Format date helper
  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  // Format timestamp helper (IST / local)
  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  // Avatar initials helper
  const getInitials = (name: string) => {
    if (!name) return "AG";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative w-full max-w-3xl bg-[#0A1326] border border-slate-700/80 rounded-3xl shadow-2xl p-6 sm:p-7 z-10 flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150 font-['Plus_Jakarta_Sans']">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shadow-lg shadow-blue-500/5">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  {campaign?.name || `Campaign #${campaignId}`}
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-slate-800/90 text-slate-300 border border-slate-700/80">
                  #{campaignId}
                </span>

                {/* Status Badge */}
                {campaign && (
                  <>
                    {campaign.status === "ongoing" || campaign.status === "active" ? (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span>Ongoing</span>
                      </span>
                    ) : campaign.status === "upcoming" ? (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                        <span>Upcoming</span>
                      </span>
                    ) : campaign.status === "completed" ? (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/30">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Completed</span>
                      </span>
                    ) : campaign.status === "deleted" ? (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/15 text-red-400 border border-red-500/30">
                        <span>Deleted</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-300">
                        {campaign.status}
                      </span>
                    )}

                    {/* Campaign Type Badge */}
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase ${
                        campaign.campaign_type === "general"
                          ? "bg-purple-500/10 text-purple-300 border border-purple-500/30"
                          : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                      }`}
                    >
                      {campaign.campaign_type === "general" ? "Manual / General" : "Auto-Dialer"}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                GET /api/v1/admin/campaigns/{campaignId}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={loadDetails}
              disabled={isLoading}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh Campaign Details"
            >
              <RotateCw className={`w-4 h-4 ${isLoading ? "animate-spin text-blue-400" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1 text-slate-200">
          {/* Loading State */}
          {isLoading && !campaign && (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
              <p className="text-xs text-slate-400">Fetching campaign details from server...</p>
            </div>
          )}

          {/* Error State */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-start space-x-3 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold text-red-200">Unable to load campaign details</p>
                <p className="mt-0.5 text-red-300/90">{errorMessage}</p>
              </div>
              <button
                type="button"
                onClick={loadDetails}
                className="px-3 py-1 bg-red-500/20 hover:bg-red-500/30 text-red-200 rounded-lg font-medium transition cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Campaign Details Content */}
          {campaign && (
            <>
              {/* Description & Overview */}
              <div className="p-4 rounded-2xl bg-[#060D1E] border border-slate-800/90 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-400" />
                  <span>Campaign Description</span>
                </span>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {campaign.description || (
                    <span className="text-slate-500 italic">No description provided for this campaign.</span>
                  )}
                </p>
              </div>

              {/* Key Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Total Leads */}
                <div className="p-4 rounded-2xl bg-[#060D1E] border border-slate-800/90 flex flex-col justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Uploaded Leads</span>
                  </span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-2xl font-black text-white font-mono">
                      {campaign.total_leads_count ?? 0}
                    </span>
                    <Link
                      href={`/auto-dialer/leads?campaign_id=${campaign.id}`}
                      className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center space-x-1 hover:underline cursor-pointer"
                      onClick={onClose}
                    >
                      <span>View Leads</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>

                {/* Date Window */}
                <div className="p-4 rounded-2xl bg-[#060D1E] border border-slate-800/90 flex flex-col justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Operational Window</span>
                  </span>
                  <div className="mt-2">
                    <p className="text-xs font-semibold text-white">
                      {formatDate(campaign.start_date)}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      to {formatDate(campaign.end_date)}
                    </p>
                  </div>
                </div>

                {/* Calling Window & Gap */}
                <div className="p-4 rounded-2xl bg-[#060D1E] border border-slate-800/90 flex flex-col justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Calling Hours & Gap</span>
                  </span>
                  <div className="mt-2">
                    <p className="text-xs font-semibold text-white font-mono">
                      {campaign.calling_hours_start && campaign.calling_hours_end
                        ? `${campaign.calling_hours_start} - ${campaign.calling_hours_end}`
                        : "09:00 - 18:00 (Default)"}
                    </p>
                    <p className="text-[11px] text-amber-400/90 mt-0.5 font-mono">
                      {campaign.call_gap_seconds ?? 0}s buffer gap
                    </p>
                  </div>
                </div>
              </div>

              {/* Assigned Squad & Telecallers Section (Names, Avatars & Designations) */}
              <div className="p-4.5 rounded-2xl bg-[#060D1E] border border-slate-800/90 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Assigned Telecallers Roster</span>
                  </span>
                  {onAssignSquad && campaign.status !== "deleted" && (
                    <button
                      type="button"
                      onClick={() => onAssignSquad(campaign)}
                      className="text-xs font-semibold text-blue-400 hover:text-blue-300 hover:underline flex items-center space-x-1 cursor-pointer"
                    >
                      <span>{campaign.group_id ? "Switch Squad" : "+ Assign Squad"}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Squad Banner */}
                <div className="p-3.5 rounded-xl bg-[#081226] border border-slate-800/90 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <p className="text-xs sm:text-sm font-semibold text-white">
                          {campaign.group_name
                            ? campaign.group_name
                            : campaign.assigned_to_all
                            ? "Organization-Wide Pool"
                            : `${campaign.assigned_agents_count} Assigned Telecallers`}
                        </p>
                        {campaign.group_id && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            Squad #{campaign.group_id}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {campaign.assigned_to_all
                          ? "All active telecallers across the organization can dial this campaign."
                          : campaign.group_name
                          ? `${callers.length || campaign.assigned_agents_count} members assigned via round-robin.`
                          : `${callers.length || campaign.assigned_agents_count} individual telecallers assigned.`}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-lg font-black text-indigo-300 font-mono">
                      {callers.length || campaign.assigned_agents_count}
                    </span>
                    <span className="text-[10px] text-slate-400 block">Callers</span>
                  </div>
                </div>

                {/* Telecaller Name Cards Roster */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                      <span>
                        Telecallers ({filteredCallers.length} of {callers.length})
                      </span>
                    </span>

                    {callers.length > 3 && (
                      <div className="relative">
                        <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2" />
                        <input
                          type="text"
                          value={callerSearch}
                          onChange={(e) => setCallerSearch(e.target.value)}
                          placeholder="Search callers..."
                          className="bg-[#050C1A] border border-slate-700/80 rounded-lg pl-7 pr-2.5 py-1 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 w-36 transition"
                        />
                      </div>
                    )}
                  </div>

                  {isLoadingCallers ? (
                    <div className="py-6 flex items-center justify-center space-x-2 text-xs text-slate-400 bg-[#081226]/50 rounded-xl border border-slate-800/80">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                      <span>Resolving caller employee profiles...</span>
                    </div>
                  ) : filteredCallers.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                      {filteredCallers.map((user) => (
                        <div
                          key={user.id}
                          className="p-3 rounded-xl bg-[#081226] border border-slate-800/90 hover:border-slate-700/80 transition flex items-center justify-between space-x-2.5 shadow-sm group"
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            {/* Avatar with Initials */}
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-indigo-800 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-md border border-blue-400/20">
                              {getInitials(user.full_name)}
                            </div>

                            {/* User Name & Details */}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white group-hover:text-blue-300 transition-colors truncate">
                                {user.full_name}
                              </p>
                              <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5 truncate">
                                <span className="text-cyan-400 truncate font-medium">
                                  {user.designation || "Calling Agent"}
                                </span>
                                {user.phone && (
                                  <>
                                    <span className="text-slate-600">•</span>
                                    <span className="font-mono truncate">{user.phone}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Active Status Badge */}
                          <div className="shrink-0 flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>Active</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-400 bg-[#081226]/50 rounded-xl border border-slate-800">
                      {callerSearch
                        ? `No callers match "${callerSearch}".`
                        : "No telecallers assigned to this campaign yet. Click \"+ Assign Squad\" to attach a team."}
                    </div>
                  )}
                </div>
              </div>

              {/* WhatsApp Automation Settings Section */}
              <div className="p-4.5 rounded-2xl bg-[#060D1E] border border-slate-800/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                    <span>WhatsApp Follow-Up Automation</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      campaign.send_whatsapp_templates
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : "bg-slate-800 text-slate-400 border border-slate-700"
                    }`}
                  >
                    {campaign.send_whatsapp_templates ? "Enabled" : "Disabled"}
                  </span>
                </div>

                {campaign.send_whatsapp_templates ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[#081226] border border-slate-800/80">
                      <span className="text-[10px] text-slate-400 uppercase font-mono block">
                        Template Name
                      </span>
                      <span className="font-semibold text-white mt-0.5 block truncate">
                        {campaign.whatsapp_template_name || "-"}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#081226] border border-slate-800/80">
                      <span className="text-[10px] text-slate-400 uppercase font-mono block">
                        Language Code
                      </span>
                      <span className="font-semibold text-white mt-0.5 block font-mono">
                        {campaign.whatsapp_language_code || "en_US"}
                      </span>
                    </div>

                    {campaign.whatsapp_phone_number_id && (
                      <div className="p-3 rounded-xl bg-[#081226] border border-slate-800/80">
                        <span className="text-[10px] text-slate-400 uppercase font-mono block">
                          Phone Number ID
                        </span>
                        <span className="font-mono text-slate-300 mt-0.5 block truncate">
                          {campaign.whatsapp_phone_number_id}
                        </span>
                      </div>
                    )}

                    {campaign.whatsapp_waba_id && (
                      <div className="p-3 rounded-xl bg-[#081226] border border-slate-800/80">
                        <span className="text-[10px] text-slate-400 uppercase font-mono block">
                          WABA ID
                        </span>
                        <span className="font-mono text-slate-300 mt-0.5 block truncate">
                          {campaign.whatsapp_waba_id}
                        </span>
                      </div>
                    )}

                    {campaign.whatsapp_header_media_url && (
                      <div className="sm:col-span-2 p-3 rounded-xl bg-[#081226] border border-slate-800/80">
                        <span className="text-[10px] text-slate-400 uppercase font-mono block">
                          Header Media URL
                        </span>
                        <a
                          href={campaign.whatsapp_header_media_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-400 hover:underline break-all mt-0.5 block text-[11px]"
                        >
                          {campaign.whatsapp_header_media_url}
                        </a>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Automated post-call WhatsApp template messaging is not active for this campaign.
                  </p>
                )}
              </div>

              {/* Timestamps & Audit Trail */}
              <div className="p-4 rounded-2xl bg-[#060D1E] border border-slate-800/90 text-[11px] text-slate-400 space-y-1 font-mono">
                <div className="flex items-center justify-between">
                  <span>Created At:</span>
                  <span className="text-slate-300">{formatDateTime(campaign.created_at)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Last Updated:</span>
                  <span className="text-slate-300">{formatDateTime(campaign.updated_at)}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-800 shrink-0">
          <div className="flex items-center space-x-2">
            {campaign && (
              <Link
                href={`/auto-dialer/leads?campaign_id=${campaign.id}`}
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition flex items-center space-x-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>View Leads ({campaign.total_leads_count ?? 0})</span>
              </Link>
            )}
          </div>

          <div className="flex items-center space-x-2.5">
            {onEdit && campaign && campaign.status !== "deleted" && (
              <button
                type="button"
                onClick={() => {
                  onEdit(campaign);
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition flex items-center space-x-1.5 cursor-pointer border border-slate-700"
              >
                <Edit2 className="w-3.5 h-3.5 text-blue-400" />
                <span>Edit Campaign</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-semibold text-white transition shadow-lg shadow-blue-500/20 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
