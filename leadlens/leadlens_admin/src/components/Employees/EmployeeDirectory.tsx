"use client";

import React, { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Users,
  UserCheck,
  PhoneCall,
  Briefcase,
  Search,
  Filter,
  Download,
  Upload,
  Plus,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  X,
  RefreshCw,
  AlertCircle,
  Eye,
  ShieldAlert,
  Loader2,
  Check,
  Layers,
  UserX,
} from "lucide-react";
import {
  EmployeeDirectoryResponse,
  EmployeeDirectoryQueryParams,
  EmployeeListItem,
  PlanOption,
} from "@/types/employee";
import { DashboardDesignation, DashboardManager } from "@/types/api";
import {
  getEmployeesDirectory,
  exportEmployees,
  getPlansList,
  updateUserStatus,
} from "@/lib/employee-api";
import { getDashboardFilters } from "@/lib/api";
import {
  formatISTDate,
  formatIndianNumber,
  getInitials,
  getAvatarColor,
} from "@/lib/date-utils";
import { useSession } from "@/lib/session";
import { ResponsiveContainer, LineChart, Line } from "recharts";

export function EmployeeDirectory() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { can, addToast, isSuperAdmin, currentUserId } = useSession();
  const [isPending, startTransition] = useTransition();

  // Permissions check: Directory requires can("manage_users") or can("view_call_logs")
  const canView = can("manage_users") || can("view_call_logs");
  const canExport = can("export_reports");
  const canManage = can("manage_users");

  // Confirmation modal state for Super Admin user deactivation / activation
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    user: EmployeeListItem | null;
    action: "deactivate" | "activate";
    submitting: boolean;
  }>({
    isOpen: false,
    user: null,
    action: "deactivate",
    submitting: false,
  });

  const handleStatusAction = async () => {
    if (!confirmModal.user) return;
    const targetUser = confirmModal.user;
    const action = confirmModal.action;
    setConfirmModal((prev) => ({ ...prev, submitting: true }));
    try {
      const res = await updateUserStatus(targetUser.id, action === "deactivate" ? "disabled" : "active");
      addToast(res.message, "success");
      // Update row in state immediately
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          items: prev.items.map((item) =>
            item.id === targetUser.id
              ? {
                  ...item,
                  status: action === "deactivate" ? "disabled" : "active",
                  call_tracking:
                    action === "deactivate"
                      ? { enabled: false, reason: "user_inactive" }
                      : item.call_tracking,
                }
              : item
          ),
        };
      });
      setConfirmModal({ isOpen: false, user: null, action: "deactivate", submitting: false });
    } catch (err: any) {
      addToast(err.message || `Failed to ${action} user`, "error");
      setConfirmModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  // Read URL query params
  const paramSearch = searchParams.get("search") || "";
  const paramDesignationId = searchParams.get("designation_id")
    ? Number(searchParams.get("designation_id"))
    : null;
  const paramManagerId = searchParams.get("manager_id")
    ? Number(searchParams.get("manager_id"))
    : null;
  const paramPlanId = searchParams.get("plan_id")
    ? Number(searchParams.get("plan_id"))
    : null;
  const paramStatus = searchParams.get("status") || "";
  const paramCallTracking = (searchParams.get("call_tracking") as "enabled" | "disabled") || "";
  const paramPage = Number(searchParams.get("page")) || 1;
  const paramPageSize = Number(searchParams.get("page_size")) || 10;

  // Local filter states
  const [searchInput, setSearchInput] = useState(paramSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(paramSearch);

  // Dropdown options
  const [designations, setDesignations] = useState<DashboardDesignation[]>([]);
  const [managers, setManagers] = useState<DashboardManager[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);

  // Directory Data state
  const [data, setData] = useState<EmployeeDirectoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Export states
  const [exportingFormat, setExportingFormat] = useState<"csv" | "xlsx" | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isMoreFiltersOpen, setIsMoreFiltersOpen] = useState(false);
  const [openRowActionId, setOpenRowActionId] = useState<number | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const moreFiltersRef = useRef<HTMLDivElement>(null);
  const [designationOpen, setDesignationOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [callTrackingOpen, setCallTrackingOpen] = useState(false);
  const [statusFilterOpen, setStatusFilterOpen] = useState(false);
  const designationRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<HTMLDivElement>(null);
  const callTrackingRef = useRef<HTMLDivElement>(null);
  const statusFilterRef = useRef<HTMLDivElement>(null);

  // Debounce search input (300ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput]);

  // Sync debounced search to URL
  useEffect(() => {
    if (debouncedSearch !== paramSearch) {
      updateUrlParam({ search: debouncedSearch || null, page: "1" });
    }
  }, [debouncedSearch]);

  // Load filter lists
  useEffect(() => {
    getDashboardFilters()
      .then((res) => {
        setDesignations(res.designations || []);
        setManagers(res.managers || []);
      })
      .catch((e) => console.warn("Failed to load filter options", e));

    getPlansList()
      .then(setPlans)
      .catch((e) => console.warn("Failed to load plans", e));
  }, []);

  // Close menus on outside click
  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (exportMenuRef.current && !exportMenuRef.current.contains(t)) setIsExportMenuOpen(false);
      if (moreFiltersRef.current && !moreFiltersRef.current.contains(t)) setIsMoreFiltersOpen(false);
      if (designationRef.current && !designationRef.current.contains(t)) setDesignationOpen(false);
      if (managerRef.current && !managerRef.current.contains(t)) setManagerOpen(false);
      if (callTrackingRef.current && !callTrackingRef.current.contains(t)) setCallTrackingOpen(false);
      if (statusFilterRef.current && !statusFilterRef.current.contains(t)) setStatusFilterOpen(false);
      if (!(e.target as HTMLElement).closest("[data-row-action]")) setOpenRowActionId(null);
    };
    document.addEventListener("mousedown", handleDocClick);
    return () => document.removeEventListener("mousedown", handleDocClick);
  }, []);

  // Helper to push updated search parameters to the URL
  const updateUrlParam = useCallback(
    (updates: Record<string, string | null>) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, val]) => {
        if (val === null || val === "" || val === "all") {
          nextParams.delete(key);
        } else {
          nextParams.set(key, val);
        }
      });
      startTransition(() => {
        router.push(`${pathname}?${nextParams.toString()}`);
      });
    },
    [searchParams, pathname, router]
  );

  // Fetch Directory Data
  const fetchData = useCallback(async () => {
    if (!canView) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);

    const queryParams: EmployeeDirectoryQueryParams = {
      search: paramSearch || undefined,
      designation_id: paramDesignationId,
      manager_id: paramManagerId,
      plan_id: paramPlanId,
      status: paramStatus || undefined,
      call_tracking: paramCallTracking || undefined,
      page: paramPage,
      page_size: paramPageSize,
    };

    try {
      const res = await getEmployeesDirectory(queryParams, controller.signal);
      setData(res);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      setError(err.message || "Failed to load employee directory");
    } finally {
      setLoading(false);
    }
  }, [
    canView,
    paramSearch,
    paramDesignationId,
    paramManagerId,
    paramPlanId,
    paramStatus,
    paramCallTracking,
    paramPage,
    paramPageSize,
  ]);

  useEffect(() => {
    fetchData();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchData]);

  // Handle Export
  const handleExport = async (format: "csv" | "xlsx") => {
    if (!canExport || exportingFormat) return;
    setExportingFormat(format);
    setIsExportMenuOpen(false);

    try {
      const queryParams: EmployeeDirectoryQueryParams = {
        search: paramSearch || undefined,
        designation_id: paramDesignationId,
        manager_id: paramManagerId,
        plan_id: paramPlanId,
        status: paramStatus || undefined,
        call_tracking: paramCallTracking || undefined,
      };

      const { blob, filename, truncatedMsg } = await exportEmployees(format, queryParams);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      if (truncatedMsg) {
        addToast(truncatedMsg, "info");
      } else {
        addToast(`Exported employees successfully as ${format.toUpperCase()}`, "success");
      }
    } catch (err: any) {
      addToast(err.message || "Failed to export employees", "error");
    } finally {
      setExportingFormat(null);
    }
  };

  // Clear all filters
  const handleClearAllFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    startTransition(() => {
      router.push(pathname);
    });
  };

  // If user lacks permission
  if (!canView) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-3xl p-12 text-center max-w-xl mx-auto my-12 space-y-4 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-white tracking-tight">Access Restricted</h2>
        <p className="text-sm text-slate-400 leading-relaxed">
          You do not have permission to view the Employee Directory. Please contact your organization administrator to request user management or call logs access.
        </p>
      </div>
    );
  }

  // Active filter items for chips
  const activeChips: { key: string; label: string; onRemove: () => void }[] = [];
  if (paramSearch) {
    activeChips.push({
      key: "search",
      label: `Search: "${paramSearch}"`,
      onRemove: () => {
        setSearchInput("");
        setDebouncedSearch("");
        updateUrlParam({ search: null, page: "1" });
      },
    });
  }
  if (paramDesignationId) {
    const d = designations.find((x) => x.id === paramDesignationId);
    activeChips.push({
      key: "designation",
      label: `Role: ${d ? d.title : paramDesignationId}`,
      onRemove: () => updateUrlParam({ designation_id: null, page: "1" }),
    });
  }
  if (paramManagerId) {
    const m = managers.find((x) => x.id === paramManagerId);
    activeChips.push({
      key: "manager",
      label: `Manager: ${m ? m.full_name : paramManagerId}`,
      onRemove: () => updateUrlParam({ manager_id: null, page: "1" }),
    });
  }
  if (paramPlanId) {
    const p = plans.find((x) => x.id === paramPlanId);
    activeChips.push({
      key: "plan",
      label: `Plan: ${p ? p.name : paramPlanId}`,
      onRemove: () => updateUrlParam({ plan_id: null, page: "1" }),
    });
  }
  if (paramCallTracking) {
    activeChips.push({
      key: "tracking",
      label: `Tracking: ${paramCallTracking === "enabled" ? "Enabled" : "Disabled"}`,
      onRemove: () => updateUrlParam({ call_tracking: null, page: "1" }),
    });
  }
  if (paramStatus) {
    activeChips.push({
      key: "status",
      label: `Status: ${paramStatus.charAt(0).toUpperCase() + paramStatus.slice(1)}`,
      onRemove: () => updateUrlParam({ status: null, page: "1" }),
    });
  }

  const summary = data?.summary;

  const totalPages = data?.total_pages || 1;
  const currentPage = data?.page || paramPage;
  const totalCount = data?.total_count ?? 0;
  const startRow = totalCount === 0 ? 0 : (currentPage - 1) * paramPageSize + 1;
  const endRow = Math.min(currentPage * paramPageSize, totalCount);

  const sparklineData =
    summary && summary.total_employees > 0
      ? [
          { v: Math.max(0, summary.total_employees - summary.new_last_30_days) },
          { v: summary.total_employees },
        ]
      : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Employees */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Total Employees
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {summary ? formatIndianNumber(summary.total_employees) : "—"}
            </div>
            {sparklineData.length > 0 && (
              <div className="w-24 h-9">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sparklineData}>
                    <Line
                      type="monotone"
                      dataKey="v"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
          <div className="mt-2 text-xs font-medium flex items-center space-x-1">
            {summary ? (
              <span className="text-emerald-400">+{summary.new_last_30_days} in the last 30 days</span>
            ) : (
              <span className="text-slate-500">—</span>
            )}
          </div>
        </div>

        {/* Card 2: Active Users */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <UserCheck className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Active Users
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {summary ? formatIndianNumber(summary.active_users) : "—"}
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-400 font-medium">
            Active team accounts
          </div>
        </div>

        {/* Card 3: Call Tracking Enabled */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <PhoneCall className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Call Tracking Enabled
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {summary ? formatIndianNumber(summary.call_tracking_enabled) : "—"}
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-400 font-medium">
            Enabled for synchronization
          </div>
        </div>

        {/* Card 4: Designations */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Briefcase className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Designations
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {summary ? formatIndianNumber(summary.designations_in_use) : "—"}
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-400 font-medium">
            Active roles in use
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden">
        {/* Filters Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-800/80 space-y-3">
          {/* Row 1: Action Buttons */}
          <div className="flex items-center justify-end gap-2">
            {canExport && (
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                  disabled={Boolean(exportingFormat)}
                  className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-700/60 text-xs font-semibold text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {exportingFormat ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-blue-400" />
                  )}
                  <span>Export</span>
                </button>
                {isExportMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-36 bg-[#0B1324] border border-slate-700/90 rounded-xl shadow-2xl p-1.5 z-30 space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => handleExport("csv")}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 hover:text-white font-medium transition-colors"
                    >
                      Export as CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport("xlsx")}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800 hover:text-white font-medium transition-colors"
                    >
                      Export as Excel
                    </button>
                  </div>
                )}
              </div>
            )}
            {canManage && (
              <>
                <Link
                  href="/add-user?tab=bulk"
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-700/60 text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-400" />
                  <span>Bulk Upload</span>
                </Link>
                <Link
                  href="/add-user"
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Employee</span>
                </Link>
              </>
            )}
          </div>

          {/* Row 2: Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative min-w-[200px] flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, email or system ID"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B1324] border border-slate-700/60 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
              {searchInput && (
                <button
                  onClick={() => {
                    setSearchInput("");
                    setDebouncedSearch("");
                    updateUrlParam({ search: null, page: "1" });
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Designations */}
            <div className="relative" ref={designationRef}>
              <button
                type="button"
                onClick={() => { setDesignationOpen(!designationOpen); setManagerOpen(false); setCallTrackingOpen(false); setStatusFilterOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  paramDesignationId ? "bg-[#11203B] text-blue-300 border-blue-500/40" : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                }`}
              >
                <span className="truncate max-w-[120px]">
                  {paramDesignationId ? (designations.find((d) => d.id === paramDesignationId)?.title || "Designation") : "All Designations"}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${designationOpen ? "rotate-180" : ""}`} />
              </button>
              {designationOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-52 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="max-h-56 overflow-y-auto space-y-0.5">
                    {[{ id: "", title: "All Designations" }, ...designations.map((d) => ({ id: String(d.id), title: d.title }))].map((opt) => {
                      const isSelected = (paramDesignationId ? String(paramDesignationId) : "") === opt.id;
                      return (
                        <button key={opt.id} type="button"
                          onClick={() => { updateUrlParam({ designation_id: opt.id || null, page: "1" }); setDesignationOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"}`}
                        >
                          <span className="truncate">{opt.title}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Managers */}
            <div className="relative" ref={managerRef}>
              <button
                type="button"
                onClick={() => { setManagerOpen(!managerOpen); setDesignationOpen(false); setCallTrackingOpen(false); setStatusFilterOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  paramManagerId ? "bg-[#11203B] text-blue-300 border-blue-500/40" : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                }`}
              >
                <span className="truncate max-w-[120px]">
                  {paramManagerId ? (managers.find((m) => m.id === paramManagerId)?.full_name || "Manager") : "All Managers"}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${managerOpen ? "rotate-180" : ""}`} />
              </button>
              {managerOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-60 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="max-h-56 overflow-y-auto space-y-0.5">
                    {[{ id: "", full_name: "All Managers", designation_title: "" }, ...managers].map((m) => {
                      const isSelected = (paramManagerId ? String(paramManagerId) : "") === (m.id ? String(m.id) : "");
                      return (
                        <button key={m.id} type="button"
                          onClick={() => { updateUrlParam({ manager_id: m.id ? String(m.id) : null, page: "1" }); setManagerOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"}`}
                        >
                          <div className="truncate">
                            <div className="truncate">{m.full_name}</div>
                            {m.designation_title && <div className="text-[10px] text-slate-400 truncate">{m.designation_title}</div>}
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Call Tracking */}
            <div className="relative" ref={callTrackingRef}>
              <button
                type="button"
                onClick={() => { setCallTrackingOpen(!callTrackingOpen); setDesignationOpen(false); setManagerOpen(false); setStatusFilterOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  paramCallTracking ? "bg-[#11203B] text-blue-300 border-blue-500/40" : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                }`}
              >
                <span>{paramCallTracking ? (paramCallTracking === "enabled" ? "Tracking: On" : "Tracking: Off") : "Call Tracking"}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${callTrackingOpen ? "rotate-180" : ""}`} />
              </button>
              {callTrackingOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-44 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="space-y-0.5">
                    {[{ value: "", label: "All" }, { value: "enabled", label: "Enabled" }, { value: "disabled", label: "Disabled" }].map((opt) => {
                      const isSelected = (paramCallTracking || "") === opt.value;
                      return (
                        <button key={opt.value} type="button"
                          onClick={() => { updateUrlParam({ call_tracking: opt.value || null, page: "1" }); setCallTrackingOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"}`}
                        >
                          <span>{opt.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Status */}
            <div className="relative" ref={statusFilterRef}>
              <button
                type="button"
                onClick={() => { setStatusFilterOpen(!statusFilterOpen); setDesignationOpen(false); setManagerOpen(false); setCallTrackingOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  paramStatus ? "bg-[#11203B] text-blue-300 border-blue-500/40" : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                }`}
              >
                <span>{paramStatus ? (paramStatus === "active" ? "Active" : "Inactive") : "Status"}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${statusFilterOpen ? "rotate-180" : ""}`} />
              </button>
              {statusFilterOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-40 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="space-y-0.5">
                    {[{ value: "", label: "All" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }].map((opt) => {
                      const isSelected = (paramStatus || "") === opt.value;
                      return (
                        <button key={opt.value} type="button"
                          onClick={() => { updateUrlParam({ status: opt.value || null, page: "1" }); setStatusFilterOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"}`}
                        >
                          <span>{opt.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* More Filters (Plan) */}
            <div className="relative" ref={moreFiltersRef}>
              <button
                type="button"
                onClick={() => setIsMoreFiltersOpen(!isMoreFiltersOpen)}
                className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  paramPlanId
                    ? "bg-blue-600/20 border-blue-500/50 text-blue-300"
                    : "bg-[#0B1324] border-slate-700/60 text-slate-300 hover:border-slate-500"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>More Filters</span>
              </button>
              {isMoreFiltersOpen && (
                <div className="absolute left-0 top-full mt-2 w-56 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-3 z-30 space-y-2 animate-in fade-in zoom-in-95 duration-150">
                  <div className="text-xs font-bold text-slate-300 pb-1.5 border-b border-slate-800">
                    Filter By Plan
                  </div>
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => { updateUrlParam({ plan_id: null, page: "1" }); setIsMoreFiltersOpen(false); }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${!paramPlanId ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}
                    >
                      All Plans
                    </button>
                    {plans.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => { updateUrlParam({ plan_id: String(p.id), page: "1" }); setIsMoreFiltersOpen(false); }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${paramPlanId === p.id ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}
                      >
                        <span>{p.name}</span>
                        {paramPlanId === p.id && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Refresh */}
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-700/60 text-xs font-semibold text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Active Filter Chips */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/60">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                Active Filters:
              </span>
              {activeChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-500/30 text-blue-300 text-xs font-semibold"
                >
                  <span>{chip.label}</span>
                  <button onClick={chip.onRemove} className="hover:text-white p-0.5" title="Remove filter">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="text-xs text-blue-400 hover:text-blue-300 hover:underline font-semibold ml-2 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Directory Table */}
        <div className="overflow-x-auto relative min-h-[350px]">
          {loading && (
            <div className="absolute inset-0 bg-[#080E1E]/60 backdrop-blur-[1px] flex items-center justify-center z-10 transition-opacity">
              <div className="flex items-center space-x-2 text-xs font-semibold text-blue-400 bg-[#0B1324] px-4 py-2 rounded-xl border border-slate-700 shadow-xl">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                <span>Loading employees…</span>
              </div>
            </div>
          )}

          {error ? (
            <div className="py-16 text-center space-y-3">
              <div className="text-red-400 text-sm font-semibold">{error}</div>
              <button
                onClick={fetchData}
                className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center space-x-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : data?.items?.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <Users className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">No employees found</div>
              <p className="text-xs text-slate-500">
                Try adjusting your search criteria or clear your active filters.
              </p>
              <button
                onClick={handleClearAllFilters}
                className="px-3 py-1.5 rounded-xl bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 text-xs font-semibold transition-colors"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#060B16] text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4 w-12 text-center">#</th>
                  <th className="py-3.5 px-4 min-w-[200px]">Employee</th>
                  <th className="py-3.5 px-4 min-w-[160px]">Role / Designation</th>
                  <th className="py-3.5 px-4 min-w-[160px]">Reporting Manager</th>
                  <th className="py-3.5 px-4 min-w-[110px]">System ID</th>
                  <th className="py-3.5 px-4 min-w-[120px]">Call Tracking</th>
                  <th className="py-3.5 px-4 min-w-[100px]">Status</th>
                  <th className="py-3.5 px-4 min-w-[120px]">Created Date</th>
                  <th className="py-3.5 px-4 w-16 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {data?.items.map((emp: EmployeeListItem, idx: number) => {
                  const avatarColor = getAvatarColor(emp.full_name);
                  const rowNumber = (currentPage - 1) * paramPageSize + (idx + 1);

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => router.push(`/employees/${emp.id}`)}
                      className="hover:bg-[#0B1528] transition-colors cursor-pointer group"
                    >
                      {/* # Row Number */}
                      <td className="py-3.5 px-4 text-center text-slate-500 font-mono">
                        {rowNumber}
                      </td>

                      {/* Employee (Avatar + Name + Email) */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          <div
                            className={`w-9 h-9 rounded-full ${avatarColor.bg} ${avatarColor.text} border ${avatarColor.border} flex items-center justify-center font-bold text-xs shrink-0 shadow-sm`}
                          >
                            {getInitials(emp.full_name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-white group-hover:text-blue-300 transition-colors truncate">
                              {emp.full_name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono truncate">
                              {emp.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role / Designation & Plan */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-200">
                          {emp.designation?.title || "—"}
                        </div>
                        <div className="text-[11px] text-blue-400/90 font-medium mt-0.5">
                          {emp.plan?.name || "No Plan"}
                        </div>
                      </td>

                      {/* Reporting Manager (replaces Department) */}
                      <td className="py-3.5 px-4">
                        {emp.reporting_manager ? (
                          <span className="text-slate-300 font-medium">
                            {emp.reporting_manager.full_name}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>

                      {/* System ID */}
                      <td className="py-3.5 px-4 font-mono text-slate-300 font-semibold">
                        {emp.system_id ?? "—"}
                      </td>

                      {/* Call Tracking Badge */}
                      <td className="py-3.5 px-4">
                        {emp.call_tracking?.enabled ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>Enabled</span>
                          </span>
                        ) : (
                          <span
                            title={
                              emp.call_tracking.reason
                                ? `Reason: ${emp.call_tracking.reason.replace(/_/g, " ")}`
                                : "Call sync disabled"
                            }
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-400 border border-slate-700 cursor-help"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                            <span>Disabled</span>
                          </span>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4">
                        {emp.status === "active" ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>Active</span>
                          </span>
                        ) : emp.status === "disabled" ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                            <span>Deactivated</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                            <span className="capitalize">{emp.status || "Inactive"}</span>
                          </span>
                        )}
                      </td>

                      {/* Created Date (IST) */}
                      <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px]">
                        {formatISTDate(emp.created_at)}
                      </td>

                      {/* Actions Menu */}
                      <td className="py-3.5 px-4 text-center relative" data-row-action="true">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenRowActionId(openRowActionId === emp.id ? null : emp.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                          aria-label={`Actions for ${emp.full_name}`}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {openRowActionId === emp.id && (
                          <div className="absolute right-4 top-10 w-44 bg-[#0B1324] border border-slate-700/90 rounded-xl shadow-2xl p-1 z-30 space-y-0.5 animate-in fade-in zoom-in-95 duration-100 text-left">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenRowActionId(null);
                                router.push(`/employees/${emp.id}`);
                              }}
                              className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-blue-400" />
                              <span>View details</span>
                            </button>

                            {/* Super Admin Deactivate / Activate action */}
                            {isSuperAdmin && emp.id !== currentUserId && (
                              <>
                                <div className="border-t border-slate-800 my-1" />
                                {emp.status === "disabled" ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenRowActionId(null);
                                      setConfirmModal({
                                        isOpen: true,
                                        user: emp,
                                        action: "activate",
                                        submitting: false,
                                      });
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-400 hover:bg-emerald-950/40 hover:text-emerald-300 transition-colors cursor-pointer"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>Activate user</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenRowActionId(null);
                                      setConfirmModal({
                                        isOpen: true,
                                        user: emp,
                                        action: "deactivate",
                                        submitting: false,
                                      });
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors cursor-pointer"
                                  >
                                    <UserX className="w-3.5 h-3.5" />
                                    <span>Deactivate user</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Pagination */}
        <div className="p-4 sm:px-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            Showing <span className="font-bold text-white">{startRow}</span>–
            <span className="font-bold text-white">{endRow}</span> of{" "}
            <span className="font-bold text-white">{formatIndianNumber(totalCount)}</span> employees
          </div>

          <div className="flex items-center space-x-4">
            {/* Page Numbers */}
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => updateUrlParam({ page: String(Math.max(1, currentPage - 1)) })}
                disabled={currentPage <= 1}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Render pages */}
              {Array.from({ length: totalPages }).map((_, i) => {
                const p = i + 1;
                // Render first, last, and window around current
                if (p === 1 || p === totalPages || (p >= currentPage - 2 && p <= currentPage + 2)) {
                  const isActive = p === currentPage;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => updateUrlParam({ page: String(p) })}
                      className={`min-w-7 h-7 px-2 rounded-lg font-bold text-xs transition-colors ${
                        isActive
                          ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                          : "text-slate-400 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      {p}
                    </button>
                  );
                }
                if (p === 2 && currentPage > 4) {
                  return <span key="ellipsis-start" className="px-1 text-slate-600">…</span>;
                }
                if (p === totalPages - 1 && currentPage < totalPages - 3) {
                  return <span key="ellipsis-end" className="px-1 text-slate-600">…</span>;
                }
                return null;
              })}

              <button
                type="button"
                onClick={() => updateUrlParam({ page: String(Math.min(totalPages, currentPage + 1)) })}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Per-Page Select */}
            <div className="flex items-center space-x-1.5">
              <select
                value={paramPageSize}
                onChange={(e) => updateUrlParam({ page_size: e.target.value, page: "1" })}
                className="px-2.5 py-1 rounded-lg bg-[#0B1324] border border-slate-700/60 text-xs text-slate-300 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="10">10 per page</option>
                <option value="25">25 per page</option>
                <option value="50">50 per page</option>
                <option value="100">100 per page</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Super Admin User Deactivation / Activation Modal */}
      {confirmModal.isOpen && confirmModal.user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-[#0B1324] border border-slate-700/90 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmModal.action === "deactivate"
                    ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                    : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                }`}
              >
                {confirmModal.action === "deactivate" ? (
                  <UserX className="w-6 h-6" />
                ) : (
                  <UserCheck className="w-6 h-6" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {confirmModal.action === "deactivate"
                    ? "Deactivate User Account"
                    : "Activate User Account"}
                </h3>
                <p className="text-xs text-slate-400">
                  Super Admin Organization Control
                </p>
              </div>
            </div>

            {/* Target user information pill */}
            <div className="p-3 rounded-xl bg-[#060B16] border border-slate-800 space-y-1">
              <div className="text-xs font-bold text-white truncate">
                {confirmModal.user.full_name}
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">
                {confirmModal.user.email}
              </div>
              <div className="text-[11px] text-blue-400 font-semibold">
                {confirmModal.user.designation?.title || "Employee"} • System ID: {confirmModal.user.system_id ?? "—"}
              </div>
            </div>

            {/* Explanation warning */}
            <p className="text-xs leading-relaxed text-slate-300">
              {confirmModal.action === "deactivate" ? (
                <>
                  <span className="font-semibold text-rose-300">Warning:</span> Once deactivated, this user will be completely blocked from accessing the LeadLens Admin Portal, Mobile Application, call synchronization, and all services. All active sessions and refresh tokens will be revoked immediately.
                </>
              ) : (
                <>
                  Activating this user will restore their access to the LeadLens Admin Portal, Mobile Application, and background tracking services.
                </>
              )}
            </p>

            {/* Actions */}
            <div className="flex items-center justify-end space-x-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: false, user: null, action: "deactivate", submitting: false })}
                disabled={confirmModal.submitting}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStatusAction}
                disabled={confirmModal.submitting}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center space-x-1.5 transition-all shadow-lg cursor-pointer disabled:opacity-50 ${
                  confirmModal.action === "deactivate"
                    ? "bg-rose-600 hover:bg-rose-500 shadow-rose-600/30"
                    : "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/30"
                }`}
              >
                {confirmModal.submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {confirmModal.action === "deactivate"
                    ? confirmModal.submitting ? "Deactivating…" : "Yes, Deactivate"
                    : confirmModal.submitting ? "Activating…" : "Yes, Activate"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
