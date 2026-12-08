"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import {
  Users,
  PhoneCall,
  Smartphone,
  Building2,
  Search,
  RefreshCw,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  HelpCircle,
  Check,
  X,
} from "lucide-react";
import {
  getTenantUsers,
  updateUserPhoneNumbers,
  updateBatchUserPhoneNumbers,
} from "@/lib/api";
import { TenantUserPhoneItem } from "@/types/api";
import toast from "react-hot-toast";

type FilterStatus = "all" | "configured" | "missing_personal" | "missing_company" | "missing_both";

interface RowDraft {
  company_phone: string;
  personal_phone: string;
}

export default function UserPhoneNumbersPage() {
  const [users, setUsers] = useState<TenantUserPhoneItem[]>([]);
  const [drafts, setDrafts] = useState<Record<number, RowDraft>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [savingRowId, setSavingRowId] = useState<number | null>(null);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");

  // Fetch users from tenant DB
  const loadUsers = useCallback(async (showToast = false) => {
    setIsLoading(true);
    try {
      const data = await getTenantUsers();
      // Sort: Active users first, then alphabetically by name
      const sorted = [...data].sort((a, b) => {
        if (a.status === "ACTIVE" && b.status !== "ACTIVE") return -1;
        if (a.status !== "ACTIVE" && b.status === "ACTIVE") return 1;
        return a.full_name.localeCompare(b.full_name);
      });
      setUsers(sorted);

      // Initialize drafts
      const initialDrafts: Record<number, RowDraft> = {};
      sorted.forEach((u) => {
        initialDrafts[u.id] = {
          company_phone: u.company_phone || u.phone || "",
          personal_phone: u.personal_phone || "",
        };
      });
      setDrafts(initialDrafts);

      if (showToast) {
        toast.success("User list refreshed");
      }
    } catch (err: any) {
      console.error("Failed to load users:", err);
      toast.error(err.message || "Failed to load tenant users");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Handle draft field changes
  const handleFieldChange = (
    userId: number,
    field: "company_phone" | "personal_phone",
    value: string
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        [field]: value,
      },
    }));
  };

  // Determine which rows have unsaved modifications
  const modifiedUserIds = useMemo(() => {
    return users
      .filter((u) => {
        const draft = drafts[u.id];
        if (!draft) return false;
        const currentCompany = (u.company_phone || u.phone || "").trim();
        const currentPersonal = (u.personal_phone || "").trim();
        const draftCompany = draft.company_phone.trim();
        const draftPersonal = draft.personal_phone.trim();
        return draftCompany !== currentCompany || draftPersonal !== currentPersonal;
      })
      .map((u) => u.id);
  }, [users, drafts]);

  // Check if any modified user violates the mandatory company phone rule
  const hasInvalidModifiedUser = useMemo(() => {
    return modifiedUserIds.some((id) => {
      const u = users.find((user) => user.id === id);
      return u && u.role !== "SUPER_ADMIN" && !drafts[id]?.company_phone.trim();
    });
  }, [modifiedUserIds, users, drafts]);

  // Reset a single row draft back to server state
  const handleResetRow = (userId: number) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    setDrafts((prev) => ({
      ...prev,
      [userId]: {
        company_phone: user.company_phone || user.phone || "",
        personal_phone: user.personal_phone || "",
      },
    }));
  };

  // Save a single user's phone numbers
  const handleSaveRow = async (userId: number) => {
    const draft = drafts[userId];
    const user = users.find((u) => u.id === userId);
    if (!draft || !user) return;

    // Enforce mandatory company phone for non-super admins
    if (user.role !== "SUPER_ADMIN" && !draft.company_phone.trim()) {
      toast.error(`Company phone number is mandatory for ${user.full_name}`);
      return;
    }

    setSavingRowId(userId);
    try {
      const updated = await updateUserPhoneNumbers(userId, {
        company_phone: draft.company_phone.trim() || null,
        personal_phone: draft.personal_phone.trim() || null,
      });

      // Update in user list state
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, ...updated } : u))
      );
      toast.success(`Updated numbers for ${user.full_name}`);
    } catch (err: any) {
      console.error("Failed to save user phone numbers:", err);
      toast.error(err.message || "Failed to update phone numbers");
    } finally {
      setSavingRowId(null);
    }
  };

  // Save all modified rows at once
  const handleSaveAll = async () => {
    if (modifiedUserIds.length === 0) return;

    // Enforce mandatory company phone for non-super admins
    const invalidUsers = modifiedUserIds
      .map((id) => users.find((u) => u.id === id))
      .filter((u) => u && u.role !== "SUPER_ADMIN" && !drafts[u.id]?.company_phone.trim());

    if (invalidUsers.length > 0) {
      toast.error(
        `Company phone number is mandatory for: ${invalidUsers.map((u) => u!.full_name).join(", ")}`
      );
      return;
    }

    setIsBulkSaving(true);
    try {
      const payloadUsers = modifiedUserIds.map((id) => ({
        user_id: id,
        company_phone: drafts[id].company_phone.trim() || null,
        personal_phone: drafts[id].personal_phone.trim() || null,
      }));

      await updateBatchUserPhoneNumbers({ users: payloadUsers });

      // Update local server state
      setUsers((prev) =>
        prev.map((u) => {
          if (drafts[u.id]) {
            return {
              ...u,
              company_phone: drafts[u.id].company_phone.trim() || null,
              personal_phone: drafts[u.id].personal_phone.trim() || null,
              phone: drafts[u.id].company_phone.trim() || u.phone,
            };
          }
          return u;
        })
      );
      toast.success(`Successfully saved ${payloadUsers.length} user(s)`);
    } catch (err: any) {
      console.error("Failed to bulk save phone numbers:", err);
      toast.error(err.message || "Failed to save batch changes");
    } finally {
      setIsBulkSaving(false);
    }
  };

  // Revert all modified rows
  const handleResetAll = () => {
    const restored: Record<number, RowDraft> = {};
    users.forEach((u) => {
      restored[u.id] = {
        company_phone: u.company_phone || u.phone || "",
        personal_phone: u.personal_phone || "",
      };
    });
    setDrafts(restored);
    toast("Reverted all unsaved changes", { icon: "↩️" });
  };

  // Summary statistics
  const stats = useMemo(() => {
    const total = users.length;
    let companyCount = 0;
    let personalCount = 0;
    let missingBoth = 0;
    let missingPersonal = 0;
    let missingCompany = 0;

    users.forEach((u) => {
      const hasCompany = Boolean((u.company_phone || u.phone || "").trim());
      const hasPersonal = Boolean((u.personal_phone || "").trim());
      const isSuperAdmin = u.role === "SUPER_ADMIN";

      if (hasCompany) companyCount++;
      if (hasPersonal) personalCount++;
      if (!hasCompany && !hasPersonal) missingBoth++;
      if (hasCompany && !hasPersonal) missingPersonal++;
      if (!isSuperAdmin && !hasCompany) missingCompany++;
    });

    return { total, companyCount, personalCount, missingBoth, missingPersonal, missingCompany };
  }, [users]);

  // Filter and search
  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return users.filter((u) => {
      // 1. Search filter
      const matchesSearch =
        !q ||
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.company_phone && u.company_phone.toLowerCase().includes(q)) ||
        (u.personal_phone && u.personal_phone.toLowerCase().includes(q)) ||
        (u.phone && u.phone.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      // 2. Status filter
      const hasCompany = Boolean((u.company_phone || u.phone || "").trim());
      const hasPersonal = Boolean((u.personal_phone || "").trim());
      const isSuperAdmin = u.role === "SUPER_ADMIN";

      if (statusFilter === "configured") {
        return hasCompany && hasPersonal;
      }
      if (statusFilter === "missing_company") {
        return !isSuperAdmin && !hasCompany;
      }
      if (statusFilter === "missing_personal") {
        return hasCompany && !hasPersonal;
      }
      if (statusFilter === "missing_both") {
        return !hasCompany && !hasPersonal;
      }

      return true;
    });
  }, [users, searchQuery, statusFilter]);

  // Initials generator
  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  return (
    <AppShell>
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        {/* ─── Breadcrumb & Header ────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-blue-400 mb-1">
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Telephony Settings</span>
              <span>•</span>
              <span className="text-slate-400">Call Categorisation</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              User Phone Numbers
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              Configure company and personal phone numbers for each team member. 
              The system uses these numbers to identify internal calls and categorize them as <strong className="text-purple-400">Colleague</strong> in logs and analytics.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => loadUsers(true)}
              disabled={isLoading || isBulkSaving}
              className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#101827] hover:bg-[#1E293B] border border-slate-700/80 rounded-lg transition-colors flex items-center space-x-1.5 shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-blue-400" : ""}`} />
              <span>Refresh</span>
            </button>

            {modifiedUserIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleResetAll}
                  disabled={isBulkSaving}
                  className="px-3.5 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 bg-[#101827] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors flex items-center space-x-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Discard All</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={isBulkSaving || hasInvalidModifiedUser}
                  title={
                    hasInvalidModifiedUser
                      ? "Company phone number is mandatory for all modified team members"
                      : "Save all pending changes"
                  }
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all shadow-md flex items-center space-x-2 ${
                    hasInvalidModifiedUser
                      ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-75"
                      : "text-white bg-blue-600 hover:bg-blue-500 shadow-blue-500/20"
                  }`}
                >
                  {isBulkSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save All Changes ({modifiedUserIds.length})</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* ─── Informational Banner ───────────────────────────────────────── */}
        <div className="bg-gradient-to-r from-blue-50/80 via-indigo-50/40 to-slate-50 border border-blue-200 dark:from-blue-950/40 dark:via-purple-950/20 dark:to-slate-900 dark:border-blue-800/40 rounded-xl p-4 flex items-start space-x-3 shadow-lg">
          <HelpCircle className="w-5 h-5 text-blue-500 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <div>
              <span className="font-semibold text-slate-900 dark:text-white">How Colleague Resolution Works:</span> When an employee makes or receives a call, the system checks whether the other party's phone matches any employee's <strong>Company Phone</strong> or <strong>Personal Phone</strong>. 
              Calls between colleagues are automatically flagged as <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30 ml-1 mr-1">Colleague</span> instead of external leads.
            </div>
            <div className="mt-2 text-slate-700 dark:text-slate-300 flex items-center space-x-1.5 font-medium">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              <span><strong className="text-rose-600 dark:text-rose-300">Company Phone</strong> is mandatory for all team members (Super Admins are exempt). Personal Phone is optional.</span>
            </div>
          </div>
        </div>

        {/* ─── Metric Cards ───────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#0B132B]/80 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Users</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats.total}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 dark:text-blue-400">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B132B]/80 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Company Number Set</p>
              <p className="text-2xl font-bold text-cyan-600 dark:text-cyan-400 mt-1">{stats.companyCount}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <Building2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B132B]/80 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Personal Number Set</p>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">{stats.personalCount}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <Smartphone className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B132B]/80 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Missing Company #</p>
              <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">{stats.missingCompany}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* ─── Search & Filters Bar ────────────────────────────────────────── */}
        <div className="bg-white dark:bg-[#0B132B] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-sm">
          {/* Search box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by user name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#101827] border border-slate-200 dark:border-slate-700/80 rounded-lg pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status filter pills */}
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === "all"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-[#101827] dark:text-slate-400 dark:hover:text-slate-200 dark:border-slate-800"
              }`}
            >
              All ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("configured")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === "configured"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-[#101827] dark:text-slate-400 dark:hover:text-slate-200 dark:border-slate-800"
              }`}
            >
              Both Configured
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("missing_company")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === "missing_company"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-[#101827] dark:text-slate-400 dark:hover:text-slate-200 dark:border-slate-800"
              }`}
            >
              Missing Company ({stats.missingCompany})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("missing_personal")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === "missing_personal"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-[#101827] dark:text-slate-400 dark:hover:text-slate-200 dark:border-slate-800"
              }`}
            >
              Missing Personal ({stats.missingPersonal})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("missing_both")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === "missing_both"
                  ? "bg-purple-600 text-white shadow-sm"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-[#101827] dark:text-slate-400 dark:hover:text-slate-200 dark:border-slate-800"
              }`}
            >
              Missing Both ({stats.missingBoth})
            </button>
          </div>
        </div>

        {/* ─── Table Section ──────────────────────────────────────────────── */}
        <div className="bg-white dark:bg-[#0B132B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
              <p className="text-xs text-slate-400">Loading organization users...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-800/60 border border-slate-700/60 mx-auto flex items-center justify-center text-slate-400">
                <Users className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-200">No users found</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {searchQuery
                  ? `No employees match "${searchQuery}". Try clearing search or changing the filter.`
                  : "No employees match the selected filter."}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="px-3.5 py-1.5 text-xs text-blue-400 hover:text-blue-300 font-medium"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 bg-[#101827]/60 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Employee</th>
                    <th className="py-3.5 px-4">Role & Designation</th>
                    <th className="py-3.5 px-4 min-w-[240px]">
                      <div className="flex items-center space-x-1.5">
                        <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Company Phone</span>
                        <span className="text-rose-400 font-bold" title="Mandatory for team members">*</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4 min-w-[240px]">
                      <div className="flex items-center space-x-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-purple-400" />
                        <span>Personal Phone</span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4">Resolution Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 text-xs">
                  {filteredUsers.map((user) => {
                    const draft = drafts[user.id] || {
                      company_phone: user.company_phone || user.phone || "",
                      personal_phone: user.personal_phone || "",
                    };

                    const isModified =
                      draft.company_phone.trim() !== (user.company_phone || user.phone || "").trim() ||
                      draft.personal_phone.trim() !== (user.personal_phone || "").trim();

                    const isSavingThis = savingRowId === user.id;

                    const isSuperAdmin = user.role === "SUPER_ADMIN";
                    const hasCompany = Boolean(draft.company_phone.trim());
                    const hasPersonal = Boolean(draft.personal_phone.trim());

                    // Company phone is mandatory for everyone except Super Admins
                    const isCompanyInvalid = !isSuperAdmin && !hasCompany;

                    return (
                      <tr
                        key={user.id}
                        className={`transition-colors hover:bg-slate-800/30 ${
                          isModified ? "bg-blue-950/20" : ""
                        }`}
                      >
                        {/* 1. User Info */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center font-bold text-white text-xs shrink-0 shadow-sm">
                              {getInitials(user.full_name)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-100 truncate">
                                {user.full_name}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* 2. Designation & Role */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                              {user.designation_title || "Team Member"}
                            </span>
                            {isSuperAdmin && (
                              <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                Super Admin
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 3. Company Phone Input */}
                        <td className="py-3 px-4">
                          <div className="relative">
                            <Building2
                              className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                                isCompanyInvalid ? "text-rose-400" : "text-slate-500"
                              }`}
                            />
                            <input
                              type="text"
                              value={draft.company_phone}
                              onChange={(e) =>
                                handleFieldChange(user.id, "company_phone", e.target.value)
                              }
                              placeholder={
                                isSuperAdmin
                                  ? "+91 98230 00000 (Optional for Admin)"
                                  : "+91 98230 00000 (Mandatory)"
                              }
                              disabled={isSavingThis || isBulkSaving}
                              className={`w-full bg-[#101827] border rounded-lg pl-8 pr-3 py-1.5 text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none transition-all ${
                                isCompanyInvalid
                                  ? "border-rose-500/80 bg-rose-950/20 text-rose-100 ring-1 ring-rose-500/40 focus:border-rose-500"
                                  : isModified
                                  ? "border-blue-500/80 bg-blue-950/30 ring-1 ring-blue-500/50"
                                  : "border-slate-700/80 hover:border-slate-600 focus:border-blue-500"
                              }`}
                            />
                          </div>
                          {isCompanyInvalid && (
                            <p className="text-[10px] text-rose-400 font-medium mt-1 flex items-center space-x-1">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span>Company number is mandatory</span>
                            </p>
                          )}
                        </td>

                        {/* 4. Personal Phone Input */}
                        <td className="py-3 px-4">
                          <div className="relative">
                            <Smartphone className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={draft.personal_phone}
                              onChange={(e) =>
                                handleFieldChange(user.id, "personal_phone", e.target.value)
                              }
                              placeholder="+91 98230 99999 (Optional)"
                              disabled={isSavingThis || isBulkSaving}
                              className={`w-full bg-[#101827] border rounded-lg pl-8 pr-3 py-1.5 text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none transition-all ${
                                isModified
                                  ? "border-purple-500/80 bg-purple-950/30 ring-1 ring-purple-500/50"
                                  : "border-slate-700/80 hover:border-slate-600 focus:border-purple-500"
                              }`}
                            />
                          </div>
                        </td>

                        {/* 5. Status Badge */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {hasCompany && hasPersonal ? (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Full Match</span>
                            </span>
                          ) : hasCompany ? (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                              <span>Company Only</span>
                            </span>
                          ) : isSuperAdmin && hasPersonal ? (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-500/10 text-purple-400 border border-purple-500/30">
                              <span>Personal Only</span>
                            </span>
                          ) : isSuperAdmin ? (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-500/10 text-slate-400 border border-slate-500/30">
                              <span>No Numbers</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-400 border border-rose-500/30">
                              <AlertCircle className="w-3 h-3" />
                              <span>Missing Company #</span>
                            </span>
                          )}
                        </td>

                        {/* 6. Row Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isModified ? (
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                type="button"
                                onClick={() => handleResetRow(user.id)}
                                disabled={isSavingThis || isBulkSaving}
                                title="Revert changes"
                                className="p-1.5 text-slate-400 hover:text-slate-200 bg-[#101827] hover:bg-slate-800 border border-slate-700 rounded-md transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveRow(user.id)}
                                disabled={isSavingThis || isBulkSaving || isCompanyInvalid}
                                title={
                                  isCompanyInvalid
                                    ? "Company phone number is mandatory for team members"
                                    : "Save changes"
                                }
                                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all shadow flex items-center space-x-1 ${
                                  isCompanyInvalid
                                    ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/60"
                                    : "text-white bg-blue-600 hover:bg-blue-500 shadow-blue-500/20"
                                }`}
                              >
                                {isSavingThis ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Check className="w-3 h-3" />
                                )}
                                <span>Save</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-500 italic">
                              Synced
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer note */}
          {!isLoading && filteredUsers.length > 0 && (
            <div className="px-4 py-3 bg-[#101827]/40 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                Showing {filteredUsers.length} of {users.length} employee(s)
              </span>
              <span>
                {modifiedUserIds.length > 0 ? (
                  hasInvalidModifiedUser ? (
                    <strong className="text-rose-400 flex items-center space-x-1">
                      <AlertCircle className="w-3 h-3 inline mr-1" />
                      <span>Company number is missing on {modifiedUserIds.filter(id => {
                        const u = users.find(x => x.id === id);
                        return u && u.role !== 'SUPER_ADMIN' && !drafts[id]?.company_phone.trim();
                      }).length} modified user(s)</span>
                    </strong>
                  ) : (
                    <strong className="text-amber-400">
                      {modifiedUserIds.length} unsaved modification(s)
                    </strong>
                  )
                ) : (
                  <span className="text-emerald-400 flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 inline" />
                    <span>All changes saved to database</span>
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
