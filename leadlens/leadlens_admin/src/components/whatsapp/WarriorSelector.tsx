import React, { useState, useEffect } from 'react';
import { useWarriors, WarriorGroup, fetchWarriorGroups } from '@/lib/warriors';
import { Users, Search, Check, AlertCircle, Loader2, Settings } from 'lucide-react';
import { GroupManagerModal } from './GroupManagerModal';

interface WarriorSelectorProps {
  selectedWarriors: string[];        // array of emails (name field)
  onChange: (selected: string[]) => void;
  disabled?: boolean;
}

export function WarriorSelector({ selectedWarriors, onChange, disabled = false }: WarriorSelectorProps) {
  const { warriors, loading, error } = useWarriors();
  const [search, setSearch] = useState('');
  
  // Groups states
  const [groups, setGroups] = useState<WarriorGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>('');
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

  const loadGroups = async () => {
    try {
      const data = await fetchWarriorGroups();
      setGroups(data);
    } catch (e) {
      console.error('Failed to load groups in selector:', e);
    }
  };

  useEffect(() => {
    if (!disabled) {
      loadGroups();
    }
  }, [disabled]);

  // Parse comma-separated search terms — match against full_name
  const searchTerms = search.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  const filtered = warriors
    .filter(w =>
      searchTerms.length === 0 ||
      searchTerms.some(term => w.full_name.toLowerCase().includes(term))
    )
    .sort((a, b) => {
      const aSelected = selectedWarriors.includes(a.name);
      const bSelected = selectedWarriors.includes(b.name);
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return 0;
    });

  const toggleWarrior = (email: string) => {
    if (selectedWarriors.includes(email)) {
      onChange(selectedWarriors.filter(w => w !== email));
    } else {
      onChange([...selectedWarriors, email]);
    }
    setSelectedGroup('');
  };

  const handleSelectAll = () => {
    const filteredEmails = filtered.map(w => w.name);
    const allFilteredSelected = filteredEmails.every(e => selectedWarriors.includes(e));
    if (allFilteredSelected) {
      onChange(selectedWarriors.filter(e => !filteredEmails.includes(e)));
    } else {
      const newSelection = Array.from(new Set([...selectedWarriors, ...filteredEmails]));
      onChange(newSelection);
    }
    setSelectedGroup('');
  };

  const handleGroupSelect = (groupName: string) => {
    setSelectedGroup(groupName);
    if (!groupName) {
      onChange([]);
      return;
    }
    const group = groups.find(g => g.group_name === groupName);
    if (group) {
      const emails = group.warriors.map(m => m.warrior_email);
      onChange(emails);
    }
  };

  const allFilteredSelected = filtered.length > 0 && filtered.every(w => selectedWarriors.includes(w.name));

  return (
    <div className={`bg-[#080E1E] border border-slate-800/80 rounded-xl p-5 shadow-xl space-y-4 transition-opacity duration-200 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4.5 w-4.5 text-cyan-400" />
          <h4 className="font-bold text-white text-sm">Assign Lead Warriors</h4>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
          {selectedWarriors.length} Selected
        </span>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-slate-400 py-2">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
          <span>Fetching real-time warriors...</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-sm text-amber-300 bg-amber-500/10 p-3 rounded-lg border border-amber-500/20">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Failed to load warriors. Please try again.</span>
        </div>
      )}

      {!loading && !error && (
        <div className="space-y-3">
          {/* Groups Selector and Manager trigger */}
          <div className="flex gap-2">
            <select
              value={selectedGroup}
              onChange={(e) => handleGroupSelect(e.target.value)}
              disabled={disabled}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 font-semibold text-slate-300 focus:outline-hidden focus:border-cyan-500 text-xs"
            >
              <option value="">Select Group (None)</option>
              {groups.map((group) => (
                <option key={group.group_name} value={group.group_name}>
                  {group.group_name} ({group.warriors?.length || 0})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setIsGroupModalOpen(true)}
              disabled={disabled}
              className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-lg transition-colors text-xs flex items-center gap-1 font-semibold"
              title="Manage Groups"
            >
              <Settings className="h-3.5 w-3.5 text-cyan-400" />
              Groups
            </button>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search by name, or paste comma-separated names..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              disabled={disabled}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 focus:outline-hidden focus:border-cyan-500 disabled:opacity-50"
            />
          </div>

          {/* Select All checkbox */}
          {filtered.length > 0 && (
            <label className="flex items-center gap-2.5 px-1 cursor-pointer select-none group">
              <div
                onClick={handleSelectAll}
                className={`h-5 w-5 rounded-md border flex items-center justify-center transition-all cursor-pointer ${
                  allFilteredSelected
                    ? 'bg-linear-to-r from-blue-600 to-cyan-600 border-cyan-500 text-white'
                    : 'border-slate-700 bg-slate-950 group-hover:border-cyan-500'
                }`}
              >
                {allFilteredSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </div>
              <span
                onClick={handleSelectAll}
                className="text-xs font-bold text-slate-300 group-hover:text-cyan-400 transition-colors"
              >
                Select All
              </span>
              <span className="ml-auto text-[10px] text-slate-500">
                {filtered.length} warrior{filtered.length !== 1 ? 's' : ''} shown
              </span>
            </label>
          )}

          {/* Scrollable selection list */}
          <div className="max-h-48 overflow-y-auto border border-slate-800 rounded-lg divide-y divide-slate-800/60 bg-slate-950/60 custom-scrollbar">
            {filtered.length === 0 ? (
              <div className="text-center py-6 text-sm text-slate-500">
                No warriors match your search.
              </div>
            ) : (
              filtered.map((warrior) => {
                const isSelected = selectedWarriors.includes(warrior.name);
                return (
                  <button
                    key={warrior.name}
                    type="button"
                    onClick={() => toggleWarrior(warrior.name)}
                    disabled={disabled}
                    className="w-full flex items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-800/40 transition-colors group disabled:hover:bg-transparent"
                  >
                    <div className="truncate">
                      <span className="font-medium text-slate-200 block truncate">
                        {warrior.full_name}
                      </span>
                      <span className="text-xs text-slate-500 truncate block">
                        {warrior.name}
                      </span>
                    </div>
                    <div className={`h-5 w-5 rounded-md border flex items-center justify-center transition-all shrink-0 ml-2 ${
                      isSelected
                        ? 'bg-linear-to-r from-blue-600 to-cyan-600 border-cyan-500 text-white'
                        : 'border-slate-700 bg-slate-900 group-hover:border-cyan-500'
                    }`}>
                      {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Group Manager Modal overlay */}
      <GroupManagerModal
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        onGroupsChanged={loadGroups}
      />
    </div>
  );
}
