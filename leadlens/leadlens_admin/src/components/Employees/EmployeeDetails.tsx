"use client";

import React, { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  Phone,
  ShieldCheck,
  Briefcase,
  Layers,
  Calendar,
  Clock,
  User,
  ShieldAlert,
  Loader2,
  RefreshCw,
  Sparkles,
  ExternalLink,
  Edit,
  KeyRound,
  CheckCircle2,
  XCircle,
  UserX,
  UserCheck,
} from "lucide-react";
import {
  EmployeeProfileResponse,
  DateRangeState,
} from "@/types/employee";
import { getEmployeeProfile, updateUserStatus } from "@/lib/employee-api";
import {
  formatISTDate,
  formatISTDateTime,
  computeDateRange,
  getInitials,
  getAvatarColor,
} from "@/lib/date-utils";
import { useSession } from "@/lib/session";
import { DateRangePicker } from "./DateRangePicker";
import { OverviewTab } from "./OverviewTab";
import { PerformanceTab } from "./PerformanceTab";
import { CallHistoryTab } from "./CallHistoryTab";
import { AccountSettingsTab } from "./AccountSettingsTab";

interface EmployeeDetailsProps {
  employeeId: string;
}

type TabType = "overview" | "performance" | "call-history" | "activity" | "account";

export function EmployeeDetails({ employeeId }: EmployeeDetailsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { can, addToast, isSuperAdmin, currentUserId } = useSession();
  const [isPending, startTransition] = useTransition();

  // Confirmation modal state for Super Admin deactivation / activation
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    action: "deactivate" | "activate";
    submitting: boolean;
  }>({
    isOpen: false,
    action: "deactivate",
    submitting: false,
  });

  // Permission checks
  const canUpdateDetails = can("update_user_details");
  const canChangePassword = can("change_user_password");
  const canManageAutoDialer = isSuperAdmin || can("manage_autodialer_settings");
  const canViewProfile =
    can("manage_users") || can("view_call_logs") || canUpdateDetails || canChangePassword;
  const canViewCallLogs = can("view_call_logs");
  const canManageUsers = can("manage_users");

  // Read URL parameters
  const tabParam = (searchParams.get("tab") as TabType) || "overview";
  const rangeParam = searchParams.get("range");
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  const [activeTab, setActiveTab] = useState<TabType>(tabParam);
  const [dateRange, setDateRange] = useState<DateRangeState>(() =>
    computeDateRange(rangeParam, fromParam, toParam)
  );

  // Profile data state
  const [profile, setProfile] = useState<EmployeeProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Sync tab with URL
  useEffect(() => {
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Sync range with URL
  useEffect(() => {
    const computed = computeDateRange(rangeParam, fromParam, toParam);
    setDateRange(computed);
  }, [rangeParam, fromParam, toParam]);

  // URL updater
  const updateUrl = useCallback(
    (updates: { tab?: TabType; range?: DateRangeState }) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      if (updates.tab) {
        nextParams.set("tab", updates.tab);
      }
      if (updates.range) {
        if (updates.range.preset === "custom") {
          nextParams.set("range", "custom");
          nextParams.set("from", updates.range.from);
          nextParams.set("to", updates.range.to);
        } else {
          nextParams.set("range", updates.range.preset);
          nextParams.delete("from");
          nextParams.delete("to");
        }
      }
      startTransition(() => {
        router.push(`${pathname}?${nextParams.toString()}`);
      });
    },
    [searchParams, pathname, router]
  );

  const handleTabChange = (nextTab: TabType) => {
    setActiveTab(nextTab);
    updateUrl({ tab: nextTab });
  };

  const handleRangeChange = (nextRange: DateRangeState) => {
    setDateRange(nextRange);
    updateUrl({ range: nextRange });
  };

  // Fetch employee profile
  const fetchProfile = useCallback(async () => {
    if (!canViewProfile) return;

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const data = await getEmployeeProfile(employeeId, controller.signal);
      setProfile(data);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      setError(err.message || "Failed to load employee profile");
    } finally {
      setLoading(false);
    }
  }, [employeeId, canViewProfile]);

  useEffect(() => {
    fetchProfile();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchProfile]);

  // Calm in-page state for permission denied
  if (!canViewProfile) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-3xl p-12 text-center max-w-xl mx-auto my-12 space-y-4 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-white tracking-tight">Access Restricted</h2>
        <p className="text-sm text-slate-400 leading-relaxed">
          You do not have permission to view employee details. Please contact your organization administrator.
        </p>
        <Link
          href="/employees/directory"
          className="inline-flex items-center space-x-2 text-xs font-semibold text-blue-400 hover:text-blue-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Employee Directory</span>
        </Link>
      </div>
    );
  }

  if (loading && !profile) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-6 w-48 bg-slate-800 rounded" />
        <div className="h-44 bg-[#080E1E] border border-slate-800 rounded-3xl" />
        <div className="h-12 bg-[#080E1E] border border-slate-800 rounded-2xl" />
      </div>
    );
  }

  const handleStatusToggle = async () => {
    if (!profile) return;
    const action = confirmModal.action;
    setConfirmModal((prev) => ({ ...prev, submitting: true }));
    try {
      const res = await updateUserStatus(profile.id, action === "deactivate" ? "disabled" : "active");
      addToast(res.message, "success");
      setProfile((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: action === "deactivate" ? "disabled" : "active",
          call_tracking:
            action === "deactivate"
              ? { enabled: false, reason: "user_inactive" }
              : prev.call_tracking,
        };
      });
      setConfirmModal({ isOpen: false, action: "deactivate", submitting: false });
    } catch (err: any) {
      addToast(err.message || `Failed to ${action} user`, "error");
      setConfirmModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  if (error && !profile) {
    return (
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-12 text-center space-y-4 shadow-xl">
        <div className="text-red-400 text-sm font-semibold">{error}</div>
        <button
          onClick={fetchProfile}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center space-x-2 transition-all cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const avatarColor = getAvatarColor(profile?.full_name);
  const initials = getInitials(profile?.full_name);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div />

        {/* Back Link & Action Buttons */}
        <div className="flex items-center space-x-3 shrink-0">
          <Link
            href="/employees/directory"
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-[#090F1E] hover:bg-[#0D162B] border border-slate-700/80 text-xs font-semibold text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Directory</span>
          </Link>

          {/* Super Admin Deactivate / Activate Button */}
          {isSuperAdmin && profile && profile.id !== currentUserId && (
            profile.status === "disabled" ? (
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: true, action: "activate", submitting: false })}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Activate User</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: true, action: "deactivate", submitting: false })}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold transition-all cursor-pointer"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Deactivate User</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Profile Card (from Route 3) */}
      <div className="bg-[#080E1E] border border-slate-800/80 rounded-3xl p-6 sm:p-7 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Left Avatar & Identity */}
          <div className="flex items-start sm:items-center space-x-4 min-w-0">
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl ${avatarColor.bg} ${avatarColor.text} border-2 ${avatarColor.border} flex items-center justify-center font-extrabold text-xl sm:text-2xl shrink-0 shadow-lg`}
            >
              {initials}
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">
                  {profile?.full_name}
                </h2>
                {profile?.status === "active" ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    Active
                  </span>
                ) : profile?.status === "disabled" ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                    Deactivated
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                    <span className="capitalize">{profile?.status || "Inactive"}</span>
                  </span>
                )}
              </div>

              <div className="text-xs sm:text-sm font-semibold text-blue-400">
                {profile?.designation?.title || "Role"} • {profile?.plan?.name || "No Plan"}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono pt-0.5">
                <div className="flex items-center space-x-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">{profile?.email}</span>
                </div>
                {profile?.phone && (
                  <div className="flex items-center space-x-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>{profile.phone}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Meta Grid (Replacing Employee ID and Department) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-800/80 lg:pl-6 text-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                System ID
              </span>
              <span className="font-bold text-slate-200 font-mono text-xs sm:text-sm">
                {profile?.system_id || "—"}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Created On
              </span>
              <span className="font-bold text-slate-200 font-mono text-xs sm:text-sm">
                {formatISTDate(profile?.created_at)}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Reporting Manager
              </span>
              <span className="font-bold text-slate-200 text-xs sm:text-sm truncate block">
                {profile?.reporting_manager?.full_name || "—"}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Plan
              </span>
              <span className="font-bold text-blue-400 text-xs sm:text-sm">
                {profile?.plan?.name || "No Plan"}
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Last Call
              </span>
              <span className="font-bold text-slate-200 font-mono text-xs sm:text-sm truncate block">
                {profile?.last_call_at ? formatISTDateTime(profile.last_call_at) : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Row & Date Range Picker */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
        {/* Navigation Tabs */}
        <div className="flex items-center space-x-1.5 overflow-x-auto py-1 scrollbar-none">
          <button
            type="button"
            onClick={() => handleTabChange("overview")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === "overview"
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Overview
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("performance")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === "performance"
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Performance
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("call-history")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === "call-history"
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Call History
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("activity")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === "activity"
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Activity
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("account")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === "account"
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Account &amp; Settings
          </button>
        </div>

        {/* Date Range Selector Pill & Dropdown (Shared across all tabs) */}
        <DateRangePicker range={dateRange} onChange={handleRangeChange} />
      </div>

      {/* Tab Panels */}
      <div>
        {activeTab === "overview" && (
          canViewCallLogs ? (
            <OverviewTab
              employeeId={employeeId}
              profile={profile}
              range={dateRange}
              onNavigateToCallHistory={(filters) => {
                setActiveTab("call-history");
                updateUrl({ tab: "call-history" });
              }}
            />
          ) : (
            <div className="p-12 text-center bg-[#080E1E] border border-slate-800/80 rounded-2xl">
              <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-200">
                You do not have permission to view call logs.
              </div>
            </div>
          )
        )}

        {activeTab === "performance" && (
          canViewCallLogs ? (
            <PerformanceTab
              employeeId={employeeId}
              range={dateRange}
              onNavigateToCallHistory={() => {
                setActiveTab("call-history");
                updateUrl({ tab: "call-history" });
              }}
            />
          ) : (
            <div className="p-12 text-center bg-[#080E1E] border border-slate-800/80 rounded-2xl">
              <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-200">
                You do not have permission to view call performance.
              </div>
            </div>
          )
        )}

        {activeTab === "call-history" && (
          canViewCallLogs ? (
            <CallHistoryTab
              employeeId={employeeId}
              employeeName={profile?.full_name}
              range={dateRange}
            />
          ) : (
            <div className="p-12 text-center bg-[#080E1E] border border-slate-800/80 rounded-2xl">
              <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-200">
                You do not have permission to view call history.
              </div>
            </div>
          )
        )}

        {/* Coming soon placeholders for Activity and Account & Settings */}
        {activeTab === "activity" && (
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-3xl p-16 text-center space-y-3 shadow-xl">
            <Sparkles className="w-10 h-10 text-blue-400 mx-auto" />
            <h3 className="text-lg font-bold text-white tracking-tight">
              Activity Timeline Coming Soon
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              Detailed organizational activity audit logs, login history, and device connection timelines will be available here.
            </p>
          </div>
        )}

        {activeTab === "account" && profile && (
          <AccountSettingsTab
            key={profile.id}
            profile={profile}
            onProfileUpdated={setProfile}
            onAddToast={addToast}
            canUpdateDetails={canUpdateDetails}
            canChangePassword={canChangePassword}
            canManageAutoDialer={canManageAutoDialer}
          />
        )}
      </div>

      {/* Super Admin User Deactivation / Activation Modal */}
      {confirmModal.isOpen && profile && (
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
                {profile.full_name}
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">
                {profile.email}
              </div>
              <div className="text-[11px] text-blue-400 font-semibold">
                {profile.designation?.title || "Employee"} • System ID: {profile.system_id ?? "—"}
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
                onClick={() => setConfirmModal({ isOpen: false, action: "deactivate", submitting: false })}
                disabled={confirmModal.submitting}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStatusToggle}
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
