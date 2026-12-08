'use client';

import React, { useState, useEffect } from 'react';
import { X, Trash2, Plus, Users, Loader2, AlertCircle } from 'lucide-react';
import { Warrior, useWarriors, WarriorGroup, fetchWarriorGroups, createWarriorGroup, deleteWarriorGroup } from '@/lib/warriors';
import { toast } from 'react-hot-toast';

interface GroupManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGroupsChanged?: () => void;
}

export function GroupManagerModal({ isOpen, onClose, onGroupsChanged }: GroupManagerModalProps) {
  const { warriors, loading: loadingWarriors } = useWarriors();
  const [groups, setGroups] = useState<WarriorGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  // Form states
  const [groupName, setGroupName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadGroups = async () => {
    try {
      setLoadingGroups(true);
      const data = await fetchWarriorGroups();
      setGroups(data);
    } catch (e: any) {
      toast.error(e.message || 'Failed to fetch groups');
    } finally {
      setLoadingGroups(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadGroups();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) {
      toast.error('Please enter a group name');
      return;
    }
    if (selectedEmails.length === 0) {
      toast.error('Please select at least one warrior');
      return;
    }

    try {
      setSubmitting(true);
      const members = warriors
        .filter(w => selectedEmails.includes(w.name))
        .map(w => ({
          warrior_email: w.name,
          warrior_full_name: w.full_name,
        }));

      await createWarriorGroup(groupName.trim(), description.trim(), members);
      toast.success(`Group "${groupName}" created successfully`);
      setGroupName('');
      setDescription('');
      setSelectedEmails([]);
      setIsCreating(false);
      loadGroups();
      if (onGroupsChanged) onGroupsChanged();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create group');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteGroup = async (name: string) => {
    if (!window.confirm(`Are you sure you want to delete the group "${name}"?`)) {
      return;
    }

    try {
      await deleteWarriorGroup(name);
      toast.success(`Group "${name}" deleted`);
      loadGroups();
      if (onGroupsChanged) onGroupsChanged();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete group');
    }
  };

  const toggleWarrior = (email: string) => {
    if (selectedEmails.includes(email)) {
      setSelectedEmails(selectedEmails.filter(e => e !== email));
    } else {
      setSelectedEmails([...selectedEmails, email]);
    }
  };

  const filteredWarriors = warriors.filter(w =>
    w.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div 
        className="relative w-full max-w-2xl bg-slate-900 rounded-2xl overflow-hidden shadow-2xl transition-all border border-slate-800 flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-linear-to-r from-blue-900/60 to-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-cyan-400" />
            <h3 className="font-bold text-base">Manage Warrior Groups</h3>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg transition-all text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {isCreating ? (
            /* Create Group Form */
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-white border-b border-slate-800 pb-2">Create New Group</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 block">Group Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sales Team Pune"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-hidden focus:border-cyan-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 block">Description</label>
                  <input
                    type="text"
                    placeholder="Short summary of this group"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-hidden focus:border-cyan-500"
                  />
                </div>
              </div>

              {/* Members selection list */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-400">Select Members ({selectedEmails.length} selected) *</label>
                  <input
                    type="text"
                    placeholder="Filter list..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-48 bg-slate-950 border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-200 focus:outline-hidden focus:border-cyan-500"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto border border-slate-800 rounded-lg divide-y divide-slate-800/60 bg-slate-950/60 custom-scrollbar">
                  {loadingWarriors ? (
                    <div className="text-center py-6 text-xs text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="h-4.5 w-4.5 animate-spin text-cyan-400" />
                      Loading employees...
                    </div>
                  ) : filteredWarriors.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500">No employees match filters.</div>
                  ) : (
                    filteredWarriors.map(w => {
                      const isSelected = selectedEmails.includes(w.name);
                      return (
                        <div
                          key={w.name}
                          onClick={() => toggleWarrior(w.name)}
                          className="flex items-center justify-between px-3.5 py-2 text-xs hover:bg-slate-800/40 transition-colors cursor-pointer select-none"
                        >
                          <div>
                            <p className="font-semibold text-slate-200">{w.full_name}</p>
                            <p className="text-[10px] text-slate-500">{w.name}</p>
                          </div>
                          <div className={`h-4.5 w-4.5 rounded-md border flex items-center justify-center transition-all shrink-0 ${
                            isSelected
                              ? 'bg-linear-to-r from-blue-600 to-cyan-600 border-cyan-500 text-white'
                              : 'border-slate-700 bg-slate-900'
                          }`}>
                            {isSelected && <span className="text-[10px] font-bold">✓</span>}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Form buttons */}
              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreating(false);
                    setSelectedEmails([]);
                    setGroupName('');
                    setDescription('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateGroup}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-lg disabled:opacity-50 flex items-center gap-1.5 shadow-lg shadow-blue-900/30"
                >
                  {submitting && <Loader2 className="h-3 w-3 animate-spin" />}
                  Create Group
                </button>
              </div>
            </div>
          ) : (
            /* Groups List */
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <h4 className="font-bold text-sm text-white">Existing Groups ({groups.length})</h4>
                <button
                  onClick={() => setIsCreating(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-lg transition-all shadow-md"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Group
                </button>
              </div>

              {loadingGroups ? (
                <div className="text-center py-12 text-sm text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
                  Fetching groups...
                </div>
              ) : groups.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl space-y-2 bg-slate-950/40">
                  <Users className="h-8 w-8 text-slate-600 mx-auto" />
                  <p className="text-xs font-bold text-slate-300">No Groups Found</p>
                  <p className="text-[10px] text-slate-500">Create a group of warriors to assign leads in bulk easily.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {groups.map(group => (
                    <div 
                      key={group.group_name} 
                      className="border border-slate-800 rounded-xl p-4 bg-[#080E1E] hover:border-slate-700 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <h5 className="font-bold text-sm text-white capitalize">{group.group_name}</h5>
                          <button
                            onClick={() => handleDeleteGroup(group.group_name)}
                            className="p-1 text-slate-400 hover:text-rose-400 rounded-md hover:bg-rose-950/40 transition-colors"
                            title="Delete Group"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {group.description && (
                          <p className="text-xs text-slate-400 mt-1 leading-normal">{group.description}</p>
                        )}
                        <p className="text-[9px] text-slate-500 font-medium uppercase mt-2">
                          Created by: {group.created_by || 'Unknown'}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/80">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                          Members ({group.warriors?.length || 0})
                        </span>
                        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                          {group.warriors?.map(m => (
                            <span 
                              key={m.warrior_email}
                              className="text-[9px] font-semibold bg-cyan-950/60 border border-cyan-800/40 text-cyan-300 px-1.5 py-0.5 rounded capitalize"
                              title={m.warrior_email}
                            >
                              {m.warrior_full_name.toLowerCase()}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
