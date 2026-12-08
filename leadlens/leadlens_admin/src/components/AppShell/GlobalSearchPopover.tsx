"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Search, User, Building2, X, Loader2, ExternalLink, Check, Trash2, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { DashboardEmployee, LeadSearchResult } from "@/types/api";
import { searchLeads } from "@/lib/api";
import { useSession } from "@/lib/session";

export interface GlobalSearchPopoverProps {
  employees: DashboardEmployee[];
  selectedEmployeeId?: number | null;
  onSelectEmployee?: (id: number | null) => void;
  placeholder?: string;
  className?: string;
}

export function GlobalSearchPopover({
  employees = [],
  selectedEmployeeId = null,
  onSelectEmployee,
  placeholder = "Search by lead, number, employee…",
  className = "",
}: GlobalSearchPopoverProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"all" | "leads" | "employees">("all");
  const [leadResults, setLeadResults] = useState<LeadSearchResult[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const { can, hasOrgFeature } = useSession();
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const resultsContainerRef = useRef<HTMLDivElement>(null);

  // Identify currently selected employee
  const selectedEmployee = useMemo(() => {
    if (!selectedEmployeeId) return null;
    return employees.find((e) => e.id === Number(selectedEmployeeId)) || null;
  }, [employees, selectedEmployeeId]);

  // Load recent searches from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("leadlens_recent_searches");
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  const saveRecentSearch = useCallback(
    (term: string) => {
      if (!term.trim()) return;
      const updated = [term.trim(), ...recentSearches.filter((s) => s.toLowerCase() !== term.trim().toLowerCase())].slice(0, 5);
      setRecentSearches(updated);
      try {
        localStorage.setItem("leadlens_recent_searches", JSON.stringify(updated));
      } catch (e) {}
    },
    [recentSearches]
  );

  const removeRecentSearch = useCallback(
    (term: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const updated = recentSearches.filter((s) => s !== term);
      setRecentSearches(updated);
      try {
        localStorage.setItem("leadlens_recent_searches", JSON.stringify(updated));
      } catch (err) {}
    },
    [recentSearches]
  );

  const clearAllRecent = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentSearches([]);
    try {
      localStorage.removeItem("leadlens_recent_searches");
    } catch (err) {}
  }, []);

  // Keyboard shortcut listener for Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setHighlightedIndex(-1);
    }
  }, [isOpen]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced lead search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setLeadResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      const canViewLeads = (can("view_leads") || can("manage_leads")) && hasOrgFeature("auto_dialer");
      // Even if permission is restricted, attempt search with fallback
      setLoading(true);
      try {
        const results = await searchLeads(trimmed);
        setLeadResults(results);
      } catch (e) {
        setLeadResults([]);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query, can, hasOrgFeature]);

  // Filter employees client-side
  const matchingEmployees = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      // When query is empty, show all employees ONLY if on "employees" tab
      return activeTab === "employees" ? employees : [];
    }
    return employees.filter(
      (e) =>
        e.full_name.toLowerCase().includes(trimmed) ||
        (e.designation_title && e.designation_title.toLowerCase().includes(trimmed)) ||
        String(e.id).includes(trimmed)
    );
  }, [employees, query, activeTab]);

  // Filter visible lists according to tab
  const visibleEmployees = useMemo(() => {
    if (activeTab === "leads") return [];
    return matchingEmployees;
  }, [activeTab, matchingEmployees]);

  const visibleLeads = useMemo(() => {
    if (activeTab === "employees") return [];
    return leadResults;
  }, [activeTab, leadResults]);

  // Flattened actionable items for keyboard navigation
  const flatItems = useMemo(() => {
    if (!query.trim() && recentSearches.length > 0 && activeTab !== "employees") {
      return recentSearches.map((s) => ({ type: "recent" as const, data: s }));
    }
    const items: Array<{ type: "employee" | "lead"; data: any }> = [];
    visibleEmployees.forEach((emp) => items.push({ type: "employee", data: emp }));
    visibleLeads.forEach((lead) => items.push({ type: "lead", data: lead }));
    return items;
  }, [query, recentSearches, activeTab, visibleEmployees, visibleLeads]);

  // Handle employee click
  const handleSelectEmployee = (emp: DashboardEmployee) => {
    saveRecentSearch(emp.full_name);
    setIsOpen(false);
    setQuery("");

    if (onSelectEmployee) {
      onSelectEmployee(emp.id);
    } else {
      router.push(`/employees/${emp.id}`);
    }
  };

  // Handle lead click
  const handleSelectLead = (lead: LeadSearchResult) => {
    saveRecentSearch(lead.name);
    setIsOpen(false);
    setQuery("");
    router.push(`/auto-dialer/leads?search=${encodeURIComponent(lead.name)}`);
  };

  // Handle selecting from keyboard navigation
  const handleKeyDownInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < flatItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : flatItems.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < flatItems.length) {
        const item = flatItems[highlightedIndex];
        if (item.type === "recent") {
          setQuery(item.data);
        } else if (item.type === "employee") {
          handleSelectEmployee(item.data);
        } else if (item.type === "lead") {
          handleSelectLead(item.data);
        }
      } else if (query.trim()) {
        // If Enter pressed with no highlight, choose top result if available
        if (visibleEmployees.length > 0) {
          handleSelectEmployee(visibleEmployees[0]);
        } else if (visibleLeads.length > 0) {
          handleSelectLead(visibleLeads[0]);
        }
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className={`relative w-full sm:w-80 md:w-96 ${className}`} ref={popoverRef}>
      {/* Search Bar Input */}
      <div
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
        className={`flex items-center space-x-2 px-3 py-2 rounded-xl bg-[#0B1324] border text-slate-300 transition-all cursor-text text-xs shadow-sm ${
          isOpen
            ? "border-blue-500/80 ring-2 ring-blue-500/20"
            : "border-slate-700/60 hover:border-slate-500"
        }`}
      >
        <Search className="w-4 h-4 text-slate-400 shrink-0" />

        {/* Selected Employee Filter Pill (if an employee filter is active) */}
        {selectedEmployee && !query && (
          <div className="flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-blue-500/15 border border-blue-500/40 text-blue-300 text-[11px] font-medium shrink-0 animate-in fade-in">
            <User className="w-3 h-3 text-blue-400 shrink-0" />
            <span className="max-w-[110px] truncate">{selectedEmployee.full_name}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectEmployee?.(null);
              }}
              title="Clear employee filter"
              className="p-0.5 hover:text-white rounded hover:bg-blue-500/30 transition-colors ml-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
            setHighlightedIndex(-1);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDownInput}
          placeholder={selectedEmployee ? "Type to search another…" : placeholder}
          className="w-full bg-transparent text-slate-100 placeholder-slate-500 focus:outline-none text-xs"
        />

        {/* Clear query button */}
        {query && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setQuery("");
              inputRef.current?.focus();
            }}
            className="p-1 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Shortcut badge */}
        <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700 text-[10px] font-mono text-slate-400 select-none shrink-0">
          Ctrl K
        </kbd>
      </div>

      {/* Global Search Popover Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-full sm:w-96 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-50 p-3.5 space-y-3 animate-in fade-in zoom-in-95 duration-150">
          {/* Tabs */}
          <div className="flex items-center space-x-1.5 border-b border-slate-800 pb-2 text-xs font-semibold text-slate-400">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                activeTab === "all"
                  ? "bg-blue-600/20 text-blue-400 font-bold"
                  : "hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("leads")}
              className={`px-2.5 py-1 rounded-md transition-colors flex items-center space-x-1.5 ${
                activeTab === "leads"
                  ? "bg-blue-600/20 text-blue-400 font-bold"
                  : "hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <span>Leads</span>
              {query && visibleLeads.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-300">
                  {visibleLeads.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("employees")}
              className={`px-2.5 py-1 rounded-md transition-colors flex items-center space-x-1.5 ${
                activeTab === "employees"
                  ? "bg-blue-600/20 text-blue-400 font-bold"
                  : "hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <span>Employees</span>
              {query && visibleEmployees.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-300">
                  {visibleEmployees.length}
                </span>
              )}
            </button>

            {loading && (
              <div className="ml-auto flex items-center space-x-1 text-[11px] text-blue-400 animate-pulse">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Searching…</span>
              </div>
            )}
          </div>

          {/* Results List Container */}
          <div
            ref={resultsContainerRef}
            className="space-y-3 max-h-80 overflow-y-auto pr-1 divide-y divide-slate-800/50"
          >
            {/* Recent Searches (when query is empty and tab is all or leads) */}
            {!query.trim() && recentSearches.length > 0 && activeTab !== "employees" && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>Recent Searches</span>
                  <button
                    type="button"
                    onClick={clearAllRecent}
                    className="text-[10px] font-medium text-slate-500 hover:text-red-400 flex items-center space-x-1 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear all</span>
                  </button>
                </div>
                <div className="space-y-0.5">
                  {recentSearches.map((s, idx) => {
                    const isHighlighted = highlightedIndex === idx;
                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          setQuery(s);
                          inputRef.current?.focus();
                        }}
                        className={`group w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                          isHighlighted
                            ? "bg-slate-800 text-white"
                            : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                        }`}
                      >
                        <div className="flex items-center space-x-2 truncate">
                          <Search className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 shrink-0" />
                          <span className="truncate">{s}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => removeRecentSearch(s, e)}
                          title="Remove search"
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 rounded transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Empty state guidance when query is empty and no recent searches */}
            {!query.trim() && recentSearches.length === 0 && activeTab !== "employees" && (
              <div className="py-8 text-center space-y-2">
                <Search className="w-7 h-7 text-slate-600 mx-auto opacity-60" />
                <p className="text-xs text-slate-400 font-medium">Search leads or employees</p>
                <p className="text-[11px] text-slate-500">
                  Type a name, role, or phone number to find matching results.
                </p>
              </div>
            )}

            {/* Employees Group */}
            {visibleEmployees.length > 0 && (
              <div className="space-y-1 pt-1.5 first:pt-0">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2 py-1">
                  <span>Employees</span>
                  <span className="text-[10px] text-slate-600 font-normal">
                    {visibleEmployees.length} found
                  </span>
                </div>
                <div className="space-y-1">
                  {visibleEmployees.slice(0, activeTab === "employees" ? 20 : 5).map((emp, empIdx) => {
                    const flatIdx = empIdx;
                    const isHighlighted = highlightedIndex === flatIdx;
                    const isSelected = selectedEmployeeId === emp.id;

                    return (
                      <div
                        key={emp.id}
                        onClick={() => handleSelectEmployee(emp)}
                        className={`group flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-blue-950/40 border border-blue-500/40 text-blue-200"
                            : isHighlighted
                            ? "bg-slate-800 text-white"
                            : "hover:bg-slate-800/60 text-slate-200"
                        }`}
                      >
                        <div className="flex items-center space-x-3 truncate">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                              isSelected
                                ? "bg-blue-600 text-white border-blue-400"
                                : "bg-blue-600/20 border-blue-500/40 text-blue-400 group-hover:bg-blue-600/30"
                            }`}
                          >
                            <User className="w-4 h-4" />
                          </div>
                          <div className="truncate text-left">
                            <div className="text-xs font-bold text-slate-100 flex items-center space-x-1.5 truncate">
                              <span className="truncate">{emp.full_name}</span>
                              {isSelected && (
                                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] bg-blue-500/20 text-blue-300 font-medium">
                                  <Check className="w-3 h-3 mr-0.5" /> Filtered
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              Employee • {emp.designation_title || "Member"}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center space-x-1 shrink-0 opacity-80 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/employees/${emp.id}`);
                              setIsOpen(false);
                            }}
                            title="View employee profile"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Leads Group */}
            {visibleLeads.length > 0 && (
              <div className="space-y-1 pt-2">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2 py-1">
                  <span>Leads</span>
                  <span className="text-[10px] text-slate-600 font-normal">
                    {visibleLeads.length} found
                  </span>
                </div>
                <div className="space-y-1">
                  {visibleLeads.slice(0, activeTab === "leads" ? 20 : 5).map((lead, leadIdx) => {
                    const flatIdx = visibleEmployees.length + leadIdx;
                    const isHighlighted = highlightedIndex === flatIdx;

                    return (
                      <div
                        key={lead.id}
                        onClick={() => handleSelectLead(lead)}
                        className={`group flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                          isHighlighted
                            ? "bg-slate-800 text-white"
                            : "hover:bg-slate-800/60 text-slate-200"
                        }`}
                      >
                        <div className="flex items-center space-x-3 truncate">
                          <div className="w-8 h-8 rounded-full bg-amber-600/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0 group-hover:bg-amber-600/30">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div className="truncate text-left">
                            <div className="text-xs font-bold text-slate-100 truncate">
                              {lead.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {lead.company_name || lead.phone || lead.status || "Lead"}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-300">
                            {lead.status || "Lead"}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Zero Results */}
            {query.trim() &&
              visibleEmployees.length === 0 &&
              visibleLeads.length === 0 &&
              !loading && (
                <div className="py-8 text-center space-y-1">
                  <div className="text-xs font-semibold text-slate-300">
                    No results found for &ldquo;{query}&rdquo;
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Check your spelling or try switching tabs to search other categories.
                  </div>
                </div>
              )}
          </div>

          {/* Footer tips */}
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500 px-1 select-none">
            <span className="flex items-center space-x-1">
              <span>Navigate:</span>
              <kbd className="px-1 py-0.2 bg-slate-800 border border-slate-700 rounded text-slate-400">↑</kbd>
              <kbd className="px-1 py-0.2 bg-slate-800 border border-slate-700 rounded text-slate-400">↓</kbd>
            </span>
            <span className="flex items-center space-x-1">
              <span>Select:</span>
              <kbd className="px-1 py-0.2 bg-slate-800 border border-slate-700 rounded text-slate-400">↵</kbd>
            </span>
            <span className="flex items-center space-x-1">
              <span>Close:</span>
              <kbd className="px-1 py-0.2 bg-slate-800 border border-slate-700 rounded text-slate-400">Esc</kbd>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
