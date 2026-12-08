"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  X,
  User,
  Phone,
  Layers,
  UserCheck,
  Calendar,
  Clock,
  Tag as TagIcon,
  MessageSquare,
  Sparkles,
  AlertCircle,
  Eye,
  EyeOff,
  Check,
  Plus,
  Loader2,
  Send,
  EyeOff as HideIcon,
  HelpCircle,
  PhoneOff,
  Copy,
  ChevronDown,
} from "lucide-react";
import { useSession } from "@/lib/session";
import {
  AdminCampaignLeadItem,
  LeadStageItem,
  LeadTagItem,
  LeadTimelineItem,
  CampaignFieldResponse,
} from "@/types/api";
import {
  getLeadStages,
  getLeadTags,
  getLeadDetail,
  updateLeadStageStatus,
  addLeadTag,
  removeLeadTag,
  addLeadRemark,
  getLeadTimeline,
  hideLeadRemark,
} from "@/lib/api";
import {
  BEHAVIOR_LABEL_MAP,
  getCrmErrorMessage,
  formatISTDateTime,
  formatISTDate,
  toISTInputString,
  fromISTInputStringToISO,
  isISTFuture,
} from "@/lib/lead-crm-utils";

interface LeadDetailDrawerProps {
  lead: AdminCampaignLeadItem | null;
  isOpen: boolean;
  initialTab?: "details" | "activity";
  customFieldsSchema?: CampaignFieldResponse[];
  onClose: () => void;
  onLeadUpdated?: (updatedLead: AdminCampaignLeadItem) => void;
}

