"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Users,
  Search,
  AlertCircle,
  Loader2,
  Phone,
  Mail,
  Briefcase,
  UserCheck,
  CheckCircle2,
  UserPlus,
  Pencil,
  Trash2,
  Save,
  Check,
  RotateCcw,
} from "lucide-react";
import { getAgentGroupDetails, updateAgentGroup, deleteAgentGroup, HierarchyAgentItem } from "@/lib/api";
import { AgentGroupData, UpdateAgentGroupRequest } from "@/types/api";

interface AgentGroupDetailsModalProps {
  groupId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onAssignGroup?: (group: AgentGroupData) => void;
  onGroupUpdated?: (group: AgentGroupData) => void;
  onGroupDeleted?: (groupId: number) => void;
  isCurrentlyAssigned?: boolean;
  availableAgents?: HierarchyAgentItem[];
  initialMode?: "view" | "edit";
}

export function AgentGroupDetailsModal({
  groupId,
  isOpen,
  onClose,
  onAssignGroup,
  onGroupUpdated,
  onGroupDeleted,
  isCurrentlyAssigned = false,
  availableAgents = [],
  initialMode = "view",
}: AgentGroupDetailsModalProps) {
  const [group, setGroup] = useState<AgentGroupData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Edit Mode State (PUT /api/v1/admin/agent-groups/{id})
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [editUserIds, setEditUserIds] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Sync edit state with group data
  const resetEditForm = (groupData: AgentGroupData) => {
    setEditName(groupData.name);
    setEditDescription(groupData.description || "");
    setEditIsActive(groupData.is_active);
    setEditUserIds(groupData.members.map((m) => m.user_id));
    setSaveError(null);
    setSaveSuccess(null);
      setIsConfirmingDelete(false);
      setDeleteError(null);
  };

  useEffect(() => {
    if (!isOpen || !groupId) {
      setGroup(null);
      setErrorMessage(null);
      setSearchQuery("");
      setIsEditing(false);
      setSaveError(null);
      setSaveSuccess(null);
      return;
    }

    let isMounted = true;
    async function fetchDetails() {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const res = await getAgentGroupDetails(groupId as number);
        if (isMounted) {
          if (res && res.data) {
            setGroup(res.data);
            resetEditForm(res.data);
            if (initialMode === "edit") {
              setIsEditing(true);
            }
          } else {
            throw new Error("Invalid response received from server.");
          }
        }
      } catch (err: any) {
        if (isMounted) {
          if (err.status === 404 || err.message?.includes("404")) {
            setErrorMessage("Agent group with given ID does not exist (404 Not Found).");
          } else {
            setErrorMessage(err.message || "Failed to load agent group details.");
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchDetails();
    return () => {
      isMounted = false;
    };
  }, [isOpen, groupId, initialMode]);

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

  // Unified candidates list for editing members (availableAgents + existing group members)
  const candidateAgents = useMemo(() => {
    const map = new Map<number, { id: number; full_name: string; email: string; designation?: string; phone?: string }>();
    
    // Add existing members from group
    if (group?.members) {
      group.members.forEach((m) => {
        map.set(m.user_id, {
          id: m.user_id,
          full_name: m.full_name,
          email: m.email,
          designation: m.designation || undefined,
          phone: m.phone || undefined,
        });
      });
    }

    // Add available hierarchy agents
    availableAgents.forEach((a) => {
      if (!map.has(a.id)) {
        map.set(a.id, {
          id: a.id,
          full_name: a.full_name,
          email: a.email,
          designation: a.designation,
        });
      }
    });

    return Array.from(map.values());
  }, [group, availableAgents]);

  const filteredCandidateAgents = useMemo(() => {
    if (!searchQuery.trim()) return candidateAgents;
    const q = searchQuery.toLowerCase();
    return candidateAgents.filter(
      (a) =>
        a.full_name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.designation && a.designation.toLowerCase().includes(q)) ||
        (a.phone && a.phone.toLowerCase().includes(q)) ||
        String(a.id).includes(q)
    );
  }, [candidateAgents, searchQuery]);

  const toggleEditUser = (userId: number) => {
    setEditUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSelectAllCandidates = () => {
    if (editUserIds.length === candidateAgents.length) {
      setEditUserIds([]);
    } else {
      setEditUserIds(candidateAgents.map((a) => a.id));
    }
  };

  // Submit Handler for PUT /api/v1/admin/agent-groups/{id}
  
  const handleDeleteGroup = async () => {
    if (!group) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await deleteAgentGroup(group.id);
      if (res && res.success) {
        if (onGroupDeleted) {
          onGroupDeleted(group.id);
        }
        onClose();
      } else {
        throw new Error(res?.message || "Failed to delete agent group.");
      }
    } catch (err: any) {
      console.error("Delete squad error:", err);
      if (err.status === 404) {
        setDeleteError("Agent group with given ID does not exist (404 Not Found).");
      } else {
        setDeleteError(err.message || "Failed to delete agent group.");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveGroupChanges = async () => {
    setSaveError(null);
    setSaveSuccess(null);

    if (!editName.trim()) {
      setSaveError("Please enter a group name.");
      return;
    }
    if (editName.trim().length < 2) {
      setSaveError("Group name must be at least 2 characters.");
      return;
    }
    if (editUserIds.length === 0) {
      setSaveError("Please select at least one agent for this squad.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: UpdateAgentGroupRequest = {
        name: editName.trim(),
        description: editDescription.trim() || undefined,
        is_active: editIsActive,
        user_ids: editUserIds,
      };

      const res = await updateAgentGroup(group!.id, payload);
      if (res && res.data) {
        setGroup(res.data);
        resetEditForm(res.data);
        setIsEditing(false);
        setSaveSuccess("Squad updated successfully!");
        if (onGroupUpdated) {
          onGroupUpdated(res.data);
        }
      } else {
        throw new Error("Failed to update agent group.");
      }
    } catch (err: any) {
      console.error("Update agent group error:", err);
      if (err.status === 400 || err.code === "INELIGIBLE_AGENTS") {
        setSaveError(err.message || err.detail || "Ineligible agents selected (e.g. inactive user, plan lacks auto_dialer).");
      } else if (err.status === 403 || err.code === "FORBIDDEN") {
        setSaveError(err.message || err.detail || "You do not have permission to add agents outside your reporting subtree.");
      } else if (err.status === 404) {
        setSaveError("Agent group with given ID does not exist (404 Not Found).");
      } else {
        setSaveError(err.message || "Failed to update agent group.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const filteredMembers = (group?.members || []).filter((m) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.full_name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (m.designation && m.designation.toLowerCase().includes(q)) ||
      (m.phone && m.phone.toLowerCase().includes(q))
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-[#081023] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between bg-[#050C1A]">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0 shadow-inner">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white tracking-tight">
                  {isEditing ? `Edit Squad: ${group?.name || ""}` : group ? group.name : "Agent Group Details"}
                </h3>
                {group && !isEditing && (
                  <>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
                      {group.member_count} {group.member_count === 1 ? "Member" : "Members"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                        group.is_active
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : "bg-slate-700/40 text-slate-400 border-slate-700"
                      }`}
                    >
                      {group.is_active ? "Active" : "Inactive"}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isEditing
                  ? "Update group name, description, active status, or replace member list (PUT /api/v1/admin/agent-groups/{id})"
                  : group?.description || "Employee membership list fetched from /api/v1/admin/agent-groups/{id}"}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {!isEditing && group && !isLoading && (
              <button
                type="button"
                onClick={() => {
                  resetEditForm(group);
                  setIsEditing(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition cursor-pointer"
                title="Modify squad info or members"
              >
                <Pencil className="w-3.5 h-3.5 text-blue-400" />
                <span>Edit Squad</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white transition p-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {isLoading && (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
              <p className="text-xs text-slate-400 font-medium">
                Fetching group employees from server…
              </p>
            </div>
          )}

          {errorMessage && !isLoading && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-red-300 leading-relaxed font-medium">
                {errorMessage}
              </div>
            </div>
          )}

          {saveSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center space-x-2 text-xs text-emerald-300 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{saveSuccess}</span>
            </div>
          )}

          {saveError && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start space-x-2 text-xs text-red-300 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{saveError}</div>
            </div>
          )}

          
          {isConfirmingDelete && group && (
            <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 space-y-3 animate-in fade-in">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-red-200">
                    Delete Agent Group "{group.name}"?
                  </h4>
                  <p className="text-[11px] text-red-300/80 mt-1 leading-relaxed">
                    Are you sure you want to permanently delete this squad? Campaigns created previously will remain safe, but their group reference will be detached.
                  </p>
                </div>
              </div>

              {deleteError && (
                <div className="p-2.5 rounded-lg bg-red-500/20 text-xs text-red-200 font-medium">
                  {deleteError}
                </div>
              )}

              <div className="flex items-center justify-end space-x-2 pt-1">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => {
                    setIsConfirmingDelete(false);
                    setDeleteError(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteGroup}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-500 transition shadow-md shadow-red-500/20 flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting Squad…</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Yes, Delete Squad</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* EDIT MODE VIEW */}
          {!isLoading && !errorMessage && group && isEditing && (
            <div className="space-y-4 animate-in fade-in">
              {/* Squad Name */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Squad Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Alpha Elite Squad"
                  className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-blue-500 transition shadow-inner placeholder-slate-500"
                />
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="e.g. Updated team description..."
                  className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-blue-500 transition shadow-inner placeholder-slate-500 resize-none"
                />
              </div>

              {/* Is Active Toggle */}
              <div className="flex items-center space-x-3 p-3 rounded-xl bg-[#050C1A] border border-slate-800">
                <input
                  type="checkbox"
                  id="group-is-active"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 text-blue-600 focus:ring-blue-500 bg-[#081023] cursor-pointer"
                />
                <label htmlFor="group-is-active" className="text-xs text-slate-200 cursor-pointer flex-1">
                  <span className="font-semibold block">Active Squad</span>
                  <span className="text-[11px] text-slate-400">
                    Active squads are available in campaign selectors and auto-dialing queues.
                  </span>
                </label>
              </div>

              {/* Member Selection Section */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-200 block">
                      Modify Members List ({editUserIds.length} Selected) <span className="text-red-400">*</span>
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Check or uncheck employees to replace the squad membership.
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSelectAllCandidates}
                    className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    {editUserIds.length === candidateAgents.length ? "Deselect All" : "Select All"}
                  </button>
                </div>

                {/* Search Candidates */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search candidate agents by name, email, designation…"
                    className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Candidates Scrollable Roster */}
                <div className="border border-slate-800 rounded-xl bg-[#050C1A] divide-y divide-slate-800/60 max-h-60 overflow-y-auto p-1 custom-scrollbar">
                  {filteredCandidateAgents.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No matching agents found.
                    </div>
                  ) : (
                    filteredCandidateAgents.map((candidate) => {
                      const isSelected = editUserIds.includes(candidate.id);
                      return (
                        <div
                          key={candidate.id}
                          onClick={() => toggleEditUser(candidate.id)}
                          className={`p-2.5 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition ${
                            isSelected
                              ? "bg-blue-600/15 border border-blue-500/30 text-white"
                              : "text-slate-300 hover:bg-slate-800/40 border border-transparent"
                          }`}
                        >
                          <div className="flex items-center space-x-2.5 overflow-hidden">
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border transition ${
                                isSelected
                                  ? "bg-[#2F80ED] border-blue-500 text-white"
                                  : "border-slate-600 bg-[#050C1A]"
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                            <div className="truncate">
                              <p className="font-semibold text-white text-xs truncate">
                                {candidate.full_name}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {candidate.designation || "Calling Agent"} • {candidate.email}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded shrink-0">
                            #{candidate.id}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* VIEW MODE VIEW */}
          {!isLoading && !errorMessage && group && !isEditing && (
            <>
              {/* Squad Meta Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#050C1A] border border-slate-800/80 text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                    Squad Name
                  </span>
                  <span className="text-white font-medium truncate block mt-0.5">{group.name}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                    Created By
                  </span>
                  <span className="text-slate-300 font-medium truncate block mt-0.5">
                    {group.creator_name || `User #${group.created_by}`}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                    Total Callers
                  </span>
                  <span className="text-blue-400 font-semibold truncate block mt-0.5">
                    {group.members.length} Active Agents
                  </span>
                </div>
              </div>

              {/* Members Section */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Group Employees ({filteredMembers.length})
                  </span>

                  {/* Search inside members */}
                  {group.members.length > 3 && (
                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name, email, phone…"
                        className="w-full bg-[#050C1A] border border-slate-800 rounded-lg pl-7 pr-3 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  )}
                </div>

                {/* Member Cards / Table */}
                <div className="border border-slate-800 rounded-xl bg-[#050C1A] divide-y divide-slate-800/60 max-h-72 overflow-y-auto p-1 custom-scrollbar">
                  {filteredMembers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      No matching employees found in this group.
                    </div>
                  ) : (
                    filteredMembers.map((member) => (
                      <div
                        key={member.user_id}
                        className="p-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-800/40 transition"
                      >
                        <div className="flex items-center space-x-3 overflow-hidden">
                          <div className="w-8 h-8 rounded-lg bg-blue-600/15 border border-blue-500/25 flex items-center justify-center text-blue-300 font-bold text-xs shrink-0">
                            {member.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div className="truncate">
                            <div className="flex items-center space-x-2">
                              <span className="font-semibold text-white text-xs truncate">
                                {member.full_name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                                Active
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5 truncate">
                              <span className="flex items-center space-x-1">
                                <Briefcase className="w-3 h-3 text-slate-500" />
                                <span>{member.designation || "Calling Agent"}</span>
                              </span>
                              <span>•</span>
                              <span className="flex items-center space-x-1">
                                <Mail className="w-3 h-3 text-slate-500" />
                                <span className="truncate">{member.email}</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-3 text-xs shrink-0 pl-11 sm:pl-0">
                          {member.phone && (
                            <span className="flex items-center space-x-1 text-slate-300 font-mono text-[11px]">
                              <Phone className="w-3 h-3 text-slate-500" />
                              <span>{member.phone}</span>
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded">
                            #{member.user_id}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 flex items-center justify-between bg-[#050C1A]">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={() => {
                  resetEditForm(group!);
                  setIsEditing(false);
                }}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveGroupChanges}
                disabled={isSaving}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#2F80ED] hover:bg-[#2563EB] text-white transition flex items-center space-x-1.5 shadow-md shadow-blue-500/20 cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Changes…</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center space-x-2">
                {group && onGroupDeleted && (
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(true)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 text-xs font-semibold transition cursor-pointer"
                    title="Delete this squad (DELETE /api/v1/admin/agent-groups/{id})"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Squad</span>
                  </button>
                )}
                <div className="text-[11px] text-slate-400 hidden sm:block">
                  {group ? `${group.members.length} total members ready to assign` : ""}
                </div>
              </div>

              <div className="flex items-center space-x-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer"
                >
                  Close
                </button>
                {onAssignGroup && group && (
                  <button
                    type="button"
                    onClick={() => {
                      onAssignGroup(group);
                      onClose();
                    }}
                    className={`px-5 py-2 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 shadow-md cursor-pointer ${
                      isCurrentlyAssigned
                        ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20"
                        : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20"
                    }`}
                  >
                    {isCurrentlyAssigned ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Squad Assigned</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Assign Squad to Campaign</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
