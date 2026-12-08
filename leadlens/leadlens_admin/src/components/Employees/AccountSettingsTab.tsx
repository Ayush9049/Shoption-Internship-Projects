"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  SlidersHorizontal,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import {
  getDashboardFilters,
  getDesignations,
  getUserDurationProgress,
  getUserEffectiveMasterSettings,
  resetMasterSettingsOverrides,
  updateUserMasterSettings,
} from "@/lib/api";
import {
  getEmployeesDirectory,
  getPlansList,
  resetEmployeePassword,
  updateEmployeeDetails,
} from "@/lib/employee-api";
import { formatISTDateTime } from "@/lib/date-utils";
import type {
  DesignationItem,
  EffectiveSettingItem,
  EffectiveUserSettingsResponse,
} from "@/types/api";
import type { UserDurationProgressResponse } from "@/types/auth";
import type {
  EmployeeDetailsUpdateRequest,
  EmployeeListItem,
  EmployeeProfileResponse,
  PlanOption,
} from "@/types/employee";

interface AccountSettingsTabProps {
  profile: EmployeeProfileResponse;
  onProfileUpdated: (updated: EmployeeProfileResponse) => void;
  onAddToast: (message: string, type?: "success" | "error" | "info" | "warning") => void;
  canUpdateDetails: boolean;
  canChangePassword: boolean;
  canManageAutoDialer: boolean;
}

const SOURCE_BADGE_MAP: Record<string, string> = {
  user: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  group: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  global: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  system_default: "bg-slate-800 text-slate-400 border-slate-700",
};

type DialerSettingValue = string | number | boolean | null | undefined;

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

function generateStrongPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const special = "@#$%!&*";
  const all = upper + lower + digits + special;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];

  const chars = [pick(upper), pick(lower), pick(digits), pick(special)];
  for (let i = chars.length; i < 12; i++) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

interface ManagerOption {
  id: number;
  full_name: string;
  designation_title?: string;
  designation?: { id: number; title: string };
}

