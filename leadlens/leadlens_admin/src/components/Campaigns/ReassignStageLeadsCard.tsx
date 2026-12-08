"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Users,
  UserCheck,
  UserMinus,
  ArrowRightLeft,
  ArrowRight,
  X,
  Check,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Sparkles,
  Search,
  Filter,
  Layers,
  ChevronDown,
  Info,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import { reassignCampaignStageLeads, getCampaignAgents, getLeadStages } from "@/lib/api";
import {
  CampaignReassignStageLeadsRequest,
  CampaignReassignStageLeadsResponse,
  LeadStageItem,
} from "@/types/api";

export interface ReassignAgentOption {
  id: number;
  name: string;
  email?: string | null;
  designation?: string | null;
}

interface ReassignStageLeadsCardProps {
  campaignId: number;
  campaignName: string;
  stageId: number | string | null;
  stageName: string;
  stageColor?: string;
  stageCount?: number;
  initialFromUserId?: number | null;
  allStages?: LeadStageItem[];
  fallbackAgents?: ReassignAgentOption[];
  onSuccess: (res: CampaignReassignStageLeadsResponse) => void;
  onClose: () => void;
}

export function ReassignStageLeadsCard({
  campaignId,
  campaignName,
  stageId,
  stageName,
  stageColor = "#3B82F6",
  stageCount = 0,
  initialFromUserId = null,
  allStages = [],
  fallbackAgents = [],
  onSuccess,
  onClose,
}: ReassignStageLeadsCardProps) {
  // Mode: "single" vs "multi"
  const [distributionMode, setDistributionMode] = useState<"single" | "multi">("single");

  // Form Fields from API Request Body
  const [fromUserId, setFromUserId] = useState<number | null>(initialFromUserId);
  const [toUserId, setToUserId] = useState<number | null>(null);
  const [toUserIds, setToUserIds] = useState<number[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<number | null>(
    typeof stageId === "number" ? stageId : null
  );
  const [targetStageId, setTargetStageId] = useState<number | null>(null);
  const [loadedStages, setLoadedStages] = useState<LeadStageItem[]>(allStages);
  const [limit, setLimit] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [releaseReservations, setReleaseReservations] = useState<boolean>(true);

  // Agent Search in Multi-Select
  const [agentSearch, setAgentSearch] = useState<string>("");

  // Campaign Agents Loaded from Backend
  const [campaignAgents, setCampaignAgents] = useState<ReassignAgentOption[]>(fallbackAgents);
  const [isLoadingAgents, setIsLoadingAgents] = useState<boolean>(false);

  // Submission & Response States
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<CampaignReassignStageLeadsResponse | null>(null);

  // Sync initialFromUserId when changed from parent
  useEffect(() => {
    if (initialFromUserId !== undefined) {
      setFromUserId(initialFromUserId);
    }
  }, [initialFromUserId]);

  // Sync stageId when changed
  useEffect(() => {
    if (typeof stageId === "number") {
      setSelectedStageId(stageId);
    }
  }, [stageId]);

  // Sync stages or fetch from API if not provided by parent
  useEffect(() => {
    if (allStages && allStages.length > 0) {
      setLoadedStages(allStages);
    } else {
      getLeadStages(true)
        .then((res) => {
          const raw = Array.isArray(res) ? res : (res.items || (res as any).data || []);
          if (Array.isArray(raw) && raw.length > 0) {
            setLoadedStages(raw);
          }
        })
        .catch((e) => console.warn("Could not load lead stages in card:", e));
    }
  }, [allStages]);

  const availableStagesList = useMemo(() => {
    if (loadedStages && loadedStages.length > 0) return loadedStages;
    if (allStages && allStages.length > 0) return allStages;
    if (typeof stageId === "number") {
      return [{ id: stageId, name: stageName, color: stageColor } as LeadStageItem];
    }
    return [];
  }, [loadedStages, allStages, stageId, stageName, stageColor]);

  const effectiveSourceStageId = useMemo(() => {
    if (typeof stageId === "number" && !isNaN(stageId) && stageId > 0) return stageId;
    if (typeof selectedStageId === "number" && !isNaN(selectedStageId) && selectedStageId > 0) return selectedStageId;
    return null;
  }, [stageId, selectedStageId]);

  const sourceStageName = useMemo(() => {
    const found = availableStagesList.find((s) => s.id === effectiveSourceStageId);
    return found ? found.name : stageName;
  }, [availableStagesList, effectiveSourceStageId, stageName]);

  const targetStageName = useMemo(() => {
    if (!targetStageId) return sourceStageName;
    const found = availableStagesList.find((s) => s.id === targetStageId);
    return found ? found.name : `Stage #${targetStageId}`;
  }, [availableStagesList, targetStageId, sourceStageName]);

  // Load campaign agents from GET /api/v1/admin/campaigns/{id}/agents
  useEffect(() => {
    let isMounted = true;
    async function loadAgents() {
      if (!campaignId) return;
      setIsLoadingAgents(true);
      try {
        const res = await getCampaignAgents(campaignId);
        if (isMounted && Array.isArray(res) && res.length > 0) {
          const mapped: ReassignAgentOption[] = res.map((a: any) => ({
            id: a.user_id || a.id,
            name: a.full_name || a.name || `Agent #${a.user_id || a.id}`,
            email: a.email || null,
            designation: a.designation || null,
          }));
          setCampaignAgents(mapped);
        } else if (isMounted && fallbackAgents.length > 0) {
          setCampaignAgents(fallbackAgents);
        }
      } catch (err) {
        console.warn("Could not load campaign agents, using fallback agents", err);
        if (isMounted && fallbackAgents.length > 0) {
          setCampaignAgents(fallbackAgents);
        }
      } finally {
        if (isMounted) setIsLoadingAgents(false);
      }
    }
    loadAgents();
    return () => {
      isMounted = false;
    };
  }, [campaignId]);

  // Filter available target agents (excluding from_user_id for single-target mode)
  const eligibleTargetAgents = useMemo(() => {
    return campaignAgents.filter((a) => {
      if (!agentSearch.trim()) return true;
      const q = agentSearch.toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        (a.email && a.email.toLowerCase().includes(q)) ||
        (a.designation && a.designation.toLowerCase().includes(q)) ||
        String(a.id).includes(q)
      );
    });
  }, [campaignAgents, agentSearch]);

  // Auto-pick first available target if not yet set
  useEffect(() => {
    if (distributionMode === "single" && toUserId === null && eligibleTargetAgents.length > 0) {
      const candidate = eligibleTargetAgents.find((a) => a.id !== fromUserId);
      if (candidate) {
        setToUserId(candidate.id);
      }
    }
  }, [distributionMode, toUserId, fromUserId, eligibleTargetAgents]);

  // Multi-select toggle helper
  const toggleTargetUserId = (userId: number) => {
    setToUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const selectAllEligible = () => {
    const ids = eligibleTargetAgents
      .filter((a) => a.id !== fromUserId)
      .map((a) => a.id);
    setToUserIds(ids);
  };

  const clearSelectedTargets = () => {
    setToUserIds([]);
  };

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    if (distributionMode === "single") {
      if (!toUserId) {
        setErrorMessage("Please select a target employee to receive the reassigned leads.");
        return;
      }
      if (fromUserId !== null && toUserId === fromUserId) {
        setErrorMessage("Target employee cannot be the exact same as the source employee.");
        return;
      }
    } else {
      if (toUserIds.length === 0) {
        setErrorMessage("Please select at least one target employee for round-robin distribution.");
        return;
      }
    }

    const parsedLimit = limit.trim() ? parseInt(limit.trim(), 10) : null;
    if (parsedLimit !== null && (isNaN(parsedLimit) || parsedLimit <= 0)) {
      setErrorMessage("Please enter a valid positive number for lead limit.");
      return;
    }

    const rawStageId =
      effectiveSourceStageId ||
      (typeof stageId === "number" && !isNaN(stageId) && stageId > 0
        ? stageId
        : typeof selectedStageId === "number" && !isNaN(selectedStageId) && selectedStageId > 0
        ? selectedStageId
        : null);

    if (!rawStageId) {
      setErrorMessage("A valid source pipeline stage must be selected. Leads cannot be reassigned without a source stage.");
      return;
    }

    if (
      distributionMode === "single" &&
      fromUserId !== null &&
      toUserId === fromUserId &&
      (!targetStageId || targetStageId === rawStageId)
    ) {
      setErrorMessage("Target employee cannot be the exact same as source employee unless moving leads to a different destination stage.");
      return;
    }

    if (stageCount === 0 && fromUserId === null) {
      setErrorMessage(`The "${sourceStageName}" stage currently has 0 leads. There are no leads available to reassign.`);
      return;
    }

    const payload: CampaignReassignStageLeadsRequest = {
      from_user_id: fromUserId ?? null,
      to_user_id: distributionMode === "single" ? toUserId : null,
      to_user_ids: distributionMode === "multi" ? toUserIds : null,
      stage_id: rawStageId,
      target_stage_id: targetStageId ?? null,
      status: statusFilter.trim() || null,
      limit: parsedLimit,
      release_reservations: releaseReservations,
    };

    setIsSubmitting(true);
    try {
      const response = await reassignCampaignStageLeads(campaignId, payload);
      setSuccessResult(response);
      onSuccess(response);
    } catch (err: any) {
      console.error("Reassign leads error:", err);
      const detail =
        (typeof err?.detail === "string" && err.detail) ||
        (typeof err?.message === "string" && err.message) ||
        err?.response?.data?.detail ||
        err?.data?.detail ||
        "Failed to reassign stage leads. Please verify user permissions and try again.";
      setErrorMessage(detail);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#080E1E] border-2 border-blue-500/40 rounded-2xl p-4 sm:p-5 shadow-xl transition-all animate-in fade-in zoom-in-95 space-y-4">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
            <ArrowRightLeft className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <h3 className="text-sm font-bold text-white tracking-wide">
                Reassign Stage Leads
              </h3>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center space-x-1"
                style={{
                  backgroundColor: `${stageColor}20`,
                  color: stageColor,
                  border: `1px solid ${stageColor}40`,
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: stageColor }} />
                <span>{stageName}</span>
                {stageCount > 0 && <span className="opacity-80">({stageCount})</span>}
              </span>
              <span className="text-xs text-slate-500 font-mono">
                Campaign: {campaignName} (#{campaignId})
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Reassign leads from this pipeline stage to other employee(s) in this campaign while keeping their stage intact.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="self-end sm:self-center p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          title="Close card"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Success Notification Banner */}
      {successResult ? (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
          <div className="flex items-start space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-xs">
              <div className="font-semibold text-emerald-300 text-sm">
                Leads Successfully Reassigned!
              </div>
              <p className="text-slate-300 mt-0.5">{successResult.message}</p>
              <div className="mt-2 flex items-center space-x-2 text-[11px] text-slate-400 font-mono flex-wrap gap-y-1">
                <span>Total Reassigned: <strong className="text-emerald-400">{successResult.reassigned_count}</strong></span>
                <span>•</span>
                <span>From: {successResult.from_user_name || "All / Unassigned"}</span>
                <span>•</span>
                <span>
                  Stage:{" "}
                  {successResult.target_stage_name && successResult.target_stage_name !== stageName ? (
                    <>
                      <span className="text-slate-300">{stageName}</span> &rarr;{" "}
                      <strong className="text-emerald-300">{successResult.target_stage_name}</strong>
                    </>
                  ) : (
                    <>
                      <strong className="text-emerald-300">{stageName}</strong> (Preserved)
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Breakdown per target user if distributed */}
          {successResult.target_users && successResult.target_users.length > 1 && (
            <div className="mt-2 pt-2 border-t border-emerald-500/20 text-xs">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                Distribution Breakdown:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {successResult.target_users.map((u) => (
                  <div
                    key={u.user_id}
                    className="bg-[#050C1A] border border-emerald-500/20 rounded-lg p-2 flex items-center justify-between"
                  >
                    <span className="text-slate-200 truncate pr-2 font-medium">{u.full_name}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono font-bold text-[11px]">
                      +{u.leads_assigned_count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
            >
              Done & Close
            </button>
          </div>
        </div>
      ) : (
        /* Form Inputs */
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start space-x-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1">{errorMessage}</div>
            </div>
          )}

          {/* Empty Stage Warning Notice */}
          {stageCount === 0 && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-2.5 text-xs text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-semibold block">Stage Currently Has 0 Leads</span>
                <span className="text-[11px] text-amber-200/80">
                  {fromUserId
                    ? `The selected employee currently has 0 leads in "${stageName}". Choose another employee or switch to "Any / All Employees" if leads exist for other members.`
                    : `There are 0 leads in the "${stageName}" stage for this campaign. Reassignment cannot proceed until leads exist in this stage.`}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. FROM EMPLOYEE (SOURCE) */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-300 tracking-wider uppercase flex items-center justify-between">
                <span>1. FROM EMPLOYEE (SOURCE)</span>
                <span className="text-[10px] font-normal text-slate-500">e.g. Absent User</span>
              </label>
              <div className="relative">
                <select
                  value={fromUserId === null ? "" : String(fromUserId)}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setFromUserId(val);
                    if (val === toUserId) {
                      setToUserId(null);
                    }
                  }}
                  className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition shadow-inner cursor-pointer"
                >
                  <option value="">Any / All Employees in Stage (or Unassigned)</option>
                  {campaignAgents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.name} {agent.designation ? `(${agent.designation})` : ""} #{agent.id}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-slate-500">
                {fromUserId
                  ? `Reassigning leads currently assigned to this user in stage "${stageName}".`
                  : `Matches leads in stage "${stageName}" across all employees or unassigned pool.`}
              </p>
            </div>

            {/* 2. SOURCE PIPELINE STAGE */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-300 tracking-wider uppercase flex items-center justify-between">
                <span>2. SOURCE STAGE (CURRENT)</span>
                <span className="text-[10px] font-mono text-blue-400">Filter Leads In</span>
              </label>
              <div className="relative">
                <select
                  value={selectedStageId === null ? "" : String(selectedStageId)}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setSelectedStageId(val);
                  }}
                  className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition shadow-inner cursor-pointer"
                >
                  {availableStagesList.map((stg) => (
                    <option key={stg.id} value={stg.id}>
                      {stg.name} (Stage #{stg.id})
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-slate-500">
                Only leads currently in this stage will be selected for reassignment.
              </p>
            </div>
          </div>

          {/* DESTINATION STAGE (TARGET STAGE) SELECTOR & ROUTING VISUALIZER */}
          <div className="bg-[#050C1A] border-2 border-emerald-500/35 rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-slate-800/80 pb-2">
              <label className="block text-xs font-bold text-white tracking-wider uppercase flex items-center space-x-2">
                <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
                <span>DESTINATION PIPELINE STAGE (TARGET STAGE)</span>
              </label>
              <span className="text-[11px] text-emerald-400 font-semibold flex items-center space-x-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Move Leads Across Stages</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="space-y-1">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Select Target Stage:
                </span>
                <div className="relative">
                  <select
                    value={targetStageId === null ? "" : String(targetStageId)}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : null;
                      setTargetStageId(val);
                    }}
                    className="w-full bg-[#080E1E] border-2 border-emerald-500/50 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-400 transition shadow-inner cursor-pointer font-bold [color-scheme:dark]"
                  >
                    <option value="">Keep in Same Stage ({sourceStageName})</option>
                    {availableStagesList.map((stg) => (
                      <option key={stg.id} value={stg.id}>
                        Move to: {stg.name} (Stage #{stg.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Visual stage transition badge */}
              <div className="space-y-1">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Live Stage Routing:
                </span>
                <div className="flex items-center space-x-2 text-xs text-slate-200 bg-[#080E1E] border border-slate-800 rounded-xl px-3.5 py-2">
                  <span className="font-semibold text-blue-400 truncate max-w-[120px]">
                    {sourceStageName}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span
                    className={`font-bold truncate max-w-[140px] ${
                      targetStageId && targetStageId !== effectiveSourceStageId
                        ? "text-emerald-400"
                        : "text-slate-400 italic"
                    }`}
                  >
                    {targetStageId && targetStageId !== effectiveSourceStageId
                      ? `${targetStageName} (Stage #${targetStageId})`
                      : `Same Stage (${sourceStageName})`}
                  </span>
                </div>
              </div>
            </div>

            {targetStageId && targetStageId !== effectiveSourceStageId && (
              <p className="text-[11px] text-emerald-400 flex items-center space-x-1.5 pt-0.5 font-medium">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Leads will be shifted from <strong>{sourceStageName}</strong> into <strong>{targetStageName}</strong> (Stage #{targetStageId}) upon reassignment.
                </span>
              </p>
            )}
          </div>

          {/* 3. DISTRIBUTION MODE TOGGLE */}
          <div className="space-y-2 pt-1 border-t border-slate-800/60">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold text-slate-300 tracking-wider uppercase">
                3. TARGET EMPLOYEE(S) DISTRIBUTION
              </label>
              <div className="inline-flex rounded-lg p-0.5 bg-[#050C1A] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setDistributionMode("single")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer flex items-center space-x-1 ${distributionMode === "single"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-white"
                    }`}
                >
                  <Users className="w-3 h-3" />
                  <span>Single Employee</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDistributionMode("multi");
                    if (toUserIds.length === 0 && toUserId) {
                      setToUserIds([toUserId]);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer flex items-center space-x-1 ${distributionMode === "multi"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-white"
                    }`}
                >
                  <ArrowRightLeft className="w-3 h-3" />
                  <span>Split Round-Robin</span>
                </button>
              </div>
            </div>

            {/* Mode A: Single Target Employee */}
            {distributionMode === "single" ? (
              <div className="space-y-1.5">
                <div className="relative">
                  <select
                    value={toUserId === null ? "" : String(toUserId)}
                    onChange={(e) => setToUserId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 transition shadow-inner cursor-pointer"
                  >
                    <option value="" disabled>
                      Select an active employee in this campaign...
                    </option>
                    {eligibleTargetAgents.map((agent) => {
                      const isSameAsFrom = fromUserId !== null && agent.id === fromUserId;
                      return (
                        <option
                          key={agent.id}
                          value={agent.id}
                          disabled={isSameAsFrom}
                        >
                          {agent.name} {agent.designation ? `(${agent.designation})` : ""} #{agent.id}
                          {isSameAsFrom ? " [Current Source User]" : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>
                {fromUserId !== null && toUserId === fromUserId && (
                  <p className="text-[11px] text-amber-400 flex items-center space-x-1 mt-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Target employee cannot be the exact same as source employee.</span>
                  </p>
                )}
              </div>
            ) : (
              /* Mode B: Multi-Target Round-Robin Selection */
              <div className="bg-[#050C1A] border border-slate-800 rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search campaign agents..."
                      value={agentSearch}
                      onChange={(e) => setAgentSearch(e.target.value)}
                      className="w-full bg-[#080E1E] border border-slate-800 rounded-lg pl-7 pr-2.5 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="flex items-center space-x-1.5 shrink-0 text-[11px]">
                    <button
                      type="button"
                      onClick={selectAllEligible}
                      className="text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={clearSelectedTargets}
                      className="text-slate-400 hover:text-slate-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Agents List with Checkboxes */}
                <div className="max-h-36 overflow-y-auto divide-y divide-slate-800/40 pr-1 space-y-0.5">
                  {eligibleTargetAgents.length === 0 ? (
                    <div className="py-3 text-center text-xs text-slate-500">
                      No campaign agents found
                    </div>
                  ) : (
                    eligibleTargetAgents.map((agent) => {
                      const isSelected = toUserIds.includes(agent.id);
                      const isSource = fromUserId !== null && agent.id === fromUserId;
                      return (
                        <div
                          key={agent.id}
                          onClick={() => {
                            if (!isSource) toggleTargetUserId(agent.id);
                          }}
                          className={`flex items-center justify-between p-2 rounded-lg text-xs transition cursor-pointer ${isSelected
                            ? "bg-blue-600/15 text-blue-200 border border-blue-500/30"
                            : isSource
                            ? "opacity-50 cursor-not-allowed bg-slate-900/30 text-slate-500"
                            : "hover:bg-slate-800/50 text-slate-300"
                            }`}
                        >
                          <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={isSource}
                              onChange={() => { }} // Handled by parent div
                              className="rounded border-slate-700 text-blue-600 focus:ring-0 focus:ring-offset-0 bg-[#080E1E] cursor-pointer"
                            />
                            <div className="truncate">
                              <span className="font-medium text-white">{agent.name}</span>
                              {agent.designation && (
                                <span className="text-[10px] text-slate-400 ml-1.5">
                                  ({agent.designation})
                                </span>
                              )}
                              {isSource && (
                                <span className="text-[10px] text-amber-400 ml-1.5">
                                  [Source User]
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono shrink-0">
                            #{agent.id}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/60">
                  <span>
                    Selected: <strong className="text-white">{toUserIds.length}</strong> employees
                  </span>
                  {toUserIds.length > 0 && (
                    <span className="text-blue-400">
                      Leads will be split evenly across selected team members
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 4. OPTIONAL PARAMETERS (Limit, Status Filter, Release Reservations) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/60">
            {/* Reassign Limit */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                LEAD LIMIT (OPTIONAL)
              </label>
              <input
                type="number"
                min="1"
                placeholder="All matching leads"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
              <div className="flex items-center space-x-1 pt-0.5">
                {["10", "25", "50"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLimit(preset)}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 font-mono cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setLimit("")}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 font-mono cursor-pointer"
                >
                  All
                </button>
              </div>
            </div>

            {/* Status Filter */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                STATUS FILTER (OPTIONAL)
              </label>
              <input
                type="text"
                placeholder="e.g. assigned, busy"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
              <p className="text-[10px] text-slate-500">
                Filter by specific lead status or disposition.
              </p>
            </div>

            {/* Release Reservations Toggle */}
            <div className="space-y-1 sm:col-span-2 md:col-span-1">
              <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                DIALER LOCKS
              </label>
              <label className="flex items-start space-x-2 bg-[#050C1A] border border-slate-800 rounded-xl p-2.5 cursor-pointer hover:border-slate-700 transition">
                <input
                  type="checkbox"
                  checked={releaseReservations}
                  onChange={(e) => setReleaseReservations(e.target.checked)}
                  className="rounded border-slate-700 text-blue-600 focus:ring-0 focus:ring-offset-0 bg-[#080E1E] mt-0.5 cursor-pointer"
                />
                <div className="text-[11px] leading-snug">
                  <span className="font-semibold text-slate-200 block">Release Reservations</span>
                  <span className="text-[10px] text-slate-500">
                    Clears active locks so target can call immediately.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Form Action Buttons */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                (stageCount === 0 && fromUserId === null) ||
                (distributionMode === "single" ? !toUserId : toUserIds.length === 0)
              }
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center space-x-2 shadow-lg shadow-blue-500/20 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Reassigning Leads...</span>
                </>
              ) : stageCount === 0 && fromUserId === null ? (
                <>
                  <AlertCircle className="w-4 h-4" />
                  <span>No Leads in Stage to Reassign</span>
                </>
              ) : (
                <>
                  <ArrowRightLeft className="w-4 h-4" />
                  <span>
                    {distributionMode === "single"
                      ? "Reassign Leads to Target"
                      : `Distribute Across ${toUserIds.length} Employee(s)`}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

