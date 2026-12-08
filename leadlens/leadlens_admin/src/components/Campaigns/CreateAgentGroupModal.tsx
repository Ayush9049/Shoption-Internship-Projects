"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  X,
  Users,
  Search,
  Check,
  AlertCircle,
  Loader2,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { HierarchyAgentItem, createAgentGroup } from "@/lib/api";
import { AgentGroupData } from "@/types/api";

interface CreateAgentGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableAgents: HierarchyAgentItem[];
  initialSelectedUserIds?: number[];
  onGroupCreated: (group: AgentGroupData) => void;
}

export function CreateAgentGroupModal({
  isOpen,
  onClose,
  availableAgents,
  initialSelectedUserIds = [],
  onGroupCreated,
}: CreateAgentGroupModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Sync initial user IDs when modal opens
  useEffect(() => {
    if (isOpen) {
      setName("");
      setDescription("");
      setSearchQuery("");
      setErrorMessage(null);
      // Pre-select whatever users are already selected in the parent or empty array
      setSelectedUserIds(initialSelectedUserIds.length > 0 ? [...initialSelectedUserIds] : []);
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, initialSelectedUserIds]);

  // Handle ESC key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Filter available agents
  const filteredAgents = useMemo(() => {
    if (!searchQuery.trim()) return availableAgents;
    const q = searchQuery.toLowerCase();
    return availableAgents.filter(
      (agent) =>
        agent.full_name.toLowerCase().includes(q) ||
        agent.email.toLowerCase().includes(q) ||
        agent.designation.toLowerCase().includes(q)
    );
  }, [availableAgents, searchQuery]);

  const toggleUser = (userId: number) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSelectAll = () => {
    if (selectedUserIds.length === availableAgents.length) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(availableAgents.map((a) => a.id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage("Please enter a group name.");
      return;
    }
    if (selectedUserIds.length === 0) {
      setErrorMessage("Please select at least one agent for this group.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await createAgentGroup({
        name: name.trim(),
        description: description.trim() || undefined,
        user_ids: selectedUserIds,
      });

      if (response && response.data) {
        onGroupCreated(response.data);
        onClose();
      } else {
        throw new Error("Invalid response received from server.");
      }
    } catch (err: any) {
      let msg = err.message || "Failed to create agent group. Please try again.";
      if (err.status === 400) {
        msg = `Ineligible agents: ${err.message || "One or more selected agents cannot be added to an auto-dialer group."}`;
      } else if (err.status === 403) {
        msg = `Permission denied: ${err.message || "You cannot add agents outside your reporting subtree."}`;
      }
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        ref={modalRef}
        className="w-full max-w-xl bg-[#081023] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between bg-[#050C1A]">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0 shadow-inner">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">Create Agent Group</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Set up a reusable squad of agents for campaigns and lead assignments.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-white transition p-1.5 rounded-lg hover:bg-slate-800/80 disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Error Alert */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start space-x-3 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-red-300 leading-relaxed font-medium">
                {errorMessage}
              </div>
            </div>
          )}

          {/* Group Name */}
          <div>
            <label className="text-xs font-semibold text-slate-200 block mb-1.5">
              Group Name <span className="text-red-400">*</span>
            </label>
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alpha Sales Squad"
              maxLength={255}
              disabled={isSubmitting}
              className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition shadow-inner"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-semibold text-slate-200 block mb-1.5">
              Description <span className="text-slate-500 font-normal">(Optional)</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Primary calling team for inbound leads and outreach"
              rows={2}
              maxLength={1000}
              disabled={isSubmitting}
              className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition shadow-inner resize-none"
            />
          </div>

          {/* Member Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200">
                Assign Members <span className="text-red-400">*</span>
              </label>
              <div className="flex items-center space-x-3">
                <span className="text-[11px] font-medium text-slate-400">
                  <span className="text-blue-400 font-bold">{selectedUserIds.length}</span> of{" "}
                  {availableAgents.length} selected
                </span>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  disabled={isSubmitting || availableAgents.length === 0}
                  className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 transition cursor-pointer"
                >
                  {selectedUserIds.length === availableAgents.length ? "Deselect All" : "Select All"}
                </button>
              </div>
            </div>

            {/* Member Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search agents by name, email or role…"
                disabled={isSubmitting}
                className="w-full bg-[#050C1A] border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Member List */}
            <div className="border border-slate-800 rounded-xl bg-[#050C1A] divide-y divide-slate-800/60 max-h-52 overflow-y-auto p-1 pr-1.5 custom-scrollbar">
              {filteredAgents.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No matching agents found.
                </div>
              ) : (
                filteredAgents.map((agent) => {
                  const isSelected = selectedUserIds.includes(agent.id);
                  return (
                    <div
                      key={agent.id}
                      onClick={() => !isSubmitting && toggleUser(agent.id)}
                      className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition select-none ${
                        isSelected
                          ? "bg-blue-600/15 border border-blue-500/30 text-white"
                          : "text-slate-300 hover:bg-slate-800/50 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 overflow-hidden">
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center border transition shrink-0 ${
                            isSelected
                              ? "bg-[#2F80ED] border-blue-500 text-white"
                              : "border-slate-600 bg-[#081023]"
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <div className="truncate">
                          <p className="font-semibold text-white truncate">{agent.full_name}</p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {agent.designation} • {agent.email}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0 ml-2">
                        #{agent.id}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 flex items-center justify-between bg-[#050C1A]">
          <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
            <span>Associates members in a reusable calling group</span>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || !name.trim() || selectedUserIds.length === 0}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition flex items-center space-x-1.5 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-blue-500/20 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating Group…</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Create Group</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

