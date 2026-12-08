"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  User,
  UserPlus,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  Briefcase,
  ChevronDown,
  Clock,
  Settings,
  HelpCircle,
  FileText,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  PlusCircle,
  Users,
  ArrowRight,
  Check,
  Info,
  ChevronLeft,
  X,
  ShieldCheck,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { createEmployee, getEmployeesDirectory } from "@/lib/employee-api";
import { getDesignations, getDashboardFilters, getStoredToken } from "@/lib/api";
import { BulkUploadUsers } from "@/components/BulkUpload/BulkUploadUsers";
import { CreateUserRequest, UserResponseItem } from "@/types/auth";
import { DesignationItem } from "@/types/api";

interface ManagerOption {
  id: number;
  full_name: string;
  designation_title?: string;
}

export function AddEmployeeView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { can, addToast } = useSession();

  // Mode: "single" | "bulk"
  const tabParam = searchParams.get("tab");
  const [mode, setMode] = useState<"single" | "bulk">(
    tabParam === "bulk" ? "bulk" : "single"
  );

  // Sync mode with query param if it changes
  useEffect(() => {
    if (tabParam === "bulk") {
      setMode("bulk");
    } else if (tabParam === "single") {
      setMode("single");
    }
  }, [tabParam]);

  // Form State
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [personalPhone, setPersonalPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sendEmailTo, setSendEmailTo] = useState("");
  const [designationId, setDesignationId] = useState<number>(0);
  const [reportsToUserId, setReportsToUserId] = useState<number>(0);
  const [masterDurationHours, setMasterDurationHours] = useState("");
  const [accountStatus, setAccountStatus] = useState<"active" | "inactive" | "pending">("active");
  const [notes, setNotes] = useState("");

  // UI / Async State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [createdUser, setCreatedUser] = useState<UserResponseItem | null>(null);

  // Designations & Managers State
  const [designations, setDesignations] = useState<DesignationItem[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [isLoadingMeta, setIsLoadingMeta] = useState(true);

  // Fetch designations & managers on mount
  useEffect(() => {
    let isMounted = true;

    async function loadMeta() {
      setIsLoadingMeta(true);
      try {
        // 1. Fetch designations
        let fetchedDesigs: DesignationItem[] = [];
        try {
          fetchedDesigs = await getDesignations();
        } catch {
          // fallback to localStorage or empty
          if (typeof window !== "undefined") {
            try {
              const cached = localStorage.getItem("leadlens_cached_designations");
              if (cached) fetchedDesigs = JSON.parse(cached);
            } catch (_) {}
          }
        }

        // 2. Fetch managers from all employees in directory (fallback to dashboard filters)
        let fetchedManagers: ManagerOption[] = [];
        try {
          const empDir = await getEmployeesDirectory({ page: 1, page_size: 100 });
          if (empDir?.items && empDir.items.length > 0) {
            fetchedManagers = empDir.items.map((u) => ({
              id: u.id,
              full_name: u.full_name,
              designation_title: u.designation?.title,
            }));
          }
        } catch {
          // ignore directory fetch error
        }

        try {
          const filterData = await getDashboardFilters();
          if (fetchedManagers.length === 0 && filterData?.managers && Array.isArray(filterData.managers)) {
            fetchedManagers = filterData.managers.map((m) => ({
              id: m.id,
              full_name: m.full_name,
              designation_title: m.designation_title,
            }));
          }
          if (fetchedDesigs.length === 0 && filterData?.designations && Array.isArray(filterData.designations)) {
            fetchedDesigs = filterData.designations.map((d) => ({
              id: d.id,
              title: d.title,
              level: 2,
              is_system: false,
              created_at: new Date().toISOString(),
              permissions: [],
            }));
          }
        } catch {
          // ignore filter fetch error
        }

        if (isMounted) {
          if (fetchedDesigs.length > 0) {
            setDesignations(fetchedDesigs);
            // Default designation to the first non-superadmin or first available
            const defaultDesig = fetchedDesigs.find((d) => d.id !== 1) || fetchedDesigs[0];
            setDesignationId(Number(defaultDesig.id));
          }
          if (fetchedManagers.length > 0) {
            setManagers(fetchedManagers);
          }
        }
      } catch (err) {
        console.error("Failed to load metadata for Add Employee:", err);
      } finally {
        if (isMounted) setIsLoadingMeta(false);
      }
    }

    loadMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleResetForm = () => {
    setFullName("");
    setEmail("");
    setCompanyPhone("");
    setPersonalPhone("");
    setPassword("");
    setSendEmailTo("");
    if (designations.length > 0) {
      const defaultDesig = designations.find((d) => d.id !== 1) || designations[0];
      setDesignationId(Number(defaultDesig.id));
    }
    setReportsToUserId(0);
    setMasterDurationHours("");
    setAccountStatus("active");
    setNotes("");
    setErrorMessage(null);
    setSuccessMessage(null);
    setCreatedUser(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!fullName.trim() || !email.trim() || !companyPhone.trim() || !password.trim()) {
      setErrorMessage("Please fill in all mandatory fields (Name, Email, Company Phone, Password).");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    setIsSubmitting(true);
    try {
      const parsedHours = masterDurationHours.trim() ? parseInt(masterDurationHours.trim(), 10) : null;
      const payload: CreateUserRequest = {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: companyPhone.trim(),
        company_phone: companyPhone.trim(),
        personal_phone: personalPhone.trim() || undefined,
        password: password,
        designation_id: Number(designationId) || (designations[0]?.id ? Number(designations[0].id) : 2),
        reports_to_user_id: Number(reportsToUserId) || 0,
        master_duration_hours: parsedHours !== null && !isNaN(parsedHours) ? parsedHours : null,
        send_email_to: sendEmailTo.trim() || undefined,
      };

      const result = await createEmployee(payload);
      setCreatedUser(result);
      setSuccessMessage(`Employee "${result.full_name}" (ID #${result.id}) onboarded successfully!`);
      addToast(`Employee "${result.full_name}" added successfully.`, "success");
    } catch (err: any) {
      const msg = err?.message || "Failed to onboard employee. Please verify details and try again.";
      setErrorMessage(msg);
      addToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedDesignation = useMemo(() => {
    return designations.find((d) => Number(d.id) === Number(designationId));
  }, [designations, designationId]);

  const selectedManager = useMemo(() => {
    return managers.find((m) => Number(m.id) === Number(reportsToUserId));
  }, [managers, reportsToUserId]);

  const initials = useMemo(() => {
    if (!fullName.trim()) return "EM";
    const parts = fullName.trim().split(" ");
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [fullName]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header & Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="flex items-center space-x-3.5">
          <Link
            href="/employees/directory"
            className="w-9 h-9 rounded-xl bg-[#0B1324] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 flex items-center justify-center transition-colors shadow-sm"
            title="Back to Employee Directory"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Onboard New Employee
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30">
                ERP Management
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Create an individual employee account or upload teams in bulk using CSV/Excel.
            </p>
          </div>
        </div>

        {/* Single vs Bulk Toggle Tabs */}
        <div className="bg-[#0B1222] border border-slate-800/90 p-1 rounded-2xl flex items-center space-x-1 self-start sm:self-auto shadow-lg">
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === "single"
                ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                : "text-slate-400 hover:text-slate-200 hover:bg-[#0E1729]"
            }`}
          >
            <User className="w-3.5 h-3.5 text-blue-400" />
            <span>Single Employee</span>
          </button>

          <button
            type="button"
            onClick={() => setMode("bulk")}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === "bulk"
                ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                : "text-slate-400 hover:text-slate-200 hover:bg-[#0E1729]"
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-cyan-400" />
            <span>Bulk Upload</span>
          </button>
        </div>
      </div>

      {/* Mode View: Bulk Upload */}
      {mode === "bulk" ? (
        <div className="animate-in fade-in duration-300">
          <BulkUploadUsers
            onSuccess={() => {
              addToast("Bulk employee upload completed successfully!", "success");
              router.push("/employees/directory");
            }}
            onViewList={() => router.push("/employees/directory")}
          />
        </div>
      ) : createdUser ? (
        /* SUCCESS POPUP / VIEW */
        <div className="w-full max-w-xl mx-auto animate-in fade-in duration-300 py-4">
          <div className="bg-[#0B1222] border border-slate-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden text-center">
            {/* Ambient Background Glow */}
            <div className="w-36 h-36 bg-blue-600/20 rounded-full blur-2xl absolute top-6 left-1/2 -translate-x-1/2 pointer-events-none" />

            {/* Close Button */}
            <button
              type="button"
              onClick={handleResetForm}
              className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors cursor-pointer p-1 rounded-lg hover:bg-slate-800/60"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Top Graphic Illustration */}
            <div className="relative w-full max-w-[180px] h-28 mx-auto flex items-center justify-center pt-2">
              <div className="w-28 h-28 bg-[#2F80ED]/20 rounded-full blur-xl absolute inset-0 m-auto pointer-events-none" />
              <img
                src="/Main Graphic Assembly.png"
                alt="User Invited"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
                className="w-36 h-auto object-contain relative z-10 drop-shadow-[0_10px_25px_rgba(47,128,237,0.4)]"
              />
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shadow-lg">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
            </div>

            {/* Main Title & Subtitle */}
            <h2 className="text-2xl font-extrabold text-white tracking-tight mt-3">
              Employee Onboarded Successfully!
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              The login credentials and welcome instructions have been processed for this account.
            </p>

            {/* Card 1: Invited Employee Details */}
            <div className="mt-6 bg-[#070D1E] border border-slate-800/80 rounded-2xl p-4.5 text-left space-y-4 shadow-inner">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#1F6AE1] border border-blue-400/30 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-md">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-white text-sm tracking-tight truncate">
                      {createdUser.full_name}
                    </h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                      {createdUser.email}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0A2E23] text-emerald-400 border border-emerald-500/30 inline-flex items-center space-x-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" />
                    <span>Credentials Sent</span>
                  </span>
                  <p className="text-[10px] text-slate-500 font-mono mt-1">
                    ID #{createdUser.id}
                  </p>
                </div>
              </div>

              {/* Designation & Master Duration */}
              <div className="border-t border-slate-800/60 pt-3 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Designation</span>
                  <div className="flex items-center space-x-1.5 mt-1">
                    <Briefcase className="w-3.5 h-3.5 text-[#2F80ED]" />
                    <span className="font-bold text-white text-xs truncate">
                      {designations.find((d) => d.id === createdUser.designation_id)?.title || "Assigned Role"}
                    </span>
                  </div>
                </div>

                {createdUser.master_duration_hours !== undefined && createdUser.master_duration_hours !== null && (
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 font-medium block">Master Target</span>
                    <span className="text-xs font-mono font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-lg border border-blue-500/20 mt-1 inline-block">
                      {createdUser.master_duration_hours} hrs target
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Card 2: What Happens Next? */}
            <div className="mt-4 bg-[#070D1E] border border-slate-800/80 rounded-2xl p-4 text-left space-y-2.5">
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4 text-[#2F80ED]" />
                <h4 className="text-xs font-bold text-white">What happens next?</h4>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-start space-x-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5 stroke-[2.5]" />
                  <span>The employee can immediately log in to the LeadLens Mobile App or Web ERP using their credentials.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5 stroke-[2.5]" />
                  <span>Outgoing calls made from the verified company SIM will be tracked automatically based on their designation permissions.</span>
                </li>
              </ul>
            </div>

            {/* Bottom Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-6">
              <button
                type="button"
                onClick={handleResetForm}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0E1626] hover:bg-[#16233B] text-slate-200 border border-slate-700/80 text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-slate-400" />
                <span>Add Another Employee</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/employees/directory")}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-[#2F80ED]/30 transition-all cursor-pointer"
              >
                <span>View Employee Directory</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* SINGLE EMPLOYEE ONBOARDING FORM & PREVIEW */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT 2 COLUMNS: FORM CARDS */}
          <div className="lg:col-span-2 space-y-6">
            {/* Error & Success Banners */}
            {errorMessage && (
              <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* CARD 1: USER INFORMATION */}
              <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
                <div className="flex items-center space-x-3 pb-2 border-b border-slate-800/60">
                  <div className="w-8 h-8 rounded-xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-sm">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">Employee Information</h3>
                    <p className="text-[11px] text-slate-400">Enter the primary personal and contact details.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Full Name <span className="text-amber-400">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Ramesh Kumar"
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all"
                      />
                    </div>
                  </div>

                  {/* Email Address */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Work Email <span className="text-amber-400">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ramesh@company.com"
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  {/* Company Phone */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-blue-400" />
                        Company Calling SIM <span className="text-amber-400">*</span>
                      </span>
                      <span className="text-[10px] text-blue-400 font-mono">Work Number</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        required
                        value={companyPhone}
                        onChange={(e) => setCompanyPhone(e.target.value)}
                        placeholder="e.g. 9820123456"
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  {/* Personal Phone */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        Personal SIM <span className="text-slate-500 font-normal">(Optional)</span>
                      </span>
                      <span className="text-[10px] text-emerald-400 font-mono">Excluded SIM</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        value={personalPhone}
                        onChange={(e) => setPersonalPhone(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/50 transition-all font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  {/* Initial Password */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Initial Password <span className="text-amber-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 characters"
                        className={`w-full bg-[#050B17] border ${
                          password && password.length < 8
                            ? "border-amber-500/60 focus:border-amber-500 focus:ring-amber-500"
                            : "border-slate-800 focus:border-blue-500/80 focus:ring-blue-500/50"
                        } rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 transition-all font-mono text-[11px]`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {password && password.length < 8 && (
                      <p className="text-[10px] text-amber-400 flex items-center space-x-1 font-mono pt-0.5">
                        <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>Minimum 8 characters required</span>
                      </p>
                    )}
                  </div>

                  {/* Send Mail To */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                      <span>Send Mail To <span className="text-slate-500 font-normal">(Optional)</span></span>
                      <span className="text-[10px] text-slate-500">Defaults to Work Email</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={sendEmailTo}
                        onChange={(e) => setSendEmailTo(e.target.value)}
                        placeholder="alternate@domain.com"
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* CARD 2: ROLE & REPORTING */}
              <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
                <div className="flex items-center space-x-3 pb-2 border-b border-slate-800/60">
                  <div className="w-8 h-8 rounded-xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-sm">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">Role & Reporting</h3>
                    <p className="text-[11px] text-slate-400">Assign designation and reporting hierarchy.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Designation */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Designation <span className="text-amber-400">*</span>
                    </label>
                    <div className="relative">
                      <select
                        value={designationId}
                        onChange={(e) => setDesignationId(Number(e.target.value))}
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer pr-9"
                      >
                        {isLoadingMeta && designations.length === 0 ? (
                          <option value="" disabled className="bg-[#080E1E] text-slate-400">
                            Loading designations...
                          </option>
                        ) : designations.length > 0 ? (
                          designations.map((desig) => (
                            <option key={desig.id} value={desig.id} className="bg-[#080E1E] text-slate-200">
                              {desig.title} (Level {desig.level})
                            </option>
                          ))
                        ) : (
                          <option value={2} className="bg-[#080E1E] text-slate-200">
                            Sales Executive
                          </option>
                        )}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Reports To (Manager) */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Reports To (Manager) <span className="text-slate-500 font-normal">(Optional)</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={reportsToUserId}
                        onChange={(e) => setReportsToUserId(Number(e.target.value) || 0)}
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                      >
                        <option value={0} className="bg-[#080E1E] text-slate-400">
                          None (Top Level / Direct Super Admin)
                        </option>
                        {managers.map((u) => (
                          <option key={u.id} value={u.id} className="bg-[#080E1E] text-slate-200">
                            {u.full_name} ({u.designation_title || "Manager"})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Master Target Duration (Hours) */}
                  <div className="space-y-1.5 sm:col-span-2 pt-2 border-t border-slate-800/60">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        <span>Master Target Duration (Hours)</span>
                      </label>
                      <span className="text-[10px] text-slate-500 font-mono">e.g. 50, 100 hrs</span>
                    </div>
                    <div className="relative">
                      <Clock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={masterDurationHours}
                        onChange={(e) => setMasterDurationHours(e.target.value)}
                        placeholder="Enter required talking hours target (e.g. 50)"
                        className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400">
                      The target connected talking hours needed for this candidate to complete their onboarding milestone.
                    </p>
                  </div>
                </div>
              </div>

              {/* CARD 3: ACCOUNT & ACCESS */}
              <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
                <div className="flex items-center space-x-3 pb-2 border-b border-slate-800/60">
                  <div className="w-8 h-8 rounded-xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-sm">
                    <Settings className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">Account & Access</h3>
                    <p className="text-[11px] text-slate-400">Configure status and initial preferences.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  {/* Account Status Pills */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-300">Account Status</label>
                    <div className="p-1 rounded-xl bg-[#050B17] border border-slate-800 flex items-center space-x-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setAccountStatus("active")}
                        className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                          accountStatus === "active"
                            ? "bg-[#0F2D25] border border-emerald-500/40 text-emerald-400 shadow-sm"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>Active</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAccountStatus("inactive")}
                        className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                          accountStatus === "inactive"
                            ? "bg-slate-800 border border-slate-700 text-slate-200 shadow-sm"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        <span>Inactive</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAccountStatus("pending")}
                        className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                          accountStatus === "pending"
                            ? "bg-[#2A230F] border border-amber-500/40 text-amber-400 shadow-sm"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                        <span>Pending</span>
                      </button>
                    </div>
                  </div>

                  {/* Welcome Email Info */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-300">Welcome Email</label>
                    <div className="p-2.5 rounded-xl bg-[#050B17] border border-slate-800 flex items-center space-x-3">
                      <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                        <Mail className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-slate-200 block">
                          Credentials dispatch
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono block mt-0.5">
                          ✓ Automated dispatch on creation
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add any internal onboarding notes..."
                    className="w-full bg-[#050B17] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all resize-none"
                  />
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center justify-end space-x-3 pt-1">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-4 py-2 rounded-xl bg-[#0B1222] hover:bg-[#121E36] text-slate-300 border border-slate-800 text-xs font-semibold transition-all cursor-pointer"
                >
                  Reset Form
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white font-semibold text-xs transition-all shadow-lg shadow-[#2F80ED]/30 cursor-pointer disabled:opacity-50 flex items-center space-x-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>Onboarding Employee…</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Onboard Employee</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* RIGHT 1 COLUMN: REALTIME PREVIEW & NOTES */}
          <div className="space-y-6">
            {/* CARD 1: LIVE PREVIEW */}
            <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-1 border-b border-slate-800/60">
                <div className="flex items-center space-x-2">
                  <UserCheck className="w-4 h-4 text-[#2F80ED]" />
                  <h3 className="text-sm font-bold text-white tracking-tight">Employee Preview</h3>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">Live</span>
              </div>

              {/* Banner */}
              <div className="bg-[#070D1E] border border-slate-800/80 rounded-xl p-4 flex items-center space-x-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#142A4E] border border-blue-500/30 text-[#2F80ED] font-extrabold text-sm flex items-center justify-center shrink-0 shadow-md">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-white text-sm tracking-tight truncate">
                    {fullName.trim() || "Employee Name"}
                  </h4>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                    ID auto-generated
                  </p>
                </div>
              </div>

              {/* Summary Rows */}
              <div className="space-y-2.5 pt-1 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                  <span className="text-slate-400">Email</span>
                  <span className="text-slate-200 font-mono text-[11px] truncate max-w-[170px]">
                    {email || "name@company.com"}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                  <span className="text-slate-400">Company SIM</span>
                  <span className="text-slate-200 font-mono text-[11px]">
                    {companyPhone || "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                  <span className="text-slate-400">Designation</span>
                  <span className="text-slate-200 font-semibold truncate max-w-[170px]">
                    {selectedDesignation?.title || "Sales Executive"}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                  <span className="text-slate-400">Reports To</span>
                  <span className="text-slate-200 truncate max-w-[170px]">
                    {selectedManager ? selectedManager.full_name : "Direct Super Admin"}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                  <span className="text-slate-400">Status</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 inline-flex items-center space-x-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span className="capitalize">{accountStatus}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-400">Master Duration</span>
                  <span className="text-slate-200 font-mono text-[11px]">
                    {masterDurationHours.trim() ? (
                      <span className="text-blue-400 font-bold bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                        {masterDurationHours.trim()} hrs
                      </span>
                    ) : (
                      <span className="text-slate-500 italic">Not set</span>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* CARD 2: GUIDELINES & NOTES */}
            <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-3.5">
              <div className="flex items-center space-x-2 pb-1 border-b border-slate-800/60">
                <HelpCircle className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold text-white tracking-tight">Onboarding Guidelines</h3>
              </div>

              <div className="space-y-3 pt-0.5 text-xs text-slate-300">
                <div className="flex items-start space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <p className="leading-relaxed">
                    Mandatory fields are marked with <span className="text-amber-400 font-bold">*</span>.
                  </p>
                </div>

                <div className="flex items-start space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <p className="leading-relaxed">
                    Ensure the employee&apos;s email address is unique and valid within your organization.
                  </p>
                </div>

                <div className="flex items-start space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <p className="leading-relaxed">
                    The initial password must be at least 8 characters. The employee can reset it on first login.
                  </p>
                </div>

                <div className="flex items-start space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                    4
                  </span>
                  <p className="leading-relaxed">
                    Calls made from the verified calling SIM are recorded and analyzed securely based on role policies.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
