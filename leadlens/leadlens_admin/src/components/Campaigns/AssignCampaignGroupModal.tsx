"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Users,
  Search,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowRightLeft,
  RotateCw,
  Info,
  ShieldAlert,
} from "lucide-react";
import { getAgentGroups, assignCampaignGroup } from "@/lib/api";
import {
  SuperAdminCampaignItem,
  AgentGroupBrief,
  AssignCampaignGroupResponse,
} from "@/types/api";

interface AssignCampaignGroupModalProps {
  campaign: SuperAdminCampaignItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (res: AssignCampaignGroupResponse) => void;
}

export function AssignCampaignGroupModal({
  campaign,
  isOpen,
  onClose,
  onSuccess,
}: AssignCampaignGroupModalProps) {
  const [groups, setGroups] = useState<AgentGroupBrief[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [reassignExistingLeads, setReassignExistingLeads] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load available active squads
  useEffect(() => {
    if (!isOpen) {
      setSelectedGroupId(null);
      setReassignExistingLeads(true);
      setSearchQuery("");
      setErrorMessage(null);
      return;
    }

    let isMounted = true;
    async function loadGroups() {
      setIsLoadingGroups(true);
      setErrorMessage(null);
      try {
        const res = await getAgentGroups(true);
        if (isMounted) {
          if (res && res.data) {
            setGroups(res.data);
            // Default to campaign's current group_id if set, or first squad
            if (campaign?.group_id) {
              setSelectedGroupId(campaign.group_id);
            } else if (res.data.length > 0) {
              setSelectedGroupId(res.data[0].id);
            }
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || "Failed to load agent squads.");
        }
      } finally {
        if (isMounted) {
          setIsLoadingGroups(false);
        }
      }
    }

    loadGroups();
    return () => {
      isMounted = false;
    };
  }, [isOpen, campaign]);

  // Handle ESC key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return groups;
    const q = searchQuery.toLowerCase();
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.description && g.description.toLowerCase().includes(q)) ||
        (g.creator_name && g.creator_name.toLowerCase().includes(q))
    );
  }, [groups, searchQuery]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaign) return;
    if (!selectedGroupId) {
      setErrorMessage("Please select an agent group to assign.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await assignCampaignGroup(campaign.id, {
        group_id: selectedGroupId,
        reassign_existing_leads: reassignExistingLeads,
      });

      if (res && res.success) {
        if (onSuccess) {
          onSuccess(res);
        }
        onClose();
      } else {
        throw new Error(res?.message || "Failed to assign agent group to campaign.");
      }
    } catch (err: any) {
      console.error("Assign group error:", err);
      setErrorMessage(
        err.message || err.detail || "Failed to assign agent group to campaign."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !campaign) return null;

  const isSwitching = Boolean(campaign.group_id && campaign.group_id !== selectedGroupId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-xl bg-[#081023] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between bg-[#050C1A]">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0 shadow-inner">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white tracking-tight">
                  {campaign.group_id ? "Switch Agent Squad" : "Assign Agent Squad"}
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
                  POST /assign-group
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Assign an Agent Group to{" "}
                <span className="text-slate-200 font-semibold">{campaign.name}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white transition p-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-red-300 leading-relaxed font-medium">
                {errorMessage}
              </div>
            </div>
          )}

          {/* Campaign Summary Card */}
          <div className="p-3.5 rounded-xl bg-[#050C1A] border border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                Campaign
              </span>
              <span className="text-white font-medium truncate block mt-0.5">
                {campaign.name}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                Current Squad
              </span>
              <span className="text-slate-300 font-medium truncate block mt-0.5">
                {campaign.group_name || "None (Individual)"}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                Assigned Callers
              </span>
              <span className="text-blue-400 font-semibold truncate block mt-0.5">
                {campaign.assigned_agents_count} Agents
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                Total Leads
              </span>
              <span className="text-slate-200 font-semibold truncate block mt-0.5">
                {campaign.total_leads_count} Leads
              </span>
            </div>
          </div>

          {/* Squad Selection Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 block">
                Select Agent Squad <span className="text-red-400">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {groups.length} available squads
              </span>
            </div>

            {/* Squad Search */}
            {groups.length > 3 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search squads by name or description…"
                  className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {/* Squad List Cards */}
            <div className="border border-slate-800 rounded-xl bg-[#050C1A] divide-y divide-slate-800/60 max-h-52 overflow-y-auto p-1 custom-scrollbar">
              {isLoadingGroups ? (
                <div className="py-8 text-center text-xs text-slate-400 flex flex-col items-center justify-center space-y-2">
                  <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
                  <span>Loading squads…</span>
                </div>
              ) : filteredGroups.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No active agent squads found.
                </div>
              ) : (
                filteredGroups.map((group) => {
                  const isSelected = selectedGroupId === group.id;
                  const isCurrent = campaign.group_id === group.id;
                  return (
                    <div
                      key={group.id}
                      onClick={() => setSelectedGroupId(group.id)}
                      className={`p-3 rounded-lg flex items-start justify-between gap-2 cursor-pointer transition ${
                        isSelected
                          ? "bg-blue-600/20 border border-blue-500/40 text-white"
                          : "text-slate-300 hover:bg-slate-800/50 border border-transparent"
                      }`}
                    >
                      <div className="flex items-start space-x-2.5 overflow-hidden">
                        <div
                          className={`w-4 h-4 rounded-full mt-0.5 flex items-center justify-center border transition shrink-0 ${
                            isSelected
                              ? "border-blue-400 bg-blue-500"
                              : "border-slate-600 bg-transparent"
                          }`}
                        >
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <div className="space-y-0.5 truncate">
                          <div className="flex items-center space-x-2">
                            <span className="font-semibold text-white text-xs truncate">
                              {group.name}
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
                              {group.member_count} members
                            </span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold">
                                Current
                              </span>
                            )}
                          </div>
                          {group.description && (
                            <p className="text-[11px] text-slate-400 truncate">
                              {group.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        #{group.id}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Reassign Existing Leads Round-Robin Toggle */}
          <div className="p-3.5 rounded-xl bg-[#050C1A] border border-slate-800 space-y-2">
            <label className="flex items-start space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={reassignExistingLeads}
                onChange={(e) => setReassignExistingLeads(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-700 text-blue-600 focus:ring-blue-500 bg-[#081023] cursor-pointer"
              />
              <div className="flex-1">
                <span className="text-xs font-semibold text-white block">
                  Redistribute Active Leads (Round-Robin)
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  {reassignExistingLeads ? (
                    <span className="text-blue-300">
                      ✓ Existing active/pending leads will be redistributed evenly across the squad's agents.
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      Only future uploaded leads will go to this squad. Existing lead assignments remain unchanged.
                    </span>
                  )}
                </p>
              </div>
            </label>
          </div>

          {/* Action Callout */}
          {selectedGroup && (
            <div className="flex items-center space-x-2.5 p-3 rounded-xl bg-blue-950/20 border border-blue-500/20 text-xs text-blue-200">
              <Info className="w-4 h-4 text-blue-400 shrink-0" />
              <span>
                Assigning <strong>{selectedGroup.name}</strong> will update the campaign's active caller pool to its {selectedGroup.member_count} members.
              </span>
            </div>
          )}

          {/* Modal Footer inside form */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedGroupId}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#2F80ED] hover:bg-[#2563EB] text-white transition flex items-center space-x-1.5 shadow-md shadow-blue-500/20 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Assigning Squad…</span>
                </>
              ) : (
                <>
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {isSwitching ? "Switch to this Squad" : "Assign Squad to Campaign"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

