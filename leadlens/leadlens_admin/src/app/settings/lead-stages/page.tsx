"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Layers,
  Plus,
  GripVertical,
  ChevronDown,
  ChevronUp,
  Archive,
  RotateCcw,
  Star,
  Check,
  AlertCircle,
  HelpCircle,
  X,
  Loader2,
  Trash2,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ShieldAlert,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell/AppShell";
import {
  LeadStageItem,
  LeadStageBehavior,
  CreateLeadStagePayload,
  UpdateLeadStagePayload,
} from "@/types/api";
import {
  getLeadStages,
  createLeadStage,
  updateLeadStage,
  reorderLeadStages,
  archiveLeadStage,
  restoreLeadStage,
  loadStandardLeadStages,
} from "@/lib/api";
import {
  STAGE_BEHAVIOR_OPTIONS,
  BEHAVIOR_LABEL_MAP,
  COLOR_PALETTE,
  getCrmErrorMessage,
  reorderArray,
} from "@/lib/lead-crm-utils";

export default function LeadStagesSettingsPage() {
  const { can, addToast } = useSession();
  const canManage = can("manage_lead_stages");

  const [stages, setStages] = useState<LeadStageItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Drawer state for Add/Edit
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [editingStage, setEditingStage] = useState<LeadStageItem | null>(null);
  const [formName, setFormName] = useState<string>("");
  const [formColor, setFormColor] = useState<string>(COLOR_PALETTE[0]);
  const [formBehavior, setFormBehavior] = useState<LeadStageBehavior>("none");
  const [formRequiresRemark, setFormRequiresRemark] = useState<boolean>(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Archive modal state
  const [stageToArchive, setStageToArchive] = useState<LeadStageItem | null>(null);
  const [moveToStageId, setMoveToStageId] = useState<number | null>(null);
  const [isArchiving, setIsArchiving] = useState<boolean>(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  // Load standard set modal state
  const [isStandardSetModalOpen, setIsStandardSetModalOpen] = useState<boolean>(false);
  const [isLoadingStandard, setIsLoadingStandard] = useState<boolean>(false);

  // Collapsed archived section toggle
  const [showArchived, setShowArchived] = useState<boolean>(false);

  // Drag-and-drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isReordering, setIsReordering] = useState<boolean>(false);

  // AbortController ref for in-flight requests
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchStages = useCallback(async () => {
    if (!canManage) return;
    setIsLoading(true);
    setFetchError(null);

    try {
      const res = await getLeadStages(true);
      // Sort items by sort_order ascending
      const rawList: LeadStageItem[] = Array.isArray(res)
        ? res
        : (res.items || (res as any).data || []);
      const sorted = rawList.slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      setStages(sorted);
    } catch (err: any) {
      const msg = getCrmErrorMessage(err?.code, err?.message || "Failed to load lead stages.");
      setFetchError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    fetchStages();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchStages]);

  const activeStages = stages.filter((s) => s.is_active);
  const archivedStages = stages.filter((s) => !s.is_active);

  // Open Drawer for Add
  const handleOpenAddDrawer = () => {
    setEditingStage(null);
    setFormName("");
    setFormColor(COLOR_PALETTE[0]);
    setFormBehavior("none");
    setFormRequiresRemark(false);
    setDrawerError(null);
    setIsDrawerOpen(true);
  };

  // Open Drawer for Edit
  const handleOpenEditDrawer = (stage: LeadStageItem) => {
    setEditingStage(stage);
    setFormName(stage.name);
    setFormColor(stage.color || COLOR_PALETTE[0]);
    setFormBehavior(stage.behavior || "none");
    setFormRequiresRemark(Boolean(stage.requires_remark));
    setDrawerError(null);
    setIsDrawerOpen(true);
  };

  // Save Stage (Create / Update)
  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setDrawerError("Stage name is required.");
      return;
    }

    setIsSaving(true);
    setDrawerError(null);

    try {
      if (editingStage) {
        const payload: UpdateLeadStagePayload = {
          name: formName.trim(),
          color: formColor,
          behavior: formBehavior,
          requires_remark: formRequiresRemark,
        };
        const updated = await updateLeadStage(editingStage.id, payload);
        setStages((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        addToast(`Lead stage "${updated.name}" updated successfully.`, "success");
      } else {
        const payload: CreateLeadStagePayload = {
          name: formName.trim(),
          color: formColor,
          behavior: formBehavior,
          requires_remark: formRequiresRemark,
        };
        const created = await createLeadStage(payload);
        setStages((prev) => [...prev, created]);
        addToast(`Lead stage "${created.name}" created.`, "success");
      }
      setIsDrawerOpen(false);
    } catch (err: any) {
      setDrawerError(getCrmErrorMessage(err?.code, err?.message || "Failed to save lead stage."));
    } finally {
      setIsSaving(false);
    }
  };

  // Set Default Stage
  const handleSetDefault = async (stage: LeadStageItem) => {
    if (stage.is_default) return;
    try {
      await updateLeadStage(stage.id, { is_default: true });
      setStages((prev) =>
        prev.map((s) => ({
          ...s,
          is_default: s.id === stage.id,
        }))
      );
      addToast(`"${stage.name}" is now the default stage.`, "success");
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, err?.message || "Failed to set default stage."), "error");
    }
  };

  // Drag and drop handlers
  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    const reordered = reorderArray(activeStages, draggedIndex, index);
    setDraggedIndex(index);
    // Optimistic local update
    setStages([...reordered, ...archivedStages]);
  };

  const handleDragEnd = async () => {
    if (draggedIndex === null) return;
    setDraggedIndex(null);
    await persistOrder(activeStages);
  };

  // Keyboard Reordering (Accessible Move Up / Down)
  const handleMove = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= activeStages.length) return;

    const previousStages = [...stages];
    const reordered = reorderArray(activeStages, index, targetIndex);
    setStages([...reordered, ...archivedStages]);

    await persistOrder(reordered, previousStages);
  };

  const persistOrder = async (reorderedActive: LeadStageItem[], rollbackState?: LeadStageItem[]) => {
    setIsReordering(true);
    const ids = reorderedActive.map((s) => s.id);
    try {
      await reorderLeadStages(ids);
      addToast("Stage order saved successfully.", "success");
    } catch (err: any) {
      if (rollbackState) {
        setStages(rollbackState);
      } else {
        fetchStages();
      }
      addToast("Failed to save new order. Rolling back.", "error");
    } finally {
      setIsReordering(false);
    }
  };

  // Archive stage
  const handleConfirmArchive = async () => {
    if (!stageToArchive) return;
    setIsArchiving(true);
    setArchiveError(null);

    try {
      await archiveLeadStage(stageToArchive.id, moveToStageId ?? undefined);
      addToast(`Stage "${stageToArchive.name}" archived.`, "success");
      setStageToArchive(null);
      setMoveToStageId(null);
      fetchStages();
    } catch (err: any) {
      setArchiveError(getCrmErrorMessage(err?.code, err?.message || "Failed to archive stage."));
    } finally {
      setIsArchiving(false);
    }
  };

  // Restore stage
  const handleRestoreStage = async (stage: LeadStageItem) => {
    try {
      await restoreLeadStage(stage.id);
      addToast(`Stage "${stage.name}" restored successfully.`, "success");
      fetchStages();
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, err?.message || "Failed to restore stage."), "error");
    }
  };

  // Load Standard Set
  const handleLoadStandardSet = async () => {
    setIsLoadingStandard(true);
    try {
      const res = await loadStandardLeadStages();
      addToast(`Standard lead stages loaded successfully (${res.count || 5} added).`, "success");
      setIsStandardSetModalOpen(false);
      fetchStages();
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, err?.message || "Failed to load standard stage set."), "error");
    } finally {
      setIsLoadingStandard(false);
    }
  };

  // Guard view
  if (!canManage) {
    return (
      <AppShell>
        <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Access Restricted</h2>
          <p className="text-sm text-slate-400 max-w-md">
            You don&apos;t have permission to manage lead stages. Please contact your organization administrator if you need access.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Lead Stages</h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Configure your CRM stages, dialer automation rules, and caller follow-up triggers.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsStandardSetModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Load Standard Set</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddDrawer}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-lg shadow-blue-500/20 transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Stage</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="space-y-3 py-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-16 rounded-2xl bg-slate-850 border border-slate-800/80 animate-pulse flex items-center px-4"
            />
          ))}
        </div>
      ) : fetchError ? (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h3 className="text-base font-semibold text-rose-200">Unable to load lead stages</h3>
          <p className="text-xs text-rose-300/80 max-w-md mx-auto">{fetchError}</p>
          <button
            type="button"
            onClick={fetchStages}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Retry Loading
          </button>
        </div>
      ) : activeStages.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1324] border border-slate-800 p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-white">No Lead Stages Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Start by creating custom stages for your calling team or import the recommended standard set with one click.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsStandardSetModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
            >
              Load Standard Set
            </button>
            <button
              type="button"
              onClick={handleOpenAddDrawer}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition cursor-pointer"
            >
              Add First Stage
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active Stages Drag List */}
          <div className="space-y-2.5">
            {activeStages.map((stage, index) => {
              const isFirst = index === 0;
              const isLast = index === activeStages.length - 1;

              return (
                <div
                  key={stage.id}
                  draggable
                  onDragStart={() => handleDragStart(index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragEnd={handleDragEnd}
                  className={`group bg-[#0B1324] border border-slate-800 hover:border-slate-700/80 rounded-2xl p-3 sm:p-4 transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    draggedIndex === index ? "opacity-40 scale-[0.99] border-blue-500/50" : ""
                  }`}
                >
                  {/* Left: Drag Handle, Dot, Name, Badges */}
                  <div className="flex items-center space-x-3 min-w-0">
                    <button
                      type="button"
                      aria-label="Drag to reorder"
                      className="text-slate-600 group-hover:text-slate-400 cursor-grab active:cursor-grabbing p-1 rounded hover:bg-slate-800/60 transition shrink-0"
                    >
                      <GripVertical className="w-4 h-4" />
                    </button>

                    <div
                      className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                      style={{ backgroundColor: stage.color || "#3B82F6" }}
                    />

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white text-sm tracking-tight truncate">
                          {stage.name}
                        </span>

                        {stage.is_default && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                            <Star className="w-2.5 h-2.5 fill-amber-400" />
                            <span>Default</span>
                          </span>
                        )}

                        {stage.requires_remark && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-500/10 text-purple-300 border border-purple-500/20">
                            Remark required
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 text-xs text-slate-400 mt-0.5">
                        <span className="text-slate-300">
                          {BEHAVIOR_LABEL_MAP[stage.behavior] || "Nothing extra"}
                        </span>
                        <span>&bull;</span>
                        <span className="text-slate-500">
                          {stage.leads_count ?? 0} {stage.leads_count === 1 ? "lead" : "leads"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions & Keyboard Ordering */}
                  <div className="flex items-center justify-end space-x-1.5 sm:space-x-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                    {/* Keyboard Reordering Buttons */}
                    <div className="flex items-center space-x-1 mr-1">
                      <button
                        type="button"
                        aria-label={`Move ${stage.name} up`}
                        disabled={isFirst || isReordering}
                        onClick={() => handleMove(index, "up")}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${stage.name} down`}
                        disabled={isLast || isReordering}
                        onClick={() => handleMove(index, "down")}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {!stage.is_default && (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(stage)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white text-xs font-medium transition cursor-pointer"
                      >
                        Make default
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenEditDrawer(stage)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 hover:text-white text-xs font-medium transition cursor-pointer"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => setStageToArchive(stage)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                      aria-label="Archive stage"
                      title={stage.is_default ? "Default stage cannot be archived" : "Archive stage"}
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Collapsible Archived Stages Section */}
          {archivedStages.length > 0 && (
            <div className="pt-4 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setShowArchived((prev) => !prev)}
                className="flex items-center space-x-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer py-1"
              >
                {showArchived ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                <span>Archived Stages ({archivedStages.length})</span>
              </button>

              {showArchived && (
                <div className="mt-3 space-y-2 opacity-80">
                  {archivedStages.map((stage) => (
                    <div
                      key={stage.id}
                      className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-3 sm:p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className="w-3.5 h-3.5 rounded-full opacity-60"
                          style={{ backgroundColor: stage.color || "#64748B" }}
                        />
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-semibold text-slate-300 text-sm">{stage.name}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-400">
                              Archived
                            </span>
                          </div>
                          <span className="text-xs text-slate-500">
                            {stage.leads_count ?? 0} leads currently in this stage
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRestoreStage(stage)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Restore</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Stage Slide-Over Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-lg bg-[#080E1E] border-l border-slate-800 h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {editingStage ? "Edit Lead Stage" : "Add Lead Stage"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure behavior rules and remark requirements.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveStage} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {drawerError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{drawerError}</span>
                </div>
              )}

              {/* Stage Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 block">
                  Stage Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Follow Up Scheduled"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1324] border border-slate-800 focus:border-blue-500 text-sm text-white placeholder-slate-500 focus:outline-none transition"
                />
              </div>

              {/* Stage Color */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 block">Color Tag</label>
                <div className="flex flex-wrap gap-2.5 items-center">
                  {COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormColor(c)}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                        formColor.toLowerCase() === c.toLowerCase()
                          ? "ring-2 ring-white scale-110 shadow-md"
                          : "hover:scale-105 opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Select color ${c}`}
                    >
                      {formColor.toLowerCase() === c.toLowerCase() && (
                        <Check className="w-3.5 h-3.5 text-white" />
                      )}
                    </button>
                  ))}
                  {/* Custom Hex Color */}
                  <div className="flex items-center space-x-1.5 ml-2 bg-[#0B1324] border border-slate-800 rounded-xl px-2 py-1">
                    <input
                      type="color"
                      value={formColor}
                      onChange={(e) => setFormColor(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                      title="Custom color"
                    />
                    <input
                      type="text"
                      value={formColor}
                      onChange={(e) => setFormColor(e.target.value)}
                      className="w-18 bg-transparent text-xs font-mono text-slate-300 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Behavior Radio Group */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-slate-300 block">
                  What happens when a caller picks this stage?
                </label>
                <div className="space-y-2">
                  {STAGE_BEHAVIOR_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-start space-x-3 p-3 rounded-xl border cursor-pointer transition ${
                        formBehavior === opt.value
                          ? "bg-blue-500/10 border-blue-500/40 text-white"
                          : "bg-[#0B1324] border-slate-800 hover:border-slate-700 text-slate-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="stage_behavior"
                        value={opt.value}
                        checked={formBehavior === opt.value}
                        onChange={() => setFormBehavior(opt.value)}
                        className="mt-1 text-blue-500 focus:ring-blue-500 focus:ring-offset-0 bg-slate-900 border-slate-700"
                      />
                      <div className="text-xs">
                        <span className="font-semibold block">{opt.label}</span>
                        <span className="text-[11px] text-slate-400 mt-0.5 block leading-relaxed">
                          {opt.description}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Requires Remark Switch */}
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">
                    Caller must write a remark
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Requires telecallers to enter a wrap-up note before setting this stage.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={formRequiresRemark}
                  onClick={() => setFormRequiresRemark((prev) => !prev)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                    formRequiresRemark ? "bg-blue-600" : "bg-slate-800"
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      formRequiresRemark ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Submit Buttons */}
              <div className="pt-6 border-t border-slate-800 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-500/20 transition flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingStage ? "Update Stage" : "Save Stage"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Modal */}
      {stageToArchive && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Archive &ldquo;{stageToArchive.name}&rdquo;?
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  This stage is currently assigned to{" "}
                  <strong className="text-white">{stageToArchive.leads_count ?? 0} leads</strong>.
                </p>
              </div>
            </div>

            {archiveError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                {archiveError}
              </div>
            )}

            {stageToArchive.is_default ? (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
                <strong>Cannot archive default stage.</strong> Set another stage as the default before archiving this one.
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 block">
                  Move those leads to: <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <select
                  value={moveToStageId ?? ""}
                  onChange={(e) => setMoveToStageId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1324] border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">Do not move (leave attached as archived)</option>
                  {activeStages
                    .filter((s) => s.id !== stageToArchive.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setStageToArchive(null);
                  setArchiveError(null);
                  setMoveToStageId(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              {!stageToArchive.is_default && (
                <button
                  type="button"
                  disabled={isArchiving}
                  onClick={handleConfirmArchive}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isArchiving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Archive Stage</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Standard Set Confirmation Modal */}
      {isStandardSetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Load Standard Stage Set</h3>
                <p className="text-xs text-slate-400 mt-1">
                  This will add the following standard calling stages to your organization:
                </p>
              </div>
            </div>

            <div className="bg-[#0B1324] border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center space-x-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="font-semibold text-white">New Lead</span>
                <span className="text-slate-500">&bull; Default</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="font-semibold text-white">Interested / Callback</span>
                <span className="text-slate-500">&bull; Prompts follow-up time</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="font-semibold text-white">Follow Up Required</span>
                <span className="text-slate-500">&bull; Remark required</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span className="font-semibold text-white">Not Interested</span>
                <span className="text-slate-500">&bull; Stop auto-dialing</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                <span className="font-semibold text-white">Do Not Call (DNC)</span>
                <span className="text-slate-500">&bull; Mark as DNC</span>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsStandardSetModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoadingStandard}
                onClick={handleLoadStandardSet}
                className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isLoadingStandard && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm &amp; Load</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </AppShell>
  );
}