export function LeadDetailDrawer({
  lead,
  isOpen,
  initialTab = "details",
  customFieldsSchema = [],
  onClose,
  onLeadUpdated,
}: LeadDetailDrawerProps) {
  const { can, addToast } = useSession();
  const canManageLeads = can("manage_leads");

  const [activeTab, setActiveTab] = useState<"details" | "activity">(initialTab || "details");

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Lead local data
  const [currentLead, setCurrentLead] = useState<AdminCampaignLeadItem | null>(lead);

  // Lead Stages state
  const [stages, setStages] = useState<LeadStageItem[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<number | null>(null);
  const [isApplyingStage, setIsApplyingStage] = useState<boolean>(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [stageDropOpen, setStageDropOpen] = useState(false);
  const stageDropRef = useRef<HTMLDivElement>(null);
  const tagDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (stageDropRef.current && !stageDropRef.current.contains(e.target as Node)) setStageDropOpen(false);
      if (tagDropRef.current && !tagDropRef.current.contains(e.target as Node)) setIsTagDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Conditional stage fields
  const [followupTimeInput, setFollowupTimeInput] = useState<string>("");
  const [stageRemarkInput, setStageRemarkInput] = useState<string>("");
  const [showDncPrompt, setShowDncPrompt] = useState<boolean>(false);
  const [pendingStageId, setPendingStageId] = useState<number | null>(null);

  // Tags state
  const [allOrgTags, setAllOrgTags] = useState<LeadTagItem[]>([]);
  const [tagInputText, setTagInputText] = useState<string>("");
  const [isTagDropdownOpen, setIsTagDropdownOpen] = useState<boolean>(false);
  const [isTagLoading, setIsTagLoading] = useState<boolean>(false);
  const [tagError, setTagError] = useState<string | null>(null);

  // Activity / Timeline state
  const [timelineItems, setTimelineItems] = useState<LeadTimelineItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);
  const [isLoadingMoreTimeline, setIsLoadingMoreTimeline] = useState<boolean>(false);
  const [newRemarkText, setNewRemarkText] = useState<string>("");
  const [isPostingRemark, setIsPostingRemark] = useState<boolean>(false);
  const [remarkError, setRemarkError] = useState<string | null>(null);

  // Remark to hide confirmation modal
  const [remarkToHide, setRemarkToHide] = useState<number | string | null>(null);
  const [isHidingRemark, setIsHidingRemark] = useState<boolean>(false);

  // Copy phone notification
  const [hasCopiedPhone, setHasCopiedPhone] = useState<boolean>(false);

  // Synchronize lead prop
  useEffect(() => {
    setCurrentLead(lead);
    const sid = lead?.stage?.id ?? (lead as any)?.stage_id ?? null;
    setSelectedStageId(sid ? Number(sid) : null);
  }, [lead]);

  // Load stages & all tags on open
  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    async function loadConfig() {
      try {
        const [stagesRes, tagsRes] = await Promise.all([
          getLeadStages(true),
          getLeadTags({ include_archived: false }),
        ]);
        if (mounted) {
          const rawStages: LeadStageItem[] = Array.isArray(stagesRes)
            ? stagesRes
            : (stagesRes.items || (stagesRes as any).data || []);
          const rawTags: LeadTagItem[] = Array.isArray(tagsRes)
            ? tagsRes
            : (tagsRes.items || (tagsRes as any).data || []);
          const sorted = rawStages.slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
          setStages(sorted);
          setAllOrgTags(rawTags);
        }
      } catch (err) {
        console.warn("Could not load stages or tags in drawer", err);
      }
    }

    loadConfig();
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  // Load timeline when switching to Activity tab
  const fetchTimeline = useCallback(async (leadId: number) => {
    setIsLoadingTimeline(true);
    try {
      const res = await getLeadTimeline(leadId, undefined, 20);
      setTimelineItems(res.items || []);
      setNextCursor(res.next_cursor || null);
    } catch (err: any) {
      console.warn("Failed to load timeline", err);
    } finally {
      setIsLoadingTimeline(false);
    }
  }, []);

  const loadMoreTimeline = async () => {
    if (!currentLead || !nextCursor || isLoadingMoreTimeline) return;
    setIsLoadingMoreTimeline(true);
    try {
      const res = await getLeadTimeline(currentLead.id, nextCursor, 20);
      setTimelineItems((prev) => [...prev, ...(res.items || [])]);
      setNextCursor(res.next_cursor || null);
    } catch (err) {
      console.warn("Failed to load more timeline", err);
    } finally {
      setIsLoadingMoreTimeline(false);
    }
  };

  useEffect(() => {
    if (isOpen && currentLead && activeTab === "activity") {
      fetchTimeline(currentLead.id);
    }
  }, [isOpen, currentLead, activeTab, fetchTimeline]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !currentLead) return null;

  // Selected stage object
  const activeStageObject = stages.find((s) => s.id === (pendingStageId || selectedStageId));

  // Determine which stages to display in the dropdown:
  // Admin order, archived ones hidden UNLESS it is the lead's current stage
  const currentLeadStageId = currentLead.stage?.id ?? (currentLead as any)?.stage_id;
  const visibleStagesInDropdown = stages.filter(
    (s) => s.is_active || s.id === currentLeadStageId
  );

  // Handle stage dropdown change
  const handleStageSelect = (stageId: number) => {
    setStageError(null);
    const targetStage = stages.find((s) => s.id === stageId);
    if (!targetStage) return;

    setPendingStageId(stageId);

    // Check behaviors
    if (targetStage.behavior === "do_not_call") {
      setShowDncPrompt(true);
    } else {
      setShowDncPrompt(false);
    }

    if (targetStage.behavior === "followup") {
      // Pre-fill tomorrow 10:00 AM IST
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      setFollowupTimeInput(toISTInputString(tomorrow));
    } else {
      setFollowupTimeInput("");
    }

    setStageRemarkInput("");
  };

  // Submit stage update
  const handleApplyStage = async () => {
    const stageId = pendingStageId || selectedStageId;
    if (!stageId) return;

    const targetStage = stages.find((s) => s.id === stageId);
    if (!targetStage) return;

    // Validation
    if (targetStage.requires_remark && !stageRemarkInput.trim()) {
      setStageError("A remark note is required when setting this stage.");
      return;
    }

    if (targetStage.behavior === "followup") {
      if (!followupTimeInput) {
        setStageError("Follow-up date and time is required.");
        return;
      }
      if (!isISTFuture(followupTimeInput)) {
        setStageError("Follow-up time must be in the future (Indian Standard Time).");
        return;
      }
    }

    setIsApplyingStage(true);
    setStageError(null);

    try {
      const followupISO = followupTimeInput ? fromISTInputStringToISO(followupTimeInput) : undefined;
      const res = await updateLeadStageStatus(currentLead.id, {
        stage_id: stageId,
        remark: stageRemarkInput.trim() || undefined,
        followup_at: followupISO ?? undefined,
      });

      const updatedLead: AdminCampaignLeadItem = {
        ...currentLead,
        ...res.lead,
        stage: {
          id: targetStage.id,
          name: targetStage.name,
          color: targetStage.color,
          behavior: targetStage.behavior,
        },
        dialer_blocked: res.applied.dialer_blocked,
      };

      setCurrentLead(updatedLead);
      setSelectedStageId(stageId);
      setPendingStageId(null);
      setShowDncPrompt(false);
      setFollowupTimeInput("");
      setStageRemarkInput("");

      if (onLeadUpdated) {
        onLeadUpdated(updatedLead);
      }
      addToast(`Lead stage updated to "${targetStage.name}".`, "success");

      // Refetch timeline if active
      if (activeTab === "activity") {
        fetchTimeline(currentLead.id);
      }
    } catch (err: any) {
      setStageError(getCrmErrorMessage(err?.code, err?.message || "Failed to update lead stage."));
    } finally {
      setIsApplyingStage(false);
    }
  };

  // Tag Operations
  const handleAddTag = async (tagOrName: { tag_id?: number; name?: string }) => {
    setIsTagLoading(true);
    setTagError(null);
    try {
      const res = await addLeadTag(currentLead.id, tagOrName);
      if (res.tag) {
        const newTag = res.tag;
        const currentTags = currentLead.tags || [];
        if (!currentTags.some((t) => t.id === newTag.id)) {
          const updatedTags = [...currentTags, { id: newTag.id, name: newTag.name, color: newTag.color }];
          const updatedLead = { ...currentLead, tags: updatedTags };
          setCurrentLead(updatedLead);
          if (onLeadUpdated) onLeadUpdated(updatedLead);
        }
      }
      setTagInputText("");
      setIsTagDropdownOpen(false);
      addToast("Tag added to lead.", "success");
    } catch (err: any) {
      setTagError(getCrmErrorMessage(err?.code, err?.message || "Failed to add tag."));
    } finally {
      setIsTagLoading(false);
    }
  };

  const handleRemoveTag = async (tagId: number) => {
    try {
      await removeLeadTag(currentLead.id, tagId);
      const updatedTags = (currentLead.tags || []).filter((t) => t.id !== tagId);
      const updatedLead = { ...currentLead, tags: updatedTags };
      setCurrentLead(updatedLead);
      if (onLeadUpdated) onLeadUpdated(updatedLead);
      addToast("Tag removed.", "success");
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, "Failed to remove tag."), "error");
    }
  };

  // Add Remark
  const handleAddRemark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRemarkText.trim()) return;

    setIsPostingRemark(true);
    setRemarkError(null);

    try {
      await addLeadRemark(currentLead.id, newRemarkText.trim());
      setNewRemarkText("");
      addToast("Remark added.", "success");
      fetchTimeline(currentLead.id);
    } catch (err: any) {
      setRemarkError(getCrmErrorMessage(err?.code, "Failed to add remark."));
    } finally {
      setIsPostingRemark(false);
    }
  };

  // Hide Remark
  const handleConfirmHideRemark = async () => {
    if (!remarkToHide) return;
    setIsHidingRemark(true);
    try {
      const numId = Number(String(remarkToHide).replace(/\D/g, "")) || Number(remarkToHide);
      await hideLeadRemark(numId);
      addToast("Remark hidden from caller view.", "success");
      setRemarkToHide(null);
      fetchTimeline(currentLead.id);
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, "Failed to hide remark."), "error");
    } finally {
      setIsHidingRemark(false);
    }
  };

  const copyPhoneNumber = () => {
    if (currentLead.phone) {
      navigator.clipboard.writeText(currentLead.phone);
      setHasCopiedPhone(true);
      setTimeout(() => setHasCopiedPhone(false), 2000);
    }
  };

  const leadFullName =
    `${currentLead.first_name || ""} ${currentLead.last_name || ""}`.trim() || currentLead.phone;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-2xl bg-[#080E1E] border-l border-slate-800 h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Top Header */}
        <div className="p-5 sm:p-6 border-b border-slate-800 bg-[#0B1324]/90 flex items-start justify-between shrink-0">
          <div className="flex items-start space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1D68FE] to-[#0E3EAF] flex items-center justify-center shadow-lg shadow-blue-500/20 text-white font-bold text-lg shrink-0">
              {currentLead.first_name ? currentLead.first_name.charAt(0).toUpperCase() : "L"}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  {leadFullName}
                </h2>
                {currentLead.dialer_blocked && (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/25">
                    <PhoneOff className="w-2.5 h-2.5" />
                    <span>Dialer Blocked</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                <button
                  type="button"
                  onClick={copyPhoneNumber}
                  className="flex items-center space-x-1 text-blue-400 hover:text-blue-300 font-mono transition cursor-pointer"
                  title="Copy Phone"
                >
                  <Phone className="w-3 h-3" />
                  <span>{currentLead.phone}</span>
                  {hasCopiedPhone ? (
                    <Check className="w-3 h-3 text-emerald-400 ml-0.5" />
                  ) : (
                    <Copy className="w-3 h-3 opacity-60 ml-0.5" />
                  )}
                </button>
                <span>&bull;</span>
                <span className="flex items-center space-x-1 text-slate-300">
                  <Layers className="w-3 h-3 text-slate-500" />
                  <span>{currentLead.campaign_name || `Campaign #${currentLead.campaign_id || "—"}`}</span>
                </span>
                <span>&bull;</span>
                <span className="flex items-center space-x-1 text-slate-300">
                  <UserCheck className="w-3 h-3 text-emerald-400" />
                  <span>{currentLead.assigned_user_name || "Unassigned"}</span>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CRM Action Strip: Stage Dropdown & Tags Editor */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-[#0B1324]/50 space-y-4 shrink-0">
          {/* Stage Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>CRM Lead Stage</span>
              </span>
              {currentLead.stage && (
                <span className="text-[11px] text-slate-400">
                  Behavior: <strong className="text-slate-200">{BEHAVIOR_LABEL_MAP[currentLead.stage.behavior]}</strong>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div ref={stageDropRef} className="relative flex-1">
                <button
                  type="button"
                  disabled={!canManageLeads || isApplyingStage}
                  onClick={() => setStageDropOpen((o) => !o)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#080E1E] border border-slate-700/80 text-xs text-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span className={(pendingStageId ?? selectedStageId) ? "text-white" : "text-slate-400"}>
                    {(() => {
                      const id = pendingStageId ?? selectedStageId;
                      if (!id) return "Select a lead stage...";
                      const s = visibleStagesInDropdown.find((s) => s.id === id);
                      if (!s) return "Select a lead stage...";
                      return `${s.name}${!s.is_active ? " (Archived)" : ""}${s.is_default ? " • Default" : ""}`;
                    })()}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${stageDropOpen ? "rotate-180" : ""}`} />
                </button>
                {stageDropOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-[#080E1E] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden max-h-52 overflow-y-auto">
                    {visibleStagesInDropdown.map((s) => {
                      const activeId = pendingStageId ?? selectedStageId;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => { handleStageSelect(s.id); setStageDropOpen(false); }}
                          className={`w-full flex items-center justify-between px-3.5 py-2 text-xs cursor-pointer transition-colors ${activeId === s.id ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                        >
                          <span>{s.name}{!s.is_active ? " (Archived)" : ""}{s.is_default ? " • Default" : ""}</span>
                          {activeId === s.id && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {pendingStageId && pendingStageId !== selectedStageId && (
                <button
                  type="button"
                  disabled={isApplyingStage}
                  onClick={handleApplyStage}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isApplyingStage && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>Save Stage</span>
                </button>
              )}
            </div>

            {/* Stage Inline Error */}
            {stageError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center space-x-2">
                <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>{stageError}</span>
              </div>
            )}

            {/* Behavior: Follow-up Date Time Picker */}
            {activeStageObject?.behavior === "followup" && pendingStageId && (
              <div className="p-3 rounded-xl bg-[#080E1E] border border-blue-500/30 space-y-2 animate-in fade-in duration-150">
                <label className="text-[11px] font-semibold text-blue-300 block flex items-center space-x-1.5">
                  <Calendar className="w-3 h-3 text-blue-400" />
                  <span>Callback Follow-up Time (IST +05:30) *</span>
                </label>
                <input
                  type="datetime-local"
                  value={followupTimeInput}
                  min={toISTInputString(new Date())}
                  onChange={(e) => setFollowupTimeInput(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0B1324] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500"
                />
                <span className="text-[10px] text-slate-400 block">
                  Caller will receive an automated callback reminder at this scheduled IST time.
                </span>
              </div>
            )}

            {/* Behavior: Do Not Call Confirmation */}
            {showDncPrompt && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 space-y-1 animate-in fade-in duration-150">
                <strong className="block text-rose-200">Warning: Mark as Do Not Call</strong>
                <span>
                  Selecting this stage will permanently block the dialer from placing calls to this lead and flag it as DNC across campaigns.
                </span>
              </div>
            )}

            {/* Behavior: Requires Remark Note Box */}
            {activeStageObject?.requires_remark && pendingStageId && (
              <div className="p-3 rounded-xl bg-[#080E1E] border border-purple-500/30 space-y-1.5 animate-in fade-in duration-150">
                <label className="text-[11px] font-semibold text-purple-300 block flex items-center space-x-1.5">
                  <MessageSquare className="w-3 h-3 text-purple-400" />
                  <span>Mandatory Wrap-Up Remark *</span>
                </label>
                <textarea
                  rows={2}
                  value={stageRemarkInput}
                  onChange={(e) => setStageRemarkInput(e.target.value)}
                  placeholder="Explain why this stage was selected..."
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0B1324] border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            )}
          </div>

          {/* Tags Editor */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
              <TagIcon className="w-3.5 h-3.5 text-purple-400" />
              <span>Lead Tags</span>
            </span>

            {/* Current Tags Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(currentLead.tags || []).map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
                  style={{
                    backgroundColor: `${t.color || "#8B5CF6"}15`,
                    borderColor: `${t.color || "#8B5CF6"}40`,
                    color: t.color || "#C4B5FD",
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: t.color || "#8B5CF6" }}
                  />
                  <span>{t.name}</span>
                  {canManageLeads && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t.id)}
                      className="hover:opacity-75 p-0.5 rounded cursor-pointer"
                      title="Remove tag"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}

              {/* Add Tag Dropdown / Input */}
              {canManageLeads && (
                <div ref={tagDropRef} className="relative">
                  <div className="flex items-center space-x-1 bg-[#080E1E] border border-slate-700 rounded-full px-2.5 py-0.5">
                    <Plus className="w-3 h-3 text-slate-400" />
                    <input
                      type="text"
                      value={tagInputText}
                      placeholder="Add tag..."
                      onFocus={() => setIsTagDropdownOpen(true)}
                      onChange={(e) => {
                        setTagInputText(e.target.value);
                        setIsTagDropdownOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && tagInputText.trim()) {
                          e.preventDefault();
                          handleAddTag({ name: tagInputText.trim() });
                        }
                      }}
                      className="bg-transparent text-xs text-white placeholder-slate-500 w-20 focus:w-28 focus:outline-none transition-all"
                    />
                  </div>

                  {/* Suggestions Popover */}
                  {isTagDropdownOpen && (
                    <div className="absolute left-0 top-full mt-1.5 w-48 bg-[#0B1324] border border-slate-700 rounded-xl shadow-2xl py-1 z-30 max-h-48 overflow-y-auto">
                      {allOrgTags
                        .filter(
                          (t) =>
                            !currentLead.tags?.some((ct) => ct.id === t.id) &&
                            (!tagInputText || t.name.toLowerCase().includes(tagInputText.toLowerCase()))
                        )
                        .map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleAddTag({ tag_id: t.id })}
                            className="w-full px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center space-x-2 cursor-pointer"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: t.color || "#8B5CF6" }}
                            />
                            <span className="truncate">{t.name}</span>
                          </button>
                        ))}

                      {tagInputText.trim() &&
                        !allOrgTags.some(
                          (t) => t.name.toLowerCase() === tagInputText.trim().toLowerCase()
                        ) && (
                          <button
                            type="button"
                            onClick={() => handleAddTag({ name: tagInputText.trim() })}
                            className="w-full px-3 py-1.5 text-left text-xs text-purple-400 hover:bg-purple-500/10 flex items-center space-x-1.5 border-t border-slate-800 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Create &ldquo;{tagInputText.trim()}&rdquo;</span>
                          </button>
                        )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Tag Inline Error */}
            {tagError && (
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300">
                {tagError}
              </div>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-800 bg-[#080E1E] px-6 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("details")}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === "details"
                ? "border-blue-500 text-white"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Lead Details
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center space-x-1.5 ${
              activeTab === "activity"
                ? "border-blue-500 text-white"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>Activity &amp; Remarks</span>
            {currentLead.remarks_count ? (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-800 text-slate-300">
                {currentLead.remarks_count}
              </span>
            ) : null}
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 text-xs">
          {activeTab === "details" ? (
            <div className="space-y-5">
              {/* Telephony Metrics */}
              <div className="bg-[#0B1324] border border-slate-800 rounded-2xl p-4 space-y-3">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Telephony &amp; Call Summary
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] text-slate-500 block uppercase">Attempts</span>
                    <span className="text-base font-bold text-white font-mono mt-0.5 block">
                      {currentLead.attempt_count ?? 0}
                    </span>
                  </div>
                  <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] text-slate-500 block uppercase">Outcome</span>
                    <span className="text-xs font-semibold text-slate-200 capitalize mt-1 block">
                      {currentLead.last_call_outcome || "—"}
                    </span>
                  </div>
                  <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] text-slate-500 block uppercase">Sub-Reason</span>
                    <span className="text-xs font-semibold text-slate-200 capitalize mt-1 block truncate">
                      {currentLead.last_call_sub_reason || "—"}
                    </span>
                  </div>
                  <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl p-3">
                    <span className="text-[10px] text-slate-500 block uppercase">Cooldown</span>
                    <span className="text-xs font-semibold text-amber-400 font-mono mt-1 block truncate">
                      {currentLead.retry_after ? formatISTDateTime(currentLead.retry_after) : "None"}
                    </span>
                  </div>
                </div>

                {currentLead.last_called_at && (
                  <div className="text-[11px] text-slate-400 pt-1 flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      Last called: <strong className="text-slate-200">{formatISTDateTime(currentLead.last_called_at)}</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Dynamic Campaign Custom Columns */}
              <div className="bg-[#0B1324] border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <h4 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Dynamic Campaign Fields</span>
                  </h4>
                  <span className="text-[10px] text-cyan-400 font-mono bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded-full">
                    {customFieldsSchema.length} defined fields
                  </span>
                </div>

                {(() => {
                  const dynamicEntries: {
                    key: string;
                    label: string;
                    val: any;
                    isVisibleToAgent: boolean;
                  }[] = [];
                  const seenKeys = new Set<string>();

                  // Defined schema fields
                  customFieldsSchema.forEach((sf) => {
                    const normKey = sf.field_key.toLowerCase().replace(/[\s-]+/g, "_");
                    seenKeys.add(sf.field_key);
                    seenKeys.add(normKey);
                    const val =
                      currentLead.custom_data?.[sf.field_key] ??
                      currentLead.custom_data?.[normKey] ??
                      (currentLead as any)[sf.field_key] ??
                      "—";
                    dynamicEntries.push({
                      key: sf.field_key,
                      label: sf.label,
                      val,
                      isVisibleToAgent: sf.is_visible_to_agent,
                    });
                  });

                  // Extra unmapped custom fields
                  if (currentLead.custom_data) {
                    Object.entries(currentLead.custom_data).forEach(([key, val]) => {
                      const normKey = key.toLowerCase().replace(/[\s-]+/g, "_");
                      if (!seenKeys.has(key) && !seenKeys.has(normKey)) {
                        seenKeys.add(key);
                        dynamicEntries.push({
                          key,
                          label: key.replace(/_/g, " "),
                          val,
                          isVisibleToAgent: true,
                        });
                      }
                    });
                  }

                  if (dynamicEntries.length === 0) {
                    return (
                      <div className="p-4 rounded-xl bg-[#080E1E] text-slate-500 text-center text-xs italic">
                        No dynamic campaign fields found for this lead.
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {dynamicEntries.map((entry) => (
                        <div
                          key={entry.key}
                          className="p-3 rounded-xl bg-[#080E1E] border border-slate-800/80 flex flex-col justify-between space-y-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold text-slate-400 capitalize truncate">
                              {entry.label}
                            </span>
                            {!entry.isVisibleToAgent && (
                              <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                                <EyeOff className="w-2.5 h-2.5" />
                                <span>Hidden from callers</span>
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-medium text-slate-200 break-words font-mono">
                            {typeof entry.val === "object" ? JSON.stringify(entry.val) : String(entry.val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            /* Activity & Remarks Tab */
            <div className="space-y-5">
              {/* Add Remark Form */}
              {canManageLeads && (
                <form
                  onSubmit={handleAddRemark}
                  className="bg-[#0B1324] border border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <label className="text-xs font-semibold text-slate-300 block flex items-center space-x-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-400" />
                    <span>Add New Remark</span>
                  </label>
                  <textarea
                    rows={2}
                    value={newRemarkText}
                    onChange={(e) => setNewRemarkText(e.target.value)}
                    placeholder="Enter call notes, updates, or customer remarks..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#080E1E] border border-slate-800 focus:border-blue-500 text-xs text-white placeholder-slate-500 focus:outline-none"
                  />
                  {remarkError && (
                    <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                      {remarkError}
                    </div>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isPostingRemark || !newRemarkText.trim()}
                      className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center space-x-1.5 transition disabled:opacity-50 cursor-pointer"
                    >
                      {isPostingRemark ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Post Remark</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Timeline List */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Timeline Activity
                </h4>

                {isLoadingTimeline ? (
                  <div className="space-y-2 py-4">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-16 rounded-xl bg-slate-850 border border-slate-800 animate-pulse"
                      />
                    ))}
                  </div>
                ) : timelineItems.length === 0 ? (
                  <div className="p-8 text-center bg-[#0B1324] border border-slate-800 rounded-2xl text-slate-500 text-xs">
                    No activity recorded yet for this lead.
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-1 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                    {timelineItems.map((item) => {
                      if (item.type === "remark") {
                        return (
                          <div
                            key={item.id}
                            className={`relative bg-[#0B1324] border rounded-2xl p-3.5 space-y-1.5 transition ${
                              item.hidden
                                ? "border-slate-800/40 bg-slate-900/40 opacity-50"
                                : "border-slate-800"
                            }`}
                          >
                            {/* Dot on timeline */}
                            <div className="absolute -left-6 top-4 w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-[#080E1E]" />

                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <span className="font-semibold text-white text-xs">
                                  {item.author?.name || "Agent"}
                                </span>
                                {item.stage_at_time && (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-slate-300">
                                    {item.stage_at_time}
                                  </span>
                                )}
                                {item.hidden && (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 font-semibold">
                                    Hidden
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500">
                                {formatISTDateTime(item.created_at)}
                              </span>
                            </div>

                            <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                              {item.body}
                            </p>

                            {!item.hidden && canManageLeads && (
                              <div className="flex justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() => setRemarkToHide(item.id)}
                                  className="text-[10px] text-slate-500 hover:text-slate-300 transition flex items-center space-x-1 cursor-pointer"
                                  title="Hide remark from callers"
                                >
                                  <HideIcon className="w-2.5 h-2.5" />
                                  <span>Hide from callers</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      } else if (item.type === "call") {
                        const isConnected = item.category === "connected";
                        const outcomeLabel = (item.sub_reason || item.category || "Call Attempt")
                          .replace(/_/g, " ")
                          .replace(/\b\w/g, (c) => c.toUpperCase());
                        return (
                          <div
                            key={item.id}
                            className="relative bg-[#0B1324] border border-slate-800 rounded-2xl p-3.5 space-y-1.5"
                          >
                            <div
                              className={`absolute -left-6 top-4 w-2.5 h-2.5 rounded-full ring-4 ring-[#080E1E] ${
                                isConnected ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                            />
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-1.5">
                                <Phone className={`w-3.5 h-3.5 ${isConnected ? "text-emerald-400" : "text-amber-400"}`} />
                                <span className={`font-semibold text-xs ${isConnected ? "text-emerald-300" : "text-amber-300"}`}>
                                  Call Attempt
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 capitalize border border-slate-700/60">
                                  {outcomeLabel}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-500">
                                {formatISTDateTime(item.called_at)}
                              </span>
                            </div>

                            <div className="flex items-center space-x-3 text-xs text-slate-300">
                              <span>
                                Duration:{" "}
                                <strong className="font-mono text-white">
                                  {item.duration_seconds ? `${item.duration_seconds}s` : "0s"}
                                </strong>
                              </span>
                              {item.disposition && (
                                <span className="text-[11px] text-purple-300 bg-purple-500/15 border border-purple-500/25 px-2 py-0.5 rounded">
                                  {item.disposition}
                                </span>
                              )}
                            </div>

                            {item.notes && (
                              <p className="text-xs text-slate-300 leading-relaxed italic">
                                {item.notes}
                              </p>
                            )}

                            <div className="text-[10px] text-slate-500 pt-0.5">
                              Caller: {item.caller_name}
                            </div>
                          </div>
                        );
                      } else {
                        // type: stage_change
                        return (
                          <div
                            key={item.id}
                            className="relative bg-[#0B1324] border border-slate-800 rounded-2xl p-3.5 space-y-1"
                          >
                            <div className="absolute -left-6 top-4 w-2.5 h-2.5 rounded-full bg-purple-500 ring-4 ring-[#080E1E]" />
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-purple-300 text-xs">
                                Stage Changed
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {formatISTDateTime(item.changed_at)}
                              </span>
                            </div>

                            <div className="text-xs text-slate-300 flex items-center space-x-1.5">
                              {item.from_stage && (
                                <>
                                  <span className="text-slate-400">{item.from_stage}</span>
                                  <span>&rarr;</span>
                                </>
                              )}
                              <span className="font-semibold text-white">{item.to_stage}</span>
                            </div>

                            <div className="flex items-center space-x-2 text-[10px] text-slate-500 pt-1">
                              <span>By {item.changed_by}</span>
                              {item.followup_at && (
                                <>
                                  <span>&bull;</span>
                                  <span className="text-blue-400">
                                    Follow-up scheduled: {formatISTDateTime(item.followup_at)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      }
                    })}

                    {nextCursor && (
                      <div className="pt-2 text-center">
                        <button
                          type="button"
                          disabled={isLoadingMoreTimeline}
                          onClick={loadMoreTimeline}
                          className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
                        >
                          {isLoadingMoreTimeline ? "Loading more..." : "Load Older Activities"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Hiding Remark */}
      {remarkToHide && (
        <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <HideIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Hide Remark?</h3>
                <p className="text-xs text-slate-400 mt-1">
                  This remark will be hidden from telecaller interfaces and only visible to administrators in dimmed view.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setRemarkToHide(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isHidingRemark}
                onClick={handleConfirmHideRemark}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                {isHidingRemark && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Hide Remark</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