export function AccountSettingsTab({
  profile,
  onProfileUpdated,
  onAddToast,
  canUpdateDetails,
  canChangePassword,
  canManageAutoDialer,
}: AccountSettingsTabProps) {
  // Reference dropdown options
  const [designations, setDesignations] = useState<DesignationItem[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [durationProgress, setDurationProgress] = useState<UserDurationProgressResponse | null>(null);

  // Account details form state
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [email, setEmail] = useState(profile.email || "");
  const [companyPhone, setCompanyPhone] = useState(profile.company_phone ?? profile.phone ?? "");
  const [personalPhone, setPersonalPhone] = useState(profile.personal_phone ?? "");
  const [designationId, setDesignationId] = useState<string>(
    profile.designation?.id ? String(profile.designation.id) : ""
  );
  const [reportsToUserId, setReportsToUserId] = useState<string>(
    profile.reporting_manager?.id ? String(profile.reporting_manager.id) : ""
  );
  const [planId, setPlanId] = useState<string>(profile.plan?.id ? String(profile.plan.id) : "");
  const [masterDurationHours, setMasterDurationHours] = useState<string>(
    String(profile.master_duration_hours ?? 0)
  );
  const [savingDetails, setSavingDetails] = useState(false);

  // Dropdown open states
  const [designDropOpen, setDesignDropOpen] = useState(false);
  const [managerDropOpen, setManagerDropOpen] = useState(false);
  const designDropRef = useRef<HTMLDivElement>(null);
  const managerDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (designDropRef.current && !designDropRef.current.contains(e.target as Node)) setDesignDropOpen(false);
      if (managerDropRef.current && !managerDropRef.current.contains(e.target as Node)) setManagerDropOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Auto dialer effective settings / overrides
  const [dialerEffective, setDialerEffective] = useState<EffectiveUserSettingsResponse | null>(null);
  const [dialerDraft, setDialerDraft] = useState<Record<string, DialerSettingValue>>({});
  const [dialerLoading, setDialerLoading] = useState(false);
  const [dialerError, setDialerError] = useState<string | null>(null);
  const [savingDialer, setSavingDialer] = useState(false);

  // Password reset form state (never retrieves or shows stored password)
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [sendPasswordEmail, setSendPasswordEmail] = useState(true);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const loadMetadata = useCallback(async () => {
    const [desigRes, filterRes, plansRes, progressRes, empDirRes] = await Promise.allSettled([
      getDesignations(),
      getDashboardFilters(),
      getPlansList(),
      getUserDurationProgress(profile.id),
      getEmployeesDirectory({ page: 1, page_size: 100 }),
    ]);

    if (desigRes.status === "fulfilled") {
      setDesignations(desigRes.value);
    }

    // 1. Populate all users from Employee Directory (excluding the employee themselves)
    let userOptions: ManagerOption[] = [];
    if (empDirRes.status === "fulfilled" && empDirRes.value?.items && empDirRes.value.items.length > 0) {
      userOptions = empDirRes.value.items
        .filter((u) => u.id !== profile.id)
        .map((u) => ({
          id: u.id,
          full_name: u.full_name,
          designation_title: u.designation?.title,
          designation: u.designation ? { id: u.designation.id, title: u.designation.title } : undefined,
        }));
    }

    // 2. If employee directory didn't return users, fallback to dashboard filters managers
    if (userOptions.length === 0 && filterRes.status === "fulfilled" && filterRes.value?.managers && filterRes.value.managers.length > 0) {
      userOptions = filterRes.value.managers
        .filter((u) => u.id !== profile.id)
        .map((m) => ({
          id: m.id,
          full_name: m.full_name,
          designation_title: m.designation_title,
        }));
    }

    setManagers(userOptions);

    if (plansRes.status === "fulfilled") {
      setPlans(plansRes.value);
    }
    if (progressRes.status === "fulfilled") {
      setDurationProgress(progressRes.value);
      const targetHrs =
        progressRes.value.master_duration_hours ?? progressRes.value.target_hours ?? 0;
      setMasterDurationHours((prev) =>
        profile.master_duration_hours !== undefined && profile.master_duration_hours !== null
          ? prev
          : String(targetHrs)
      );
    }
  }, [profile.id, profile.master_duration_hours]);

  const loadDialerSettings = useCallback(async () => {
    if (!canManageAutoDialer && !canUpdateDetails) return;
    setDialerLoading(true);
    setDialerError(null);
    try {
      const res = await getUserEffectiveMasterSettings(profile.id);
      setDialerEffective(res);
      const initial: Record<string, DialerSettingValue> = {};
      Object.entries(res.settings || {}).forEach(([k, item]) => {
        initial[k] = item.value as DialerSettingValue;
      });
      setDialerDraft(initial);
    } catch (err: unknown) {
      setDialerError(getErrorMessage(err, "Unable to load auto-dialer user overrides."));
    } finally {
      setDialerLoading(false);
    }
  }, [profile.id, canManageAutoDialer, canUpdateDetails]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await Promise.all([loadMetadata(), loadDialerSettings()]);
    };
    void init();
    return () => {
      active = false;
    };
  }, [loadMetadata, loadDialerSettings]);

  const progressTargetHours =
    durationProgress?.master_duration_hours ?? durationProgress?.target_hours ?? 0;
  const progressPct =
    durationProgress?.completion_percentage ?? durationProgress?.progress_pct ?? 0;
  const progressFormatted =
    durationProgress?.current_talking_formatted ??
    `${(durationProgress?.actual_hours ?? 0).toFixed(2)}h`;

  const isDetailsDirty = useMemo(() => {
    const origCompany = profile.company_phone ?? profile.phone ?? "";
    const origPersonal = profile.personal_phone ?? "";
    const origDesig = profile.designation?.id ? String(profile.designation.id) : "";
    const origMgr = profile.reporting_manager?.id ? String(profile.reporting_manager.id) : "";
    const origHours = String(profile.master_duration_hours ?? progressTargetHours);

    return (
      fullName.trim() !== (profile.full_name || "").trim() ||
      email.trim().toLowerCase() !== (profile.email || "").trim().toLowerCase() ||
      companyPhone.trim() !== origCompany.trim() ||
      personalPhone.trim() !== origPersonal.trim() ||
      designationId !== origDesig ||
      reportsToUserId !== origMgr ||
      masterDurationHours !== origHours
    );
  }, [
    fullName,
    email,
    companyPhone,
    personalPhone,
    designationId,
    reportsToUserId,
    masterDurationHours,
    profile,
    progressTargetHours,
  ]);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpdateDetails) return;

    if (!fullName.trim()) {
      onAddToast("Full name is required.", "error");
      return;
    }
    if (!email.trim()) {
      onAddToast("Email address is required.", "error");
      return;
    }
    const parsedHours = Number(masterDurationHours);
    if (Number.isNaN(parsedHours) || parsedHours < 0) {
      onAddToast("Required talking hours must be a number >= 0.", "error");
      return;
    }

    const origCompany = profile.company_phone ?? profile.phone ?? "";
    const origPersonal = profile.personal_phone ?? "";
    const origDesig = profile.designation?.id ? String(profile.designation.id) : "";
    const origMgr = profile.reporting_manager?.id ? String(profile.reporting_manager.id) : "";
    const origHours = String(profile.master_duration_hours ?? progressTargetHours);

    const payload: EmployeeDetailsUpdateRequest = {};
    if (fullName.trim() !== (profile.full_name || "").trim()) payload.full_name = fullName.trim();
    if (email.trim().toLowerCase() !== (profile.email || "").trim().toLowerCase()) {
      payload.email = email.trim().toLowerCase();
    }
    if (companyPhone.trim() !== origCompany.trim()) {
      payload.company_phone = companyPhone.trim() || null;
      payload.phone = companyPhone.trim() || null;
    }
    if (personalPhone.trim() !== origPersonal.trim()) {
      payload.personal_phone = personalPhone.trim() || null;
    }
    if (designationId !== origDesig) {
      payload.designation_id = designationId ? Number(designationId) : null;
    }
    if (reportsToUserId !== origMgr) {
      payload.reports_to_user_id = reportsToUserId ? Number(reportsToUserId) : null;
    }
    if (masterDurationHours !== origHours) {
      payload.master_duration_hours = parsedHours;
    }

    if (Object.keys(payload).length === 0) {
      onAddToast("No changes to save.", "info");
      return;
    }

    setSavingDetails(true);
    try {
      const updated = await updateEmployeeDetails(profile.id, payload);
      const matchedDesig = updated.designation_id
        ? designations.find((d) => d.id === updated.designation_id) ||
          (updated.designation_title ? { id: updated.designation_id, title: updated.designation_title } : profile.designation)
        : null;
      const matchedPlan = updated.plan_id
        ? plans.find((p) => p.id === updated.plan_id) || profile.plan
        : null;
      const matchedMgr = updated.reports_to_user_id
        ? managers.find((m) => m.id === updated.reports_to_user_id)
        : null;

      onProfileUpdated({
        ...profile,
        full_name: updated.full_name,
        email: updated.email,
        phone: updated.phone,
        company_phone: updated.company_phone ?? updated.phone,
        personal_phone: updated.personal_phone ?? null,
        master_duration_hours: updated.master_duration_hours ?? parsedHours,
        password_changed_at: updated.password_changed_at ?? profile.password_changed_at,
        designation: matchedDesig ? { id: matchedDesig.id, title: matchedDesig.title } : null,
        plan: matchedPlan ? { id: matchedPlan.id, name: matchedPlan.name } : null,
        reporting_manager: updated.reports_to_user_id
          ? matchedMgr
            ? {
                id: matchedMgr.id,
                full_name: matchedMgr.full_name,
                designation_title: matchedMgr.designation?.title,
              }
            : profile.reporting_manager
          : null,
      });

      if (payload.master_duration_hours !== undefined) {
        getUserDurationProgress(profile.id)
          .then(setDurationProgress)
          .catch(() => {});
      }
      onAddToast("Employee account details updated successfully.", "success");
    } catch (err: unknown) {
      onAddToast(getErrorMessage(err, "Failed to update employee details."), "error");
    } finally {
      setSavingDetails(false);
    }
  };

  // Auto-dialer override helpers
  const settingItems: EffectiveSettingItem[] = useMemo(() => {
    if (!dialerEffective?.settings) return [];
    return Object.values(dialerEffective.settings);
  }, [dialerEffective]);

  const changedDialerKeys = useMemo(() => {
    const dirty: Record<string, DialerSettingValue> = {};
    settingItems.forEach((item) => {
      if (dialerDraft[item.key] !== item.value) {
        dirty[item.key] = dialerDraft[item.key];
      }
    });
    return dirty;
  }, [settingItems, dialerDraft]);

  const hasOverriddenDialerSettings = useMemo(
    () => settingItems.some((s) => s.is_overridden),
    [settingItems]
  );

  const handleSaveDialerOverrides = async () => {
    if (!canManageAutoDialer || Object.keys(changedDialerKeys).length === 0) return;
    setSavingDialer(true);
    try {
      const updated = await updateUserMasterSettings(profile.id, { settings: changedDialerKeys });
      setDialerEffective(updated);
      const nextDraft: Record<string, DialerSettingValue> = {};
      Object.entries(updated.settings || {}).forEach(([k, item]) => {
        nextDraft[k] = item.value as DialerSettingValue;
      });
      setDialerDraft(nextDraft);
      onAddToast("Auto-dialer user overrides saved.", "success");
    } catch (err: unknown) {
      onAddToast(getErrorMessage(err, "Failed to save auto-dialer overrides."), "error");
    } finally {
      setSavingDialer(false);
    }
  };

  const handleResetDialerOverrides = async () => {
    if (!canManageAutoDialer) return;
    setSavingDialer(true);
    try {
      await resetMasterSettingsOverrides({ scope_type: "user", scope_id: profile.id });
      await loadDialerSettings();
      onAddToast("User auto-dialer overrides reset to inherited defaults.", "success");
    } catch (err: unknown) {
      onAddToast(getErrorMessage(err, "Failed to reset auto-dialer overrides."), "error");
    } finally {
      setSavingDialer(false);
    }
  };

  // Password policy checks (mirrors backend validate_password_policy)
  const passwordChecks = useMemo(
    () => ({
      length: newPassword.length >= 8,
      upper: /[A-Z]/.test(newPassword),
      lower: /[a-z]/.test(newPassword),
      digit: /[0-9]/.test(newPassword),
      special: /[^A-Za-z0-9]/.test(newPassword),
      matches: newPassword.length > 0 && newPassword === confirmPassword,
    }),
    [newPassword, confirmPassword]
  );

  const isPasswordValid =
    passwordChecks.length &&
    passwordChecks.upper &&
    passwordChecks.lower &&
    passwordChecks.digit &&
    passwordChecks.special &&
    passwordChecks.matches;

  const handleGeneratePassword = () => {
    const generated = generateStrongPassword();
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowNewPassword(true);
    setCopiedPassword(false);
    setConfirmResetStep(false);
  };

  const handleCopyDraftPassword = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopiedPassword(true);
      onAddToast("New password copied to clipboard.", "info");
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      onAddToast("Unable to access clipboard.", "error");
    }
  };

  const handleResetPassword = async () => {
    if (!canChangePassword || !isPasswordValid) return;
    setSavingPassword(true);
    try {
      await resetEmployeePassword(profile.id, {
        new_password: newPassword,
        send_email: sendPasswordEmail,
      });
      setNewPassword("");
      setConfirmPassword("");
      setConfirmResetStep(false);
      setShowNewPassword(false);
      onProfileUpdated({
        ...profile,
        password_changed_at: new Date().toISOString(),
      });
      onAddToast(
        sendPasswordEmail
          ? "Password updated and notification email sent."
          : "Password updated successfully. Active sessions revoked.",
        "success"
      );
    } catch (err: unknown) {
      onAddToast(getErrorMessage(err, "Failed to reset user password."), "error");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Metadata Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            System Role &amp; ID
          </span>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-sm font-bold text-white capitalize">
              {(profile.role || "employee").replace(/_/g, " ")}
            </span>
            <span className="text-xs font-mono text-slate-400">#{profile.system_id}</span>
          </div>
        </div>

        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Last Password Change
          </span>
          <span className="mt-1 block text-xs font-semibold text-slate-200 font-mono">
            {profile.password_changed_at
              ? formatISTDateTime(profile.password_changed_at)
              : "Initial setup / Not recorded"}
          </span>
        </div>

        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Daily Target Hours
          </span>
          <div className="mt-1 flex items-center space-x-2">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-sm font-bold text-white">
              {profile.master_duration_hours ?? progressTargetHours} hrs/day
            </span>
          </div>
        </div>

        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Today&apos;s Talk Progress
          </span>
          <div className="mt-1 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-200 font-mono">
              {durationProgress ? progressFormatted : "00:00:00"}
            </span>
            <span
              className={
                durationProgress?.is_completed ? "text-emerald-400 font-bold" : "text-blue-400 font-bold"
              }
            >
              {durationProgress ? `${progressPct.toFixed(0)}%` : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Column 1-2: Editable Profile, Phones, Hierarchy, Plan & Call Duration */}
        <form
          onSubmit={handleSaveDetails}
          className="xl:col-span-2 bg-[#080E1E] border border-slate-800/80 rounded-3xl p-6 shadow-xl space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                <UserIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Account Profile &amp; Calling Targets
                </h3>
                <p className="text-xs text-slate-400">
                  Manage contact phones, designation, reporting manager, and daily talking hour target.
                </p>
              </div>
            </div>

            {!canUpdateDetails && (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] font-semibold text-amber-300 shrink-0">
                <Lock className="w-3 h-3" />
                <span>Read-only (needs update_user_details)</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Full Name */}
            <label className="space-y-1.5 block">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Full Name
              </span>
              <input
                type="text"
                value={fullName}
                disabled={!canUpdateDetails || savingDetails}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder="Employee full name"
              />
            </label>

            {/* Email */}
            <label className="space-y-1.5 block">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Work Email
              </span>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  disabled={!canUpdateDetails || savingDetails}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  placeholder="name@company.com"
                />
              </div>
            </label>

            {/* Company SIM / Primary Phone */}
            <label className="space-y-1.5 block">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Company SIM Phone
              </span>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={companyPhone}
                  disabled={!canUpdateDetails || savingDetails}
                  onChange={(e) => setCompanyPhone(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  placeholder="+91 98765 43210"
                />
              </div>
            </label>

            {/* Personal Phone */}
            <label className="space-y-1.5 block">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Personal Phone (Optional)
              </span>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={personalPhone}
                  disabled={!canUpdateDetails || savingDetails}
                  onChange={(e) => setPersonalPhone(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  placeholder="Personal mobile number"
                />
              </div>
            </label>

            {/* Designation */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Designation / Role Group
              </span>
              <div ref={designDropRef} className="relative">
                <button
                  type="button"
                  disabled={!canUpdateDetails || savingDetails}
                  onClick={() => setDesignDropOpen((o) => !o)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span className={designationId ? "text-white" : "text-slate-400"}>
                    {designationId
                      ? (() => {
                          const d = designations.find((d) => String(d.id) === designationId) ||
                            (profile.designation && String(profile.designation.id) === designationId ? profile.designation : null);
                          return d ? `${d.title}${(d as any).level !== undefined ? ` (Level ${(d as any).level})` : ""}` : "Unassigned";
                        })()
                      : "Unassigned"}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${designDropOpen ? "rotate-180" : ""}`} />
                </button>
                {designDropOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-[#050A15] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden max-h-52 overflow-y-auto">
                    <button
                      type="button"
                      onClick={() => { setDesignationId(""); setDesignDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${!designationId ? "bg-blue-600/20 text-blue-300" : "text-slate-400 hover:bg-slate-800/60"}`}
                    >
                      <span>Unassigned</span>
                      {!designationId && <Check className="w-3.5 h-3.5" />}
                    </button>
                    {designations.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => { setDesignationId(String(d.id)); setDesignDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${designationId === String(d.id) ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                      >
                        <span>{d.title} (Level {d.level})</span>
                        {designationId === String(d.id) && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                    {profile.designation && !designations.some((d) => d.id === profile.designation!.id) && (
                      <button
                        type="button"
                        onClick={() => { setDesignationId(String(profile.designation!.id)); setDesignDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${designationId === String(profile.designation.id) ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                      >
                        <span>{profile.designation.title}</span>
                        {designationId === String(profile.designation.id) && <Check className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Reporting Manager */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Reporting Manager
              </span>
              <div ref={managerDropRef} className="relative">
                <button
                  type="button"
                  disabled={!canUpdateDetails || savingDetails}
                  onClick={() => setManagerDropOpen((o) => !o)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span className={reportsToUserId ? "text-white" : "text-slate-400"}>
                    {reportsToUserId
                      ? (() => {
                          const m = managers.find((m) => String(m.id) === reportsToUserId) ||
                            (profile.reporting_manager && String(profile.reporting_manager.id) === reportsToUserId ? profile.reporting_manager : null);
                          if (!m) return "None (Top-Level)";
                          const desig = (m as any).designation_title || (m as any).designation?.title;
                          return `${m.full_name}${desig ? ` — ${desig}` : ""}`;
                        })()
                      : "None (Top-Level)"}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${managerDropOpen ? "rotate-180" : ""}`} />
                </button>
                {managerDropOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-[#050A15] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden max-h-52 overflow-y-auto">
                    <button
                      type="button"
                      onClick={() => { setReportsToUserId(""); setManagerDropOpen(false); }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${!reportsToUserId ? "bg-blue-600/20 text-blue-300" : "text-slate-400 hover:bg-slate-800/60"}`}
                    >
                      <span>None (Top-Level)</span>
                      {!reportsToUserId && <Check className="w-3.5 h-3.5" />}
                    </button>
                    {managers.map((m) => {
                      const desig = m.designation_title || m.designation?.title;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => { setReportsToUserId(String(m.id)); setManagerDropOpen(false); }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${reportsToUserId === String(m.id) ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                        >
                          <span>{m.full_name}{desig ? ` — ${desig}` : ""}</span>
                          {reportsToUserId === String(m.id) && <Check className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                    {profile.reporting_manager && !managers.some((m) => m.id === profile.reporting_manager!.id) && (
                      <button
                        type="button"
                        onClick={() => { setReportsToUserId(String(profile.reporting_manager!.id)); setManagerDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${reportsToUserId === String(profile.reporting_manager.id) ? "bg-blue-600/20 text-blue-300" : "text-slate-200 hover:bg-slate-800/60"}`}
                      >
                        <span>{profile.reporting_manager.full_name}</span>
                        {reportsToUserId === String(profile.reporting_manager.id) && <Check className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Required Call Duration */}
            <label className="space-y-1.5 block">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Required Call Duration (Hours / Day)
              </span>
              <input
                type="number"
                min={0}
                step="any"
                value={masterDurationHours}
                disabled={!canUpdateDetails || savingDetails}
                onChange={(e) => setMasterDurationHours(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder="0"
              />
            </label>
          </div>

          {/* Duration progress visual */}
          {durationProgress && (
            <div className="bg-[#050A15] border border-slate-800/80 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">
                  Today&apos;s Duration Target Completion
                </span>
                <span className="font-mono text-slate-400">
                  {progressFormatted} logged / {progressTargetHours}h target ({progressPct.toFixed(1)}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    durationProgress.is_completed ? "bg-emerald-500" : "bg-blue-500"
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(0, progressPct))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {canUpdateDetails && (
            <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
              <button
                type="submit"
                disabled={!isDetailsDirty || savingDetails}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingDetails ? "Saving Changes..." : "Save Account Details"}</span>
              </button>
            </div>
          )}
        </form>

        {/* Column 3: Password & Security Card (Option B: Reset Only, Never Show Stored Password) */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="flex items-center space-x-3 border-b border-slate-800/80 pb-4">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Password &amp; Security
              </h3>
              <p className="text-xs text-slate-400">
                Change or reset login credentials.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-3.5 text-[11px] text-slate-400 leading-relaxed flex items-start space-x-2.5">
            <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              Existing passwords are irreversibly hashed and cannot be viewed. Setting a new password immediately revokes active sessions.
            </span>
          </div>

          {!canChangePassword ? (
            <div className="rounded-2xl bg-amber-500/5 border border-amber-500/20 p-5 text-center space-y-2">
              <Lock className="w-6 h-6 text-amber-400 mx-auto" />
              <p className="text-xs font-semibold text-amber-300">
                Password Management Restricted
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Your role does not include the <code className="text-amber-300">change_user_password</code> permission.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  New Password
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center space-x-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate</span>
                  </button>
                  {newPassword && (
                    <button
                      type="button"
                      onClick={handleCopyDraftPassword}
                      className="inline-flex items-center space-x-1 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedPassword ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedPassword ? "Copied" : "Copy"}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  disabled={savingPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setConfirmResetStep(false);
                  }}
                  autoComplete="new-password"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                  placeholder="Enter new password"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  aria-label={showNewPassword ? "Hide password" : "Show password"}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Confirm New Password
                </span>
                <input
                  type={showNewPassword ? "text" : "password"}
                  value={confirmPassword}
                  disabled={savingPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setConfirmResetStep(false);
                  }}
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050A15] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                  placeholder="Re-enter new password"
                />
              </label>

              {/* Password policy indicators */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {[
                  { ok: passwordChecks.length, label: "8+ characters" },
                  { ok: passwordChecks.upper, label: "Uppercase (A-Z)" },
                  { ok: passwordChecks.lower, label: "Lowercase (a-z)" },
                  { ok: passwordChecks.digit, label: "Number (0-9)" },
                  { ok: passwordChecks.special, label: "Special symbol" },
                  { ok: passwordChecks.matches, label: "Passwords match" },
                ].map((rule) => (
                  <div
                    key={rule.label}
                    className={`flex items-center space-x-1.5 ${
                      rule.ok ? "text-emerald-400" : "text-slate-500"
                    }`}
                  >
                    <Check className="w-3 h-3 shrink-0" />
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>

              <label className="flex items-center space-x-2.5 text-xs text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={sendPasswordEmail}
                  onChange={(e) => setSendPasswordEmail(e.target.checked)}
                  className="rounded border-slate-700 bg-[#050A15] text-amber-500 focus:ring-amber-500"
                />
                <span>Send updated credentials via email</span>
              </label>

              {!confirmResetStep ? (
                <button
                  type="button"
                  disabled={!isPasswordValid || savingPassword}
                  onClick={() => setConfirmResetStep(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-amber-600/20 transition-all cursor-pointer"
                >
                  Change Password
                </button>
              ) : (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3.5 space-y-3">
                  <p className="text-[11px] text-amber-200 leading-relaxed">
                    Confirm resetting password for <strong>{profile.full_name}</strong>? Their existing sessions will be signed out.
                  </p>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      disabled={savingPassword}
                      onClick={() => setConfirmResetStep(false)}
                      className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingPassword}
                      onClick={handleResetPassword}
                      className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white cursor-pointer"
                    >
                      {savingPassword ? "Updating..." : "Confirm Reset"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Auto-Dialer User Overrides Card */}
      {(canManageAutoDialer || canUpdateDetails) && (
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Auto-Dialer &amp; Master Settings Overrides
                </h3>
                <p className="text-xs text-slate-400">
                  Per-user overrides take precedence over Designation and Organization defaults.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2.5 shrink-0">
              <button
                type="button"
                onClick={loadDialerSettings}
                disabled={dialerLoading}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-[#050A15] hover:bg-slate-800/80 border border-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${dialerLoading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>

              {canManageAutoDialer && hasOverriddenDialerSettings && (
                <button
                  type="button"
                  onClick={handleResetDialerOverrides}
                  disabled={savingDialer}
                  className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Overrides</span>
                </button>
              )}

              {canManageAutoDialer && (
                <button
                  type="button"
                  onClick={handleSaveDialerOverrides}
                  disabled={savingDialer || Object.keys(changedDialerKeys).length === 0}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-white shadow-lg shadow-cyan-600/20 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingDialer ? "Saving..." : "Save Overrides"}</span>
                </button>
              )}
            </div>
          </div>

          {dialerLoading && settingItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Loading effective auto-dialer settings...
            </div>
          ) : dialerError ? (
            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 text-xs text-slate-400">
              {dialerError}
            </div>
          ) : settingItems.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No configurable master settings available for this employee.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {settingItems.map((item) => {
                const currentVal = dialerDraft[item.key] ?? item.value;
                const badgeClass =
                  SOURCE_BADGE_MAP[item.source] || SOURCE_BADGE_MAP.system_default;
                const isBool =
                  item.data_type === "boolean" || typeof item.value === "boolean";
                const isNum =
                  item.data_type === "integer" ||
                  item.data_type === "float" ||
                  typeof item.value === "number";

                return (
                  <div
                    key={item.key}
                    className="rounded-2xl bg-[#050A15] border border-slate-800/90 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-white leading-snug">
                          {item.label || item.key}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase shrink-0 ${badgeClass}`}
                        >
                          {item.source === "user" ? "User Override" : item.source}
                        </span>
                      </div>
                      {item.description && (
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-1">
                      {isBool ? (
                        <button
                          type="button"
                          disabled={!canManageAutoDialer || savingDialer}
                          onClick={() =>
                            setDialerDraft((prev) => ({
                              ...prev,
                              [item.key]: !Boolean(currentVal),
                            }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            Boolean(currentVal)
                              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                              : "bg-slate-800 border-slate-700 text-slate-400"
                          }`}
                        >
                          {Boolean(currentVal) ? "Enabled" : "Disabled"}
                        </button>
                      ) : isNum ? (
                        <input
                          type="number"
                          value={currentVal ?? 0}
                          disabled={!canManageAutoDialer || savingDialer}
                          onChange={(e) => {
                            const parsed =
                              item.data_type === "float"
                                ? parseFloat(e.target.value)
                                : parseInt(e.target.value, 10);
                            setDialerDraft((prev) => ({
                              ...prev,
                              [item.key]: Number.isNaN(parsed) ? 0 : parsed,
                            }));
                          }}
                          className="w-full px-3 py-1.5 rounded-lg bg-[#080E1E] border border-slate-700/80 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                        />
                      ) : (
                        <input
                          type="text"
                          value={String(currentVal ?? "")}
                          disabled={!canManageAutoDialer || savingDialer}
                          onChange={(e) =>
                            setDialerDraft((prev) => ({
                              ...prev,
                              [item.key]: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-1.5 rounded-lg bg-[#080E1E] border border-slate-700/80 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
