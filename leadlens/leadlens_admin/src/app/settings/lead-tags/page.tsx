"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Tag,
  Search,
  Plus,
  Merge,
  Archive,
  RotateCcw,
  Edit2,
  Check,
  X,
  AlertCircle,
  Loader2,
  ShieldAlert,
  Users,
  Settings2,
} from "lucide-react";
import { useSession } from "@/lib/session";
import {
  LeadTagItem,
  UpdateLeadTagPayload,
  MergeLeadTagsPayload,
} from "@/types/api";
import {
  getLeadTags,
  createLeadTag,
  updateLeadTag,
  mergeLeadTags,
  getGlobalMasterSettings,
  updateGlobalMasterSettings,
} from "@/lib/api";
import {
  COLOR_PALETTE,
  getCrmErrorMessage,
  formatISTDate,
} from "@/lib/lead-crm-utils";

export default function LeadTagsSettingsPage() {
  const { can, addToast } = useSession();
  const canManage = can("manage_lead_stages");

  const [tags, setTags] = useState<LeadTagItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [includeArchived, setIncludeArchived] = useState<boolean>(true);

  // Create Tag Modal
  const [isAddTagOpen, setIsAddTagOpen] = useState<boolean>(false);
  const [newTagName, setNewTagName] = useState<string>("");
  const [newTagColor, setNewTagColor] = useState<string>(COLOR_PALETTE[0]);
  const [isCreatingTag, setIsCreatingTag] = useState<boolean>(false);
  const [addTagError, setAddTagError] = useState<string | null>(null);

  // Global Master Setting: allow_user_created_tags
  const [allowUserCreatedTags, setAllowUserCreatedTags] = useState<boolean>(false);
  const [isUpdatingMasterSetting, setIsUpdatingMasterSetting] = useState<boolean>(false);

  // Multi-select for Merge
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState<boolean>(false);
  const [mergeTargetId, setMergeTargetId] = useState<number | null>(null);
  const [isMerging, setIsMerging] = useState<boolean>(false);
  const [mergeError, setMergeError] = useState<string | null>(null);

  // Inline editing state: tagId -> { name, color }
  const [editingTagId, setEditingTagId] = useState<number | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editColor, setEditColor] = useState<string>("");
  const [isSavingInline, setIsSavingInline] = useState<boolean>(false);

  // Handlers for Add Tag
  const handleOpenAddTag = () => {
    setNewTagName("");
    setNewTagColor(COLOR_PALETTE[0]);
    setAddTagError(null);
    setIsAddTagOpen(true);
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newTagName.trim();
    if (!cleanName) {
      setAddTagError("Tag name is required.");
      return;
    }
    setIsCreatingTag(true);
    setAddTagError(null);
    try {
      const created = await createLeadTag({
        name: cleanName,
        color: newTagColor,
      });
      setTags((prev) => [created, ...prev.filter((t) => t.id !== created.id)]);
      addToast(`Tag "${created.name}" created successfully.`, "success");
      setIsAddTagOpen(false);
    } catch (err: any) {
      setAddTagError(getCrmErrorMessage(err?.code, err?.message || "Failed to create tag."));
    } finally {
      setIsCreatingTag(false);
    }
  };

  // Load master settings
  useEffect(() => {
    let mounted = true;
    async function loadSettings() {
      try {
        const res = await getGlobalMasterSettings();
        if (mounted && res?.settings) {
          setAllowUserCreatedTags(Boolean(res.settings.allow_user_created_tags));
        }
      } catch (err) {
        console.warn("Could not load allow_user_created_tags master setting", err);
      }
    }
    loadSettings();
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleAllowUserTags = async () => {
    const nextVal = !allowUserCreatedTags;
    setIsUpdatingMasterSetting(true);
    try {
      await updateGlobalMasterSettings({ allow_user_created_tags: nextVal });
      setAllowUserCreatedTags(nextVal);
      addToast(
        nextVal
          ? "Callers can now create new lead tags."
          : "Only administrators can create lead tags.",
        "success"
      );
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, "Failed to update caller tag creation setting."), "error");
    } finally {
      setIsUpdatingMasterSetting(false);
    }
  };

  // Fetch Tags
  const fetchTags = useCallback(async () => {
    if (!canManage) return;
    setIsLoading(true);
    setFetchError(null);

    try {
      const res = await getLeadTags({
        search: searchQuery.trim() || undefined,
        include_archived: includeArchived,
      });
      const rawList: LeadTagItem[] = Array.isArray(res)
        ? res
        : (res.items || (res as any).data || []);
      setTags(rawList);
    } catch (err: any) {
      setFetchError(getCrmErrorMessage(err?.code, err?.message || "Failed to load lead tags."));
    } finally {
      setIsLoading(false);
    }
  }, [canManage, searchQuery, includeArchived]);

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      fetchTags();
    }, 250);
    return () => clearTimeout(debounceTimer);
  }, [fetchTags]);

  // Inline edit trigger
  const startInlineEdit = (tag: LeadTagItem) => {
    setEditingTagId(tag.id);
    setEditName(tag.name);
    setEditColor(tag.color || COLOR_PALETTE[0]);
  };

  const cancelInlineEdit = () => {
    setEditingTagId(null);
    setEditName("");
    setEditColor("");
  };

  const saveInlineEdit = async (tagId: number) => {
    if (!editName.trim()) {
      addToast("Tag name cannot be empty.", "warning");
      return;
    }
    setIsSavingInline(true);
    try {
      const updated = await updateLeadTag(tagId, {
        name: editName.trim(),
        color: editColor,
      });
      setTags((prev) => prev.map((t) => (t.id === tagId ? { ...t, ...updated } : t)));
      addToast("Tag updated successfully.", "success");
      cancelInlineEdit();
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, "Failed to update tag."), "error");
    } finally {
      setIsSavingInline(false);
    }
  };

  // Archive / Restore tag
  const handleToggleArchive = async (tag: LeadTagItem) => {
    const nextArchived = !tag.is_archived;
    try {
      await updateLeadTag(tag.id, { is_archived: nextArchived });
      setTags((prev) =>
        prev.map((t) => (t.id === tag.id ? { ...t, is_archived: nextArchived } : t))
      );
      addToast(
        nextArchived ? `Tag "${tag.name}" archived.` : `Tag "${tag.name}" restored.`,
        "success"
      );
    } catch (err: any) {
      addToast(getCrmErrorMessage(err?.code, "Failed to change tag archive status."), "error");
    }
  };

  // Select / Deselect for Merge
  const toggleSelectTag = (tagId: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const selectAllTags = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedTagIds(tags.map((t) => t.id));
    } else {
      setSelectedTagIds([]);
    }
  };

  // Open Merge Modal
  const openMergeModal = () => {
    if (selectedTagIds.length < 2) return;
    setMergeTargetId(selectedTagIds[0]);
    setMergeError(null);
    setIsMergeModalOpen(true);
  };

  // Execute Merge
  const handleExecuteMerge = async () => {
    if (!mergeTargetId) return;
    const sourceIds = selectedTagIds.filter((id) => id !== mergeTargetId);
    if (sourceIds.length === 0) {
      setMergeError("Please select at least one source tag to merge into the target.");
      return;
    }

    setIsMerging(true);
    setMergeError(null);

    try {
      const payload: MergeLeadTagsPayload = {
        source_ids: sourceIds,
        target_id: mergeTargetId,
      };
      await mergeLeadTags(payload);
      addToast("Tags merged successfully.", "success");
      setIsMergeModalOpen(false);
      setSelectedTagIds([]);
      fetchTags();
    } catch (err: any) {
      setMergeError(getCrmErrorMessage(err?.code, err?.message || "Failed to merge tags."));
    } finally {
      setIsMerging(false);
    }
  };

  if (!canManage) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Access Restricted</h2>
        <p className="text-sm text-slate-400 max-w-md">
          You don&apos;t have permission to manage lead tags.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070D19] text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <Tag className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Lead Tags</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Organize leads with custom labels, manage color coding, and merge duplicate tags.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={handleOpenAddTag}
            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center space-x-1.5 transition shadow-lg shadow-purple-600/20 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Tag</span>
          </button>

          {/* Global Master Setting: Allow callers to create tags */}
          <div className="bg-[#0B1324] border border-slate-800 rounded-2xl p-3 flex items-center space-x-3.5">
            <div>
              <span className="text-xs font-semibold text-slate-200 block">
                Callers can create new tags
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                Global organization setting
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowUserCreatedTags}
              disabled={isUpdatingMasterSetting}
              onClick={handleToggleAllowUserTags}
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                allowUserCreatedTags ? "bg-purple-600" : "bg-slate-800"
              } ${isUpdatingMasterSetting ? "opacity-50" : ""}`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  allowUserCreatedTags ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Action Bar: Search, Filters & Merge Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tags by name..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0B1324] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
          </div>

          <label className="flex items-center space-x-2 text-xs text-slate-400 shrink-0 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-purple-600 focus:ring-0"
            />
            <span>Include Archived</span>
          </label>
        </div>

        {/* Merge Button */}
        <div>
          <button
            type="button"
            disabled={selectedTagIds.length < 2}
            onClick={openMergeModal}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition ${
              selectedTagIds.length >= 2
                ? "bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-500/20 cursor-pointer"
                : "bg-slate-800 text-slate-500 cursor-not-allowed opacity-60"
            }`}
          >
            <Merge className="w-3.5 h-3.5" />
            <span>
              Merge Selected {selectedTagIds.length > 1 ? `(${selectedTagIds.length})` : ""}
            </span>
          </button>
        </div>
      </div>

      {/* Tags Table */}
      {isLoading ? (
        <div className="space-y-3 py-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-14 rounded-2xl bg-slate-850 border border-slate-800/80 animate-pulse"
            />
          ))}
        </div>
      ) : fetchError ? (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h3 className="text-base font-semibold text-rose-200">Unable to load lead tags</h3>
          <p className="text-xs text-rose-300/80 max-w-md mx-auto">{fetchError}</p>
          <button
            type="button"
            onClick={fetchTags}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer"
          >
            Retry Loading
          </button>
        </div>
      ) : tags.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1324] border border-slate-800 p-12 text-center space-y-4">
          <Tag className="w-8 h-8 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">No Lead Tags Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchQuery
              ? `No tags matched "${searchQuery}". Try clearing your search.`
              : "No tags created yet. Tags will appear here as telecallers and admins tag leads."}
          </p>
          {!searchQuery && (
            <button
              type="button"
              onClick={handleOpenAddTag}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold inline-flex items-center space-x-1.5 transition shadow-lg shadow-purple-600/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Tag</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-[#0B1324] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#080E1E] text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800 text-[10px]">
                <tr>
                  <th className="p-3.5 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedTagIds.length === tags.length && tags.length > 0}
                      onChange={selectAllTags}
                      className="rounded border-slate-700 bg-slate-900 text-purple-600 focus:ring-0"
                    />
                  </th>
                  <th className="p-3.5">Tag Name</th>
                  <th className="p-3.5">Color</th>
                  <th className="p-3.5">Usage</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Created</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {tags.map((tag) => {
                  const isEditing = editingTagId === tag.id;
                  const isSelected = selectedTagIds.includes(tag.id);

                  return (
                    <tr
                      key={tag.id}
                      className={`hover:bg-slate-800/30 transition-colors ${
                        tag.is_archived ? "opacity-60 bg-slate-900/30" : ""
                      } ${isSelected ? "bg-purple-500/5" : ""}`}
                    >
                      {/* Checkbox */}
                      <td className="p-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectTag(tag.id)}
                          className="rounded border-slate-700 bg-slate-900 text-purple-600 focus:ring-0"
                        />
                      </td>

                      {/* Name (Inline editable) */}
                      <td className="p-3.5 font-medium text-white">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-purple-500 text-xs text-white focus:outline-none"
                            autoFocus
                          />
                        ) : (
                          <div className="flex items-center space-x-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: tag.color || "#8B5CF6" }}
                            />
                            <span className="font-semibold text-slate-200">{tag.name}</span>
                          </div>
                        )}
                      </td>

                      {/* Color (Inline editable) */}
                      <td className="p-3.5">
                        {isEditing ? (
                          <div className="flex items-center space-x-1.5">
                            <input
                              type="color"
                              value={editColor}
                              onChange={(e) => setEditColor(e.target.value)}
                              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                            />
                            <span className="text-[11px] font-mono text-slate-400">{editColor}</span>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2">
                            <div
                              className="w-4 h-4 rounded border border-white/20 shadow-sm"
                              style={{ backgroundColor: tag.color || "#8B5CF6" }}
                            />
                            <span className="font-mono text-[11px] text-slate-400">
                              {tag.color || "#8B5CF6"}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Usage Count */}
                      <td className="p-3.5 font-mono text-slate-300">
                        {tag.usage_count ?? 0} {tag.usage_count === 1 ? "lead" : "leads"}
                      </td>

                      {/* Status */}
                      <td className="p-3.5">
                        {tag.is_archived ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-400 border border-slate-700">
                            Archived
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            Active
                          </span>
                        )}
                      </td>

                      {/* Created By & Date */}
                      <td className="p-3.5 text-slate-400 text-[11px]">
                        <div>{formatISTDate(tag.created_at)}</div>
                        {tag.created_by_name && (
                          <div className="text-[10px] text-slate-500">by {tag.created_by_name}</div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="p-3.5 text-right space-x-2">
                        {isEditing ? (
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              type="button"
                              onClick={() => saveInlineEdit(tag.id)}
                              disabled={isSavingInline}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                              title="Save"
                            >
                              {isSavingInline ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={cancelInlineEdit}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end space-x-1">
                            <button
                              type="button"
                              onClick={() => startInlineEdit(tag)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                              title="Edit tag inline"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleArchive(tag)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                              title={tag.is_archived ? "Restore tag" : "Archive tag"}
                            >
                              {tag.is_archived ? (
                                <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Archive className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Merge Tags Modal */}
      {isMergeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                <Merge className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Merge Lead Tags</h3>
                <p className="text-xs text-slate-400 mt-1">
                  You selected <strong className="text-white">{selectedTagIds.length} tags</strong> to merge.
                </p>
              </div>
            </div>

            {mergeError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                {mergeError}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 block">
                Target Tag (Destination):
              </label>
              <select
                value={mergeTargetId ?? ""}
                onChange={(e) => setMergeTargetId(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1324] border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                {selectedTagIds.map((id) => {
                  const tag = tags.find((t) => t.id === id);
                  if (!tag) return null;
                  return (
                    <option key={tag.id} value={tag.id}>
                      {tag.name} ({tag.usage_count ?? 0} leads)
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300/90 leading-relaxed">
              All leads associated with the other selected tags will be reassigned to the selected destination tag.
            </div>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsMergeModalOpen(false);
                  setMergeError(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMerging}
                onClick={handleExecuteMerge}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isMerging && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Merge</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Tag Modal */}
      {isAddTagOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Create New Lead Tag</h3>
                  <p className="text-[11px] text-slate-400">Add a custom label for classifying campaign leads</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddTagOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTag} className="space-y-4">
              {addTagError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                  {addTagError}
                </div>
              )}

              {/* Tag Name Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 block">
                  Tag Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="e.g., VIP, Callback Needed, High Budget"
                  maxLength={50}
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1324] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Tag Color Swatches */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300 block">
                  Tag Color
                </label>
                <div className="flex items-center flex-wrap gap-2">
                  {COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewTagColor(c)}
                      className={`w-7 h-7 rounded-lg transition-transform ${
                        newTagColor.toLowerCase() === c.toLowerCase()
                          ? "ring-2 ring-white ring-offset-2 ring-offset-[#080E1E] scale-110"
                          : "opacity-80 hover:opacity-100 hover:scale-105"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className="flex items-center space-x-2 pt-1">
                  <div
                    className="w-5 h-5 rounded border border-white/20"
                    style={{ backgroundColor: newTagColor }}
                  />
                  <input
                    type="text"
                    value={newTagColor}
                    onChange={(e) => setNewTagColor(e.target.value)}
                    placeholder="#8B5CF6"
                    className="w-28 px-2 py-1 rounded-lg bg-[#0B1324] border border-slate-800 text-[11px] font-mono text-white focus:outline-none focus:border-purple-500 uppercase"
                  />
                  <span className="text-[11px] text-slate-500">HEX color code</span>
                </div>
              </div>

              {/* Preview */}
              <div className="p-3 rounded-xl bg-[#0B1324] border border-slate-800/80 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">Preview:</span>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-medium border"
                  style={{
                    backgroundColor: `${newTagColor}15`,
                    borderColor: `${newTagColor}40`,
                    color: newTagColor,
                  }}
                >
                  {newTagName.trim() || "Tag Preview"}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddTagOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingTag || !newTagName.trim()}
                  className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer shadow-lg shadow-purple-600/20"
                >
                  {isCreatingTag && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create Tag</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
