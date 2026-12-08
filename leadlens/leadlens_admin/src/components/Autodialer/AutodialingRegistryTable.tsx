"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Users,
  Phone,
  PhoneCall,
  Clock,
  CheckCircle2,
  Search,
  Filter,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  X,
  UserCheck,
  AlertCircle,
  Eye,
  Target,
  Activity,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  AutodialerAgentItem,
  AutodialerAgentsResponse,
  AutodialerAgentsQueryParams,
  AutodialerAgentsSortField,
  DashboardFiltersResponse,
} from "@/types/api";
import { getAutodialerAgents, getDashboardFilters } from "@/lib/api";
import { formatNumber, formatDuration, getTodayInTimezone, subtractDays } from "@/lib/formatters";
import { DateRangePopover } from "@/components/Dashboard/DateRangePopover";
import { FilterDropdownPopover, FilterOption } from "@/components/Dashboard/FilterDropdownPopover";
import { useSession } from "@/lib/session";
import { AutodialerAgentDetailsModal } from "./AutodialerAgentDetailsModal";

interface AutodialingRegistryTableProps {
  initialFrom?: string;
  initialTo?: string;
}

function getInitials(name: string): string {
  if (!name) return "AG";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function SortIndicator({
  field,
  currentSort,
  order,
}: {
  field: AutodialerAgentsSortField;
  currentSort: AutodialerAgentsSortField;
  order: "asc" | "desc";
}) {
  if (currentSort !== field) {
    return <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 opacity-60" />;
  }
  return order === "asc" ? (
    <ArrowUp className="w-3.5 h-3.5 text-blue-400" />
  ) : (
    <ArrowDown className="w-3.5 h-3.5 text-blue-400" />
  );
}

export function AutodialingRegistryTable({
  initialFrom,
  initialTo,
}: AutodialingRegistryTableProps) {
  const { session } = useSession();
  const timezone = session?.organization?.timezone || "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);
  const defaultFrom = initialFrom || subtractDays(todayStr, 7);
  const defaultTo = initialTo || todayStr;

  // Filter States
  const [from, setFrom] = useState<string>(defaultFrom);
  const [to, setTo] = useState<string>(defaultTo);
  const [search, setSearch] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [role, setRole] = useState<string | null>(null);
  const [designationId, setDesignationId] = useState<number | null>(null);
  const [managerId, setManagerId] = useState<number | null>(null);

  // Pagination & Sorting States
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [sortBy, setSortBy] = useState<AutodialerAgentsSortField>("placed_calls");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Data & Network States
  const [data, setData] = useState<AutodialerAgentsResponse | null>(null);
  const [filtersData, setFiltersData] = useState<DashboardFiltersResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<AutodialerAgentItem | null>(null);

  // Debounce search input (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [search]);

  // Load designation & manager options
  useEffect(() => {
    getDashboardFilters()
      .then(setFiltersData)
      .catch((err) => {
        console.warn("Could not load dashboard filter options:", err);
      });
  }, []);

  // Fetch autodialer agents data
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: AutodialerAgentsQueryParams = {
        from,
        to,
        search: debouncedSearch.trim() || undefined,
        role: role || undefined,
        designation_id: designationId || undefined,
        manager_id: managerId || undefined,
        page,
        page_size: pageSize,
        sort_by: sortBy,
        sort_order: sortOrder,
      };

      const res = await getAutodialerAgents(params);
      setData(res);
      setLastUpdated(
        new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
      );
    } catch (err: any) {
      console.error("Failed to load autodialer agents registry:", err);
      setError(err.message || "Failed to load autodialer agents data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [from, to, debouncedSearch, role, designationId, managerId, page, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Sorting click handler
  const handleSort = (field: AutodialerAgentsSortField) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
    setPage(1);
  };

  // Date range change
  const handleDateChange = (newFrom: string, newTo: string) => {
    setFrom(newFrom);
    setTo(newTo);
    setPage(1);
  };

  // Role options for filter popover
  const roleOptions: FilterOption[] = [
    { id: null, label: "All Roles" },
    { id: 1, label: "Super Admin", subtitle: "super_admin" },
    { id: 2, label: "Admin", subtitle: "admin" },
    { id: 3, label: "Employee", subtitle: "employee" },
  ];

  const handleRoleSelect = (selectedId: number | null) => {
    if (selectedId === 1) setRole("super_admin");
    else if (selectedId === 2) setRole("admin");
    else if (selectedId === 3) setRole("employee");
    else setRole(null);
    setPage(1);
  };

  const selectedRoleId = useMemo(() => {
    if (role === "super_admin") return 1;
    if (role === "admin") return 2;
    if (role === "employee") return 3;
    return null;
  }, [role]);

  // Designation options
  const designationOptions: FilterOption[] = useMemo(() => {
    const list: FilterOption[] = [{ id: null, label: "All Designations" }];
    if (filtersData?.designations) {
      filtersData.designations.forEach((d) => {
        list.push({ id: d.id, label: d.title });
      });
    }
    return list;
  }, [filtersData]);

  // Manager options
  const managerOptions: FilterOption[] = useMemo(() => {
    const list: FilterOption[] = [{ id: null, label: "All Managers" }];
    if (filtersData?.managers) {
      filtersData.managers.forEach((m) => {
        list.push({ id: m.id, label: m.full_name, subtitle: m.designation_title });
      });
    }
    return list;
  }, [filtersData]);

  // Reset all filters
  const hasActiveFilters = Boolean(
    search || role || designationId !== null || managerId !== null
  );

  const handleClearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setRole(null);
    setDesignationId(null);
    setManagerId(null);
    setPage(1);
  };

  // Pagination metrics
  const pagination = data?.pagination;
  const totalRecords = pagination?.total_records ?? 0;
  const totalPages = Math.max(pagination?.total_pages ?? 1, 1);
  const currentPage = pagination?.page ?? page;
  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalRecords);

  const summary = data?.summary;
  const items = data?.items || [];

  return (
    <div className="space-y-6">
      {/* 1. Summary KPI Cards - Exact Employee Registry format */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
        {/* Total Agents */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Dialing Agents
            </div>
            <div className="text-xl font-bold text-slate-100 tracking-tight">
              {formatNumber(summary?.total_agents ?? 0)}
            </div>
          </div>
        </div>

        {/* Assigned Leads */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Assigned Leads
            </div>
            <div className="text-xl font-bold text-slate-100 tracking-tight">
              {formatNumber(summary?.total_assigned_leads ?? 0)}
            </div>
          </div>
        </div>

        {/* Placed Calls */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
            <Phone className="w-5 h-5 text-sky-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Placed Calls
            </div>
            <div className="text-xl font-bold text-slate-100 tracking-tight">
              {formatNumber(summary?.total_placed_calls ?? 0)}
            </div>
          </div>
        </div>

        {/* Connected Calls */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Connected
            </div>
            <div className="text-xl font-bold text-emerald-400 tracking-tight">
              {formatNumber(summary?.total_connected_calls ?? 0)}
            </div>
            <div className="text-[10px] text-slate-400 font-medium">
              {summary?.overall_connect_rate_pct ?? 0}% reach
            </div>
          </div>
        </div>

        {/* Converted Calls */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Converted
            </div>
            <div className="text-xl font-bold text-amber-400 tracking-tight">
              {formatNumber(summary?.total_converted_calls ?? 0)}
            </div>
            <div className="text-[10px] text-slate-400 font-medium">
              {summary?.overall_conversion_rate_pct ?? 0}% conv
            </div>
          </div>
        </div>

        {/* Talk Duration */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Talk Time
            </div>
            <div className="text-xl font-bold text-slate-100 tracking-tight">
              {formatDuration(summary?.total_talk_time_seconds ?? 0)}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-[#070D19] border border-slate-800/80 shadow-md space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search autodialer agent by name, email, or phone..."
              className="w-full pl-10 pr-9 py-2 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-colors"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns & Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Date Range Popover */}
            <DateRangePopover
              from={from}
              to={to}
              timezone={timezone}
              onApply={handleDateChange}
            />

            {/* Role Filter */}
            <FilterDropdownPopover
              defaultLabel="All Roles"
              options={roleOptions}
              selectedId={selectedRoleId}
              onSelect={handleRoleSelect}
            />

            {/* Designation Filter */}
            <FilterDropdownPopover
              defaultLabel="All Designations"
              options={designationOptions}
              selectedId={designationId}
              onSelect={(id) => {
                setDesignationId(id);
                setPage(1);
              }}
            />

            {/* Manager Filter */}
            <FilterDropdownPopover
              defaultLabel="All Managers"
              options={managerOptions}
              selectedId={managerId}
              onSelect={(id) => {
                setManagerId(id);
                setPage(1);
              }}
            />

            {/* Refresh Button */}
            <button
              onClick={() => fetchData()}
              disabled={loading}
              title="Refresh autodialer agent records"
              className="p-2 rounded-xl border border-slate-700/60 bg-[#0B1324] hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-blue-400" : ""}`} />
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
            <span className="text-[11px] text-slate-400 font-medium">Active Filters:</span>
            {search && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/30 text-blue-300 text-[11px]">
                Search: &quot;{search}&quot;
                <button onClick={() => setSearch("")} className="ml-1 hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {role && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[11px]">
                Role: {role}
                <button onClick={() => setRole(null)} className="ml-1 hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {designationId !== null && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">
                Designation: {designationOptions.find((d) => d.id === designationId)?.label}
                <button onClick={() => setDesignationId(null)} className="ml-1 hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {managerId !== null && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-[11px]">
                Manager: {managerOptions.find((m) => m.id === managerId)?.label}
                <button onClick={() => setManagerId(null)} className="ml-1 hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <button
              onClick={handleClearFilters}
              className="text-[11px] text-slate-400 hover:text-red-400 transition-colors ml-auto cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* 3. Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/50 text-red-200 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchData()}
            className="px-2.5 py-1 rounded bg-red-500/20 hover:bg-red-500/30 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4. Tabular Data View */}
      <div className="rounded-2xl bg-[#070D19] border border-slate-800/80 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/90 bg-[#0B1324]/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider select-none">
                {/* Agent / Employee */}
                <th
                  onClick={() => handleSort("full_name")}
                  className="py-3.5 px-4 cursor-pointer hover:text-white hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center space-x-1.5">
                    <span>Agent</span>
                    <SortIndicator field="full_name" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Role & Designation */}
                <th className="py-3.5 px-4">Role & Hierarchy</th>

                {/* Session Status */}
                <th className="py-3.5 px-4">Live Session</th>

                {/* Leads Progress */}
                <th
                  onClick={() => handleSort("disposed_pct")}
                  className="py-3.5 px-4 cursor-pointer hover:text-white hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center space-x-1.5">
                    <span>Leads Funnel</span>
                    <SortIndicator field="disposed_pct" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Placed Calls */}
                <th
                  onClick={() => handleSort("placed_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Calls (Dialed / Conn.)</span>
                    <SortIndicator field="placed_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Talk Duration */}
                <th
                  onClick={() => handleSort("total_talk_time_seconds")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Talk Time & AHT</span>
                    <SortIndicator field="total_talk_time_seconds" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Converted */}
                <th
                  onClick={() => handleSort("converted_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Conversions</span>
                    <SortIndicator field="converted_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Actions */}
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading && items.length === 0 ? (
                // Skeletons
                [...Array(6)].map((_, i) => (
                  <tr key={i} className="animate-pulse bg-[#080E1E]">
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-800" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 bg-slate-800 rounded w-28" />
                          <div className="h-2.5 bg-slate-800 rounded w-36" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4"><div className="h-3 bg-slate-800 rounded w-24" /></td>
                    <td className="py-4 px-4"><div className="h-3 bg-slate-800 rounded w-20" /></td>
                    <td className="py-4 px-4"><div className="h-3 bg-slate-800 rounded w-28" /></td>
                    <td className="py-4 px-4"><div className="h-3 bg-slate-800 rounded w-20 ml-auto" /></td>
                    <td className="py-4 px-4"><div className="h-3 bg-slate-800 rounded w-24 ml-auto" /></td>
                    <td className="py-4 px-4"><div className="h-3 bg-slate-800 rounded w-16 ml-auto" /></td>
                    <td className="py-4 px-4"><div className="h-6 bg-slate-800 rounded w-16 mx-auto" /></td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 bg-[#080E1E]">
                    <div className="max-w-sm mx-auto space-y-2">
                      <UserCheck className="w-8 h-8 text-slate-500 mx-auto" />
                      <div className="text-sm font-semibold text-slate-200">
                        No autodialer agents found
                      </div>
                      <p className="text-xs text-slate-500">
                        No agents match the selected date range and filter criteria.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((agent) => {
                  const isRunning = agent.session_status === "running";
                  const isPaused = agent.session_status === "paused";

                  return (
                    <tr
                      key={agent.user_id}
                      onClick={() => setSelectedAgent(agent)}
                      className="hover:bg-[#0C1527] transition-colors cursor-pointer group"
                    >
                      {/* Agent Name & Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="relative">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold flex items-center justify-center shrink-0 shadow-sm text-xs">
                              {getInitials(agent.full_name)}
                            </div>
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#070D19] ${
                                isRunning
                                  ? "bg-emerald-400 animate-pulse"
                                  : isPaused
                                  ? "bg-amber-400"
                                  : "bg-slate-500"
                              }`}
                            />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-100 group-hover:text-blue-400 transition-colors">
                              {agent.full_name}
                            </div>
                            <div className="text-[11px] text-slate-400">{agent.email}</div>
                            {agent.phone && (
                              <div className="text-[10px] text-slate-500 font-mono">{agent.phone}</div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Role & Hierarchy */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-1.5">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                                agent.role === "super_admin"
                                  ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                                  : agent.role === "admin"
                                  ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700/60"
                              }`}
                            >
                              {agent.role}
                            </span>
                          </div>
                          <div className="text-slate-300 text-xs font-medium">
                            {agent.designation_title || "No Designation"}
                          </div>
                          {agent.manager_name && (
                            <div className="text-[11px] text-slate-400">
                              Reports to: <span className="text-slate-300">{agent.manager_name}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Live Session Status */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              isRunning
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                : isPaused
                                ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                                : "bg-slate-800 text-slate-400 border-slate-700"
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            <span>{agent.session_status || "offline"}</span>
                          </span>

                          <div className="text-[10px] text-slate-400">
                            {agent.total_sessions_count} sessions
                            {agent.total_paused_seconds > 0 && (
                              <span> · {formatDuration(agent.total_paused_seconds)} paused</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Leads Funnel & Progress */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5 min-w-[150px]">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-300 font-semibold">
                              {formatNumber(agent.completed_leads)} / {formatNumber(agent.assigned_leads)}
                            </span>
                            <span className="text-cyan-400 font-mono font-bold">
                              {agent.disposed_pct}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-cyan-400 rounded-full transition-all"
                              style={{ width: `${Math.min(100, Math.max(0, agent.disposed_pct))}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center justify-between">
                            <span>{agent.retry_leads} retry queue</span>
                            <span>{agent.pending_leads} pending</span>
                          </div>
                        </div>
                      </td>

                      {/* Placed & Connected Calls */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-100">
                            {formatNumber(agent.placed_calls)}
                            <span className="text-slate-400 font-normal"> / {formatNumber(agent.connected_calls)}</span>
                          </div>
                          <span className="inline-block text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20 font-mono">
                            {agent.connect_rate_pct}% Reach
                          </span>
                        </div>
                      </td>

                      {/* Talk Duration & AHT */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-100">
                            {formatDuration(agent.total_talk_time_seconds)}
                          </div>
                          <div className="text-[10px] text-purple-400 font-medium">
                            Avg {formatDuration(agent.avg_talk_time_seconds, "mmss")} / call
                          </div>
                        </div>
                      </td>

                      {/* Conversions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="space-y-0.5">
                          <div className="font-bold text-amber-400">
                            {formatNumber(agent.converted_calls)}
                            <span className="text-[11px] text-slate-400 font-normal"> ({agent.conversion_rate_pct}%)</span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {agent.interested_calls} interest · {agent.callback_calls} callback
                          </div>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedAgent(agent)}
                          className="px-2.5 py-1.5 bg-[#0B1324] hover:bg-slate-800 text-slate-200 hover:text-white rounded-xl border border-slate-700/60 text-xs font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-400" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 5. Pagination Bar */}
        <div className="p-4 border-t border-slate-800/90 bg-[#0B1324]/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center space-x-2">
            <span>
              Showing <strong className="text-white">{startRecord}</strong> to{" "}
              <strong className="text-white">{endRecord}</strong> of{" "}
              <strong className="text-white">{totalRecords}</strong> autodialer agents
            </span>
            {lastUpdated && (
              <span className="hidden md:inline text-slate-500">· Updated at {lastUpdated}</span>
            )}
          </div>

          <div className="flex items-center space-x-3">
            {/* Page Size Selector */}
            <div className="flex items-center space-x-1.5">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-[#0B1324] border border-slate-700/60 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>per page</span>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center space-x-1">
              <button
                onClick={() => setPage(1)}
                disabled={currentPage <= 1 || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#080E1E] hover:bg-slate-800 disabled:opacity-40 text-slate-300 disabled:cursor-not-allowed transition-colors"
                title="First Page"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage <= 1 || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#080E1E] hover:bg-slate-800 disabled:opacity-40 text-slate-300 disabled:cursor-not-allowed transition-colors"
                title="Previous Page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <span className="px-3 py-1 text-slate-300 font-semibold">
                Page {currentPage} of {totalPages}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage >= totalPages || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#080E1E] hover:bg-slate-800 disabled:opacity-40 text-slate-300 disabled:cursor-not-allowed transition-colors"
                title="Next Page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setPage(totalPages)}
                disabled={currentPage >= totalPages || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#080E1E] hover:bg-slate-800 disabled:opacity-40 text-slate-300 disabled:cursor-not-allowed transition-colors"
                title="Last Page"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 6. Agent Details Inspector Modal */}
      <AutodialerAgentDetailsModal
        agent={selectedAgent}
        isOpen={Boolean(selectedAgent)}
        onClose={() => setSelectedAgent(null)}
      />
    </div>
  );
}
