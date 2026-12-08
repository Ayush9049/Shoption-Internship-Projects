"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  X,
  Users,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Phone,
  PhoneCall,
  PhoneOff,
  Clock,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { ActiveAgentItem, ActiveAgentsDrilldownResponse } from "@/types/call-log";
import { fetchActiveAgentsDrilldown } from "@/lib/call-log-api";
import { formatCallDuration, formatISTDate, formatIndianNumber } from "@/lib/date-utils";

interface ActiveAgentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  managerId?: number | null;
  dashboardRange?: {
    range?: string;
    from?: string;
    to?: string;
  };
}

type SortField = "total_calls" | "answered_calls" | "missed_calls" | "talk_time_seconds" | "full_name";

export function ActiveAgentsModal({
  isOpen,
  onClose,
  managerId = null,
  dashboardRange,
}: ActiveAgentsModalProps) {
  const [data, setData] = useState<ActiveAgentsDrilldownResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "all">("active");
  const [sortBy, setSortBy] = useState<SortField>("total_calls");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [statusDropOpen, setStatusDropOpen] = useState(false);
  const [pageSizeDropOpen, setPageSizeDropOpen] = useState(false);
  const statusDropRef = useRef<HTMLDivElement>(null);
  const pageSizeDropRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (statusDropRef.current && !statusDropRef.current.contains(e.target as Node)) setStatusDropOpen(false);
      if (pageSizeDropRef.current && !pageSizeDropRef.current.contains(e.target as Node)) setPageSizeDropOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    if (isOpen) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      setSearchInput("");
      setDebouncedSearch("");
      setStatusFilter("active");
      setSortBy("total_calls");
      setSortOrder("desc");
      setPage(1);
    } else {
      abortControllerRef.current?.abort();
    }
  }, [isOpen]);

  const fetchAgents = useCallback(async () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const activeRange = dashboardRange?.range === "custom" ? undefined : dashboardRange?.range;
      const res = await fetchActiveAgentsDrilldown({
        status: statusFilter,
        range: activeRange,
        from: dashboardRange?.from,
        to: dashboardRange?.to,
        manager_id: managerId || undefined,
        search: debouncedSearch.length >= 3 ? debouncedSearch : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: pageSize,
      }, controller.signal);

      if (controller.signal.aborted) return;
      setData(res);
    } catch (err: any) {
      if (controller.signal.aborted) return;
      setError(err?.message || "Failed to load agents");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [statusFilter, sortBy, sortOrder, page, pageSize, debouncedSearch, managerId, dashboardRange?.range, dashboardRange?.from, dashboardRange?.to]);

  useEffect(() => {
    if (isOpen) fetchAgents();
  }, [isOpen, fetchAgents]);

  if (!isOpen) return null;

  const items = data?.items || [];
  const totalRecords = data?.pagination.total_records || 0;
  const totalPages = data?.pagination.total_pages || 1;
  const summary = data?.summary;

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((o) => (o === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
    setPage(1);
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortBy !== field) return <ChevronDown className="w-3 h-3 text-slate-600 ml-1" />;
    return sortOrder === "asc"
      ? <ArrowUp className="w-3 h-3 text-blue-400 ml-1" />
      : <ArrowDown className="w-3 h-3 text-blue-400 ml-1" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="bg-[#080E1E] border border-slate-800 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/80 bg-[#0B1324] flex items-center justify-between gap-4 shrink-0 rounded-t-2xl">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl border flex items-center justify-center bg-cyan-500/15 text-cyan-400 border-cyan-500/30">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Active Agents</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Agents who made or received calls in this period
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Pills */}
        {summary && (
          <div className="px-5 py-3 border-b border-slate-800/70 bg-[#070D1C] flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs font-semibold text-cyan-300">
              <Users className="w-3.5 h-3.5" />
              <span>Active: <strong>{summary.active_agents}</strong> / {summary.total_agents}</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-xs font-semibold text-blue-300">
              <Phone className="w-3.5 h-3.5" />
              <span>Total Calls: <strong>{formatIndianNumber(summary.total_calls)}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-300">
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Answered: <strong>{formatIndianNumber(summary.answered_calls)}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-300">
              <PhoneOff className="w-3.5 h-3.5" />
              <span>Missed: <strong>{formatIndianNumber(summary.missed_calls)}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-500/30 bg-purple-500/10 text-xs font-semibold text-purple-300">
              <Clock className="w-3.5 h-3.5" />
              <span>Talk Time: <strong>{formatCallDuration(summary.talk_time_seconds)}</strong></span>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="px-5 py-3 border-b border-slate-800/70 bg-[#070D1C] flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search agent name (min 3 chars)..."
              className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition"
            />
            {searchInput && (
              <button type="button" onClick={() => setSearchInput("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Status Filter */}
            <div ref={statusDropRef} className="relative">
              <button
                type="button"
                onClick={() => setStatusDropOpen((o) => !o)}
                className="flex items-center gap-1.5 bg-[#050C1A] border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 font-medium focus:outline-none cursor-pointer"
              >
                <span>{statusFilter === "active" ? "Active Only" : "All Agents"}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 shrink-0 transition-transform ${statusDropOpen ? "rotate-180" : ""}`} />
              </button>
              {statusDropOpen && (
                <div className="absolute top-full right-0 mt-1 bg-[#050C1A] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[120px]">
                  {([{ v: "active" as const, l: "Active Only" }, { v: "all" as const, l: "All Agents" }]).map(({ v, l }) => (
                    <button key={v} type="button"
                      onClick={() => { setStatusFilter(v); setPage(1); setStatusDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${statusFilter === v ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                    >
                      <span>{l}</span>
                      {statusFilter === v && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Result count */}
            <div className="text-xs text-slate-400">
              <strong className="text-slate-200">{totalRecords}</strong> agents
            </div>

            {/* Refresh */}
            <button
              type="button"
              onClick={fetchAgents}
              disabled={loading}
              className="p-1.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto overflow-x-auto min-h-[300px]">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center space-y-3 text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
              <span className="text-xs font-semibold">Loading agents...</span>
            </div>
          ) : error ? (
            <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
              <div className="text-sm font-semibold text-rose-300">{error}</div>
              <button type="button" onClick={fetchAgents} className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white font-medium transition cursor-pointer">Retry</button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-400">
                <Users className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-slate-200">No agents found</div>
              <p className="text-xs text-slate-400">No agents match the selected filters for this period.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1324]/70 text-slate-400 sticky top-0 backdrop-blur z-10 text-[11px] uppercase tracking-wider font-semibold">
                  <th className="py-2.5 px-4">
                    <button type="button" onClick={() => handleSort("full_name")} className="flex items-center cursor-pointer hover:text-white transition">
                      Agent <SortIcon field="full_name" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4">
                    <button type="button" onClick={() => handleSort("total_calls")} className="flex items-center cursor-pointer hover:text-white transition">
                      Total Calls <SortIcon field="total_calls" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4">
                    <button type="button" onClick={() => handleSort("answered_calls")} className="flex items-center cursor-pointer hover:text-white transition">
                      Answered <SortIcon field="answered_calls" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4">
                    <button type="button" onClick={() => handleSort("missed_calls")} className="flex items-center cursor-pointer hover:text-white transition">
                      Missed <SortIcon field="missed_calls" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4">Answer Rate</th>
                  <th className="py-2.5 px-4">
                    <button type="button" onClick={() => handleSort("talk_time_seconds")} className="flex items-center cursor-pointer hover:text-white transition">
                      Talk Time <SortIcon field="talk_time_seconds" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4">Last Call</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {items.map((agent: ActiveAgentItem) => (
                  <tr key={agent.id} className="hover:bg-slate-800/40 transition">
                    {/* Agent */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-100 truncate max-w-[180px]">{agent.full_name}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[180px]">{agent.designation_title || "—"}</div>
                      {agent.manager_name && (
                        <div className="text-[10px] text-slate-500 truncate max-w-[180px]">↳ {agent.manager_name}</div>
                      )}
                    </td>

                    {/* Total Calls */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-200">{formatIndianNumber(agent.total_calls)}</div>
                      <div className="text-[10px] text-slate-500">
                        ↑{agent.outgoing_calls} ↓{agent.incoming_calls}
                      </div>
                    </td>

                    {/* Answered */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        <PhoneCall className="w-3 h-3" />
                        {formatIndianNumber(agent.answered_calls)}
                      </span>
                    </td>

                    {/* Missed */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                        <PhoneOff className="w-3 h-3" />
                        {formatIndianNumber(agent.missed_calls)}
                      </span>
                    </td>

                    {/* Answer Rate */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full"
                            style={{ width: `${Math.min(100, agent.answer_rate_pct)}%` }}
                          />
                        </div>
                        <span className="text-slate-300 font-mono text-[11px]">{agent.answer_rate_pct.toFixed(1)}%</span>
                      </div>
                    </td>

                    {/* Talk Time */}
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-300 text-[11px]">
                      {formatCallDuration(agent.talk_time_seconds)}
                    </td>

                    {/* Last Call */}
                    <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-400">
                      {agent.last_call_at ? formatISTDate(agent.last_call_at) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3 border-t border-slate-800/80 bg-[#0B1324] flex flex-wrap items-center justify-between gap-3 shrink-0 rounded-b-2xl">
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <span>Show</span>
            <div ref={pageSizeDropRef} className="relative">
              <button type="button" onClick={() => setPageSizeDropOpen((o) => !o)}
                className="flex items-center gap-1 bg-[#050C1A] border border-slate-700/80 rounded-lg px-2 py-1 text-xs text-white focus:outline-none cursor-pointer"
              >
                <span>{pageSize}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${pageSizeDropOpen ? "rotate-180" : ""}`} />
              </button>
              {pageSizeDropOpen && (
                <div className="absolute bottom-full left-0 mb-1 bg-[#050C1A] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden min-w-[60px]">
                  {[10, 25, 50].map((n) => (
                    <button key={n} type="button"
                      onClick={() => { setPageSize(n); setPage(1); setPageSizeDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer transition-colors ${pageSize === n ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                    >
                      <span>{n}</span>
                      {pageSize === n && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span>per page</span>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400 font-mono">
              Page <strong className="text-slate-200">{page}</strong> of <strong className="text-slate-200">{totalPages}</strong>
            </span>
            <div className="flex items-center space-x-1">
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || loading}
                className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages || loading}
                className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button type="button" onClick={onClose}
                className="ml-3 px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
