"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Users,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Clock,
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
  Mail,
  Shield,
  Layers,
  Percent,
  Eye
} from "lucide-react";
import {
  EmployeeRegistryItem,
  EmployeeRegistryResponse,
  EmployeeRegistryQueryParams,
  EmployeeRegistrySortField,
  EmployeeRegistrySortOrder,
  DashboardFiltersResponse,
  DashboardDesignation,
  DashboardManager
} from "@/types/api";
import { getEmployeeRegistry, getDashboardFilters } from "@/lib/api";
import { formatNumber, formatDuration, getTodayInTimezone, subtractDays } from "@/lib/formatters";
import { DateRangePopover } from "@/components/Dashboard/DateRangePopover";
import { FilterDropdownPopover, FilterOption } from "@/components/Dashboard/FilterDropdownPopover";
import { useSession } from "@/lib/session";
import { EmployeeDetailsModal } from "./EmployeeDetailsModal";

interface EmployeeRegistryTableProps {
  initialFrom?: string;
  initialTo?: string;
}

export function EmployeeRegistryTable({
  initialFrom,
  initialTo,
}: EmployeeRegistryTableProps) {
  const { session } = useSession();
  const timezone = session?.organization?.timezone || "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);
  const defaultFrom = initialFrom || subtractDays(todayStr, 6);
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
  const [sortBy, setSortBy] = useState<EmployeeRegistrySortField>("total_calls");
  const [sortOrder, setSortOrder] = useState<EmployeeRegistrySortOrder>("desc");

  // Data & Network States
  const [data, setData] = useState<EmployeeRegistryResponse | null>(null);
  const [filtersData, setFiltersData] = useState<DashboardFiltersResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRegistryItem | null>(null);

  // Debounce search input (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset to page 1 on new search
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

  // Fetch registry data
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: EmployeeRegistryQueryParams = {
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

      const res = await getEmployeeRegistry(params);
      setData(res);
      setLastUpdated(new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }));
    } catch (err: any) {
      console.error("Failed to load employee registry:", err);
      setError(err.message || "Failed to load employee registry data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [from, to, debouncedSearch, role, designationId, managerId, page, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Sorting click handler
  const handleSort = (field: EmployeeRegistrySortField) => {
    if (sortBy === field) {
      // Toggle order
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

  return (
    <div className="space-y-6">
      {/* 1. Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Total Employees */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Employees
            </div>
            <div className="text-xl font-bold text-slate-100 tracking-tight">
              {formatNumber(summary?.total_employees ?? 0)}
            </div>
          </div>
        </div>

        {/* Total Calls */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
            <Phone className="w-5 h-5 text-sky-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Calls
            </div>
            <div className="text-xl font-bold text-slate-100 tracking-tight">
              {formatNumber(summary?.total_calls ?? 0)}
            </div>
          </div>
        </div>

        {/* Answered Calls */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Answered Calls
            </div>
            <div className="text-xl font-bold text-emerald-400 tracking-tight">
              {formatNumber(summary?.answered_calls ?? 0)}
            </div>
          </div>
        </div>

        {/* Missed Calls */}
        <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800/80 flex items-center space-x-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
            <PhoneOff className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Missed Calls
            </div>
            <div className="text-xl font-bold text-rose-400 tracking-tight">
              {formatNumber(summary?.missed_calls ?? 0)}
            </div>
            {(summary?.responded_calls !== undefined || summary?.unresponded_calls !== undefined) && (
              <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-1">
                <span className="text-emerald-400 font-semibold">{formatNumber(summary?.responded_calls ?? 0)} resp</span>
                <span>•</span>
                <span className="text-rose-400 font-semibold">{formatNumber(summary?.unresponded_calls ?? 0)} unresp</span>
              </div>
            )}
          </div>
        </div>

        {/* Total Talk Time */}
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
              placeholder="Search employee by name, email, or phone..."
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

            {/* Reporting Manager Filter */}
            <FilterDropdownPopover
              defaultLabel="All Managers"
              options={managerOptions}
              selectedId={managerId}
              onSelect={(id) => {
                setManagerId(id);
                setPage(1);
              }}
            />

            {/* Clear Filters */}
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 text-xs font-medium transition-colors"
                title="Reset all search filters"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            {/* Refresh Button */}
            <button
              onClick={() => fetchData()}
              disabled={loading}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-700/60 bg-[#0B1324] text-slate-300 hover:text-white hover:border-slate-500 text-xs font-medium transition-colors disabled:opacity-50"
              title="Refresh registry"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Active Filter Tags */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/60 text-xs text-slate-400">
            <span className="text-[11px] font-semibold text-slate-500">Active Filters:</span>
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
            className="px-2.5 py-1 rounded bg-red-500/20 hover:bg-red-500/30 font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4. Tabular Data View */}
      <div className="rounded-2xl bg-[#070D19] border border-slate-800/80 shadow-xl overflow-hidden">
        <div className="overflow-auto max-h-[calc(100vh-270px)] min-h-[420px]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 shadow-md">
              <tr className="border-b border-slate-800/90 bg-[#0B1324] text-[11px] font-bold text-slate-400 uppercase tracking-wider select-none">
                {/* Employee / Name */}
                <th
                  onClick={() => handleSort("full_name")}
                  className="py-3.5 px-4 cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 left-0 z-30 bg-[#0B1324] border-r border-slate-800/90 shadow-[2px_0_5px_rgba(0,0,0,0.3)] min-w-[240px]"
                >
                  <div className="flex items-center space-x-1.5">
                    <span>Employee</span>
                    <SortIndicator field="full_name" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Role & Designation */}
                <th
                  onClick={() => handleSort("role")}
                  className="py-3.5 px-4 cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center space-x-1.5">
                    <span>Role & Designation</span>
                    <SortIndicator field="role" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Reporting Manager */}
                <th className="py-3.5 px-4 sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap">Reporting Manager</th>

                {/* Total Calls */}
                <th
                  onClick={() => handleSort("total_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Total Calls</span>
                    <SortIndicator field="total_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Answered */}
                <th
                  onClick={() => handleSort("answered_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Answered</span>
                    <SortIndicator field="answered_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Missed */}
                <th
                  onClick={() => handleSort("missed_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Missed</span>
                    <SortIndicator field="missed_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Responded */}
                <th
                  onClick={() => handleSort("responded_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Responded</span>
                    <SortIndicator field="responded_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Unresponded */}
                <th
                  onClick={() => handleSort("unresponded_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Unresponded</span>
                    <SortIndicator field="unresponded_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* In / Out */}
                <th
                  onClick={() => handleSort("incoming_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>In / Out</span>
                    <SortIndicator field="incoming_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Internal In / Out */}
                <th
                  onClick={() => handleSort("internal_incoming_calls")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                  title="Internal calls with colleagues on company & personal numbers (In / Out)"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span className="text-purple-300">Internal In / Out</span>
                    <SortIndicator field="internal_incoming_calls" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Talk Time */}
                <th
                  onClick={() => handleSort("total_talk_time_seconds")}
                  className="py-3.5 px-4 text-right cursor-pointer hover:text-white hover:bg-slate-800/60 transition-colors sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap"
                >
                  <div className="flex items-center justify-end space-x-1.5">
                    <span>Talk Time</span>
                    <SortIndicator field="total_talk_time_seconds" currentSort={sortBy} order={sortOrder} />
                  </div>
                </th>

                {/* Avg Duration */}
                <th className="py-3.5 px-4 text-right sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap">Avg Duration</th>

                {/* Answer Rate */}
                <th className="py-3.5 px-4 text-right sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap">Answer Rate</th>

                {/* View Details Action */}
                <th className="py-3.5 px-4 text-center sticky top-0 z-20 bg-[#0B1324] whitespace-nowrap">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading ? (
                // Shimmer Loading Skeleton Rows
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="py-4 px-4 sticky left-0 z-10 bg-[#070D19] border-r border-slate-800/80 shadow-[2px_0_5px_rgba(0,0,0,0.3)] min-w-[240px]">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-full bg-slate-800 shrink-0" />
                        <div className="space-y-1.5">
                          <div className="w-28 h-3 rounded bg-slate-800" />
                          <div className="w-36 h-2.5 rounded bg-slate-800/60" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="w-24 h-5 rounded-full bg-slate-800" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="w-20 h-3 rounded bg-slate-800" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-12 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-10 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-10 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-10 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-10 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-14 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-14 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-14 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-12 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-12 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="w-14 h-3 rounded bg-slate-800 ml-auto" />
                    </td>
                    <td className="py-4 px-4 text-center">
                      <div className="w-24 h-7 rounded-xl bg-slate-800 mx-auto" />
                    </td>
                  </tr>
                ))
              ) : !data?.items || data.items.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan={14} className="py-14 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center mx-auto text-slate-400">
                        <Users className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-semibold text-slate-200">
                        No employees found
                      </h4>
                      <p className="text-xs text-slate-400">
                        No team records match your current filters or search query.
                      </p>
                      {hasActiveFilters && (
                        <button
                          onClick={handleClearFilters}
                          className="px-3.5 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400 hover:bg-blue-600/30 text-xs font-medium"
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Real Data Rows
                data.items.map((emp) => {
                  const initials = emp.full_name
                    ? emp.full_name
                        .trim()
                        .split(/\s+/)
                        .filter(Boolean)
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()
                    : "EM";

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-800/30 transition-colors group"
                    >
                      {/* Employee Contact & Identity */}
                      <td className="py-3 px-4 sticky left-0 z-10 bg-[#070D19] group-hover:bg-[#0E172A] border-r border-slate-800/80 shadow-[2px_0_5px_rgba(0,0,0,0.3)] min-w-[240px] transition-colors">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600/30 to-indigo-600/20 border border-blue-500/30 flex items-center justify-center font-bold text-xs text-blue-300 shrink-0 shadow-inner">
                            {initials}
                          </div>
                          <div className="space-y-0.5 overflow-hidden max-w-[220px]">
                            <div className="font-semibold text-slate-100 truncate group-hover:text-blue-300 transition-colors">
                              {emp.full_name}
                            </div>
                            <div className="flex items-center space-x-2 text-[11px] text-slate-400 truncate">
                              <span className="truncate">{emp.email}</span>
                            </div>
                            {emp.phone && (
                              <div className="text-[10px] text-slate-500 font-mono">
                                {emp.phone}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Role & Designation */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <RoleBadge role={emp.role} />
                          <div className="text-[11px] text-slate-400 font-medium">
                            {emp.designation_title || "—"}
                          </div>
                        </div>
                      </td>

                      {/* Reporting Manager */}
                      <td className="py-3 px-4">
                        {emp.manager_name ? (
                          <div className="flex items-center space-x-1.5 text-slate-300">
                            <UserCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span className="truncate max-w-[140px] font-medium">
                              {emp.manager_name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-xs italic">
                            None (Direct / Root)
                          </span>
                        )}
                      </td>

                      {/* Total Calls */}
                      <td className="py-3 px-4 text-right font-semibold text-slate-100 font-mono">
                        {formatNumber(emp.total_calls)}
                      </td>

                      {/* Answered Calls */}
                      <td className="py-3 px-4 text-right font-medium text-emerald-400 font-mono">
                        {formatNumber(emp.answered_calls)}
                      </td>

                      {/* Missed Calls */}
                      <td className="py-3 px-4 text-right font-medium text-rose-400 font-mono">
                        {formatNumber(emp.missed_calls)}
                      </td>

                      {/* Responded Missed Calls */}
                      <td className="py-3 px-4 text-right font-medium font-mono">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs">
                          {formatNumber(emp.responded_calls ?? 0)}
                        </span>
                      </td>

                      {/* Unresponded Missed Calls */}
                      <td className="py-3 px-4 text-right font-medium font-mono">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs ${
                          (emp.unresponded_calls ?? 0) > 0
                            ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                            : "text-slate-500"
                        }`}>
                          {formatNumber(emp.unresponded_calls ?? 0)}
                        </span>
                      </td>

                      {/* In / Out Breakdown */}
                      <td className="py-3 px-4 text-right text-slate-400 font-mono">
                        <span className="text-blue-400">{emp.incoming_calls}</span>
                        <span className="text-slate-600 mx-1">/</span>
                        <span className="text-slate-300">{emp.outgoing_calls}</span>
                      </td>

                      {/* Internal In / Out Breakdown */}
                      <td
                        className="py-3 px-4 text-right font-mono"
                        title={`${emp.internal_incoming_calls ?? 0} internal incoming, ${emp.internal_outgoing_calls ?? 0} internal outgoing`}
                      >
                        <span className="text-purple-400 font-semibold">{emp.internal_incoming_calls ?? 0}</span>
                        <span className="text-slate-600 mx-1">/</span>
                        <span className="text-purple-300 font-semibold">{emp.internal_outgoing_calls ?? 0}</span>
                      </td>

                      {/* Talk Time */}
                      <td className="py-3 px-4 text-right font-mono text-slate-200">
                        {formatDuration(emp.total_talk_time_seconds)}
                      </td>

                      {/* Avg Duration */}
                      <td className="py-3 px-4 text-right font-mono text-slate-400">
                        {formatDuration(emp.avg_duration_seconds, "mmss")}
                      </td>

                      {/* Answer Rate */}
                      <td className="py-3 px-4 text-right">
                        <AnswerRateBadge rate={emp.answer_rate_pct} />
                      </td>

                      {/* View Details Action */}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setSelectedEmployee(emp)}
                          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-600/10 hover:bg-blue-600/25 text-blue-400 hover:text-blue-300 text-xs font-semibold transition-all shadow-sm hover:border-blue-500/60"
                          title={`View call logs & recordings for ${emp.full_name}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 5. Pagination Footer */}
        <div className="py-3.5 px-4 border-t border-slate-800/80 bg-[#060B16] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          {/* Summary / Range */}
          <div>
            Showing{" "}
            <span className="font-semibold text-slate-200">{startRecord}</span> to{" "}
            <span className="font-semibold text-slate-200">{endRecord}</span> of{" "}
            <span className="font-semibold text-slate-200">{totalRecords}</span> entries
          </div>

          {/* Controls */}
          <div className="flex items-center space-x-3">
            {/* Page Size Selector */}
            <div className="flex items-center space-x-1.5">
              <span className="text-[11px] text-slate-500">Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-[#0B1324] border border-slate-700/60 rounded-lg px-2 py-1 text-slate-200 focus:outline-none text-xs"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            {/* Page Navigation Buttons */}
            <div className="flex items-center space-x-1">
              <button
                onClick={() => setPage(1)}
                disabled={currentPage <= 1 || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#0B1324] text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="First Page"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage <= 1 || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#0B1324] text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Previous Page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <span className="px-2.5 py-1 rounded-lg bg-blue-600/15 border border-blue-500/30 text-blue-300 font-semibold text-xs">
                {currentPage} / {totalPages}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage >= totalPages || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#0B1324] text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Next Page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setPage(totalPages)}
                disabled={currentPage >= totalPages || loading}
                className="p-1.5 rounded-lg border border-slate-800 bg-[#0B1324] text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Last Page"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Employee Details Modal (Call Logs, Recordings, Sentiment Analysis) */}
      <EmployeeDetailsModal
        employee={selectedEmployee}
        isOpen={Boolean(selectedEmployee)}
        onClose={() => setSelectedEmployee(null)}
      />
    </div>
  );
}

// Helper component for table header sort icons
function SortIndicator({
  field,
  currentSort,
  order,
}: {
  field: EmployeeRegistrySortField;
  currentSort: EmployeeRegistrySortField;
  order: EmployeeRegistrySortOrder;
}) {
  if (currentSort !== field) {
    return <ArrowUpDown className="w-3 h-3 text-slate-600 opacity-60" />;
  }
  return order === "asc" ? (
    <ArrowUp className="w-3 h-3 text-blue-400" />
  ) : (
    <ArrowDown className="w-3 h-3 text-blue-400" />
  );
}

// Helper component for role badges
function RoleBadge({ role }: { role: string }) {
  const normalized = role?.toLowerCase() || "employee";

  if (normalized === "super_admin") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30">
        Super Admin
      </span>
    );
  }

  if (normalized === "admin") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
        Admin
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-700/30 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600/30">
      Employee
    </span>
  );
}

// Helper component for Answer Rate Pill + mini indicator
function AnswerRateBadge({ rate }: { rate: number }) {
  const safeRate = isNaN(rate) ? 0 : rate;
  let colorClass = "text-rose-400 bg-rose-500/10 border-rose-500/30";
  let barColor = "bg-rose-500";

  if (safeRate >= 75) {
    colorClass = "text-emerald-400 bg-emerald-500/10 border-emerald-500/30";
    barColor = "bg-emerald-500";
  } else if (safeRate >= 45) {
    colorClass = "text-amber-400 bg-amber-500/10 border-amber-500/30";
    barColor = "bg-amber-500";
  }

  return (
    <div className="inline-flex flex-col items-end space-y-1">
      <span
        className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold border ${colorClass}`}
      >
        {safeRate.toFixed(1)}%
      </span>
      <div className="w-14 h-1 bg-slate-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${Math.min(safeRate, 100)}%` }}
        />
      </div>
    </div>
  );
}
