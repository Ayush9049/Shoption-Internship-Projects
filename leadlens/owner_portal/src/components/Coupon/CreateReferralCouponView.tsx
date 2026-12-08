"use client";

import React, { useState } from "react";
import { CalendarDatePicker } from "./CalendarDatePicker";
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Copy,
  Check,
  Calendar,
  SlidersHorizontal,
  Info,
  Gift,
  Tag,
  ShieldCheck,
  Layers,
  Sparkles,
  X,
  User,
  Users,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { ReferralCouponItem } from "./CouponReferralsView";
import { CreateReferralPayload, ReferralCreateResponse } from "@/types/referral";

interface CreateReferralCouponViewProps {
  onCancel: () => void;
  onCreated: (referral: ReferralCouponItem) => void;
  onViewDetails?: (referral: ReferralCouponItem) => void;
}

/**
 * Format human-readable date or date string to backend ISO format (e.g. 2026-09-01T00:00:00+05:30)
 */
function formatToBackendIso(val: string, isEndOfDay: boolean): string {
  const trimmed = (val || "").trim();
  if (!trimmed) {
    return isEndOfDay ? "2026-12-31T23:59:59+05:30" : "2026-09-01T00:00:00+05:30";
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T${isEndOfDay ? "23:59:59" : "00:00:00"}+05:30`;
  }
  const monthMap: Record<string, string> = {
    jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
    jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
  };
  const parts = trimmed.split(/[\s-]+/);
  if (parts.length >= 2) {
    let day = parts[0].padStart(2, "0");
    const monthStr = parts[1].toLowerCase().slice(0, 3);
    const month = monthMap[monthStr] || parts[1].padStart(2, "0");
    let year = parts[2] || "2026";
    if (year.length === 2) year = `20${year}`;
    if (/^\d{4}$/.test(day)) {
      const t = day; day = (parts[2] || "01").padStart(2, "0"); year = t;
    }
    return `${year}-${month}-${day}T${isEndOfDay ? "23:59:59" : "00:00:00"}+05:30`;
  }
  return isEndOfDay ? "2026-12-31T23:59:59+05:30" : "2026-09-01T00:00:00+05:30";
}

export function CreateReferralCouponView({
  onCancel,
  onCreated,
  onViewDetails,
}: CreateReferralCouponViewProps) {
  const { addToast } = useSession();

  // 1. Program Details
  const [programName, setProgramName] = useState("Refer & Save 20%");
  const [code, setCode] = useState("REFER20");
  const [description, setDescription] = useState(
    "Refer LeadLens to your network and both of you get 20% off on the plan purchase."
  );

  // 2. Rewards
  const [referrerType, setReferrerType] = useState<"percentage" | "fixed">("percentage");
  const [referrerValue, setReferrerValue] = useState("20");

  const [inviteeType, setInviteeType] = useState<"percentage" | "fixed">("percentage");
  const [inviteeValue, setInviteeValue] = useState("20");

  // 3. Applicable On
  const [applicableScope, setApplicableScope] = useState<"all" | "select">("all");
  const [selectedPlans, setSelectedPlans] = useState<string[]>([
    "Connect",
    "Insight",
  ]);

  // 4. Validity
  const [validFrom, setValidFrom] = useState("01 Sep 2026");
  const [validTill, setValidTill] = useState("31 Dec 2026");

  // 5. Additional Settings
  const [maxUsesPerReferrer, setMaxUsesPerReferrer] = useState("10");
  const [totalProgramLimit, setTotalProgramLimit] = useState("500");
  const [isEnabled, setIsEnabled] = useState(true);

  // Submit loading state
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Copied code feedback for preview
  const [isCopied, setIsCopied] = useState(false);

  // Success Modal state
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [createdSuccessReferral, setCreatedSuccessReferral] = useState<{
    code: string;
    referrerReward: string;
    inviteeReward: string;
    validity: string;
    status: string;
    message?: string;
    shareLink?: string;
    item: ReferralCouponItem;
  } | null>(null);
  const [isModalCodeCopied, setIsModalCodeCopied] = useState(false);

  const handleCopyModalCode = (text: string) => {
    navigator.clipboard?.writeText(text);
    setIsModalCodeCopied(true);
    addToast(`Referral code "${text}" copied!`, "success");
    setTimeout(() => setIsModalCodeCopied(false), 2000);
  };

  const handleCompleteSuccess = () => {
    setIsSuccessModalOpen(false);
    if (createdSuccessReferral) {
      onCreated(createdSuccessReferral.item);
    } else {
      onCancel();
    }
  };

  // Generate random code helper
  const handleGenerateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let randomStr = "REF";
    for (let i = 0; i < 4; i++) {
      randomStr += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCode(randomStr);
    addToast(`Generated new referral code "${randomStr}"`, "info");
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(code);
    setIsCopied(true);
    addToast(`Referral code "${code}" copied!`, "success");
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!programName.trim()) {
      addToast("Please provide a program name.", "error");
      return;
    }
    if (!code.trim()) {
      addToast("Please provide a referral code.", "error");
      return;
    }

    setIsSubmitting(true);

    const cleanReferrerVal = parseFloat(referrerValue) || 20.0;
    const cleanInviteeVal = parseFloat(inviteeValue) || 20.0;
    const cleanMaxUses = parseInt(maxUsesPerReferrer, 10) || 10;
    const cleanTotalLimit = parseInt(totalProgramLimit, 10) || 500;

    const validFromIso = formatToBackendIso(validFrom, false);
    const validTillIso = formatToBackendIso(validTill, true);

    const payload: CreateReferralPayload = {
      program_name: programName.trim(),
      referral_code: code.trim().toUpperCase(),
      program_description: description.trim(),
      referrer_reward_type: referrerType === "percentage" ? "percentage" : "fixed_amount",
      referrer_reward_value: cleanReferrerVal,
      invitee_reward_type: inviteeType === "percentage" ? "percentage" : "fixed_amount",
      invitee_reward_value: cleanInviteeVal,
      applicable_plans: applicableScope === "all" ? "all" : selectedPlans,
      valid_from: validFromIso,
      valid_till: validTillIso,
      max_uses_per_referrer: cleanMaxUses,
      total_program_limit: cleanTotalLimit,
      is_enabled: isEnabled,
    };

    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch("/api/owner/referrals", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const resJson = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errMsg = resJson.detail || resJson.message || `Failed to create referral program (${response.status})`;
        addToast(errMsg, "error");
        setIsSubmitting(false);
        return;
      }

      const createdData: ReferralCreateResponse = resJson.data || resJson;

      const newReferralItem: ReferralCouponItem = {
        id: String(createdData.id || `ref-${Date.now()}`),
        code: createdData.referral_code,
        programName: createdData.program_name,
        rewardReferrer: {
          value: createdData.referrer_reward_label || (referrerType === "percentage" ? `${referrerValue || "20"}%` : `₹${referrerValue || "500"}`),
          label: referrerType === "percentage" ? "Discount" : "Credit",
        },
        rewardInvitee: {
          value: createdData.invitee_reward_label || (inviteeType === "percentage" ? `${inviteeValue || "20"}%` : `₹${inviteeValue || "500"}`),
          label: inviteeType === "percentage" ? "Discount" : undefined,
        },
        validity: createdData.validity_label || `${validFrom} – ${validTill}`,
        conversions: createdData.conversions_count || 0,
        status: (createdData.status as ReferralCouponItem["status"]) || (isEnabled ? "Active" : "Scheduled"),
      };

      setCreatedSuccessReferral({
        code: createdData.referral_code,
        referrerReward: createdData.referrer_reward_label || (referrerType === "percentage" ? `${referrerValue || "20"}% OFF` : `₹${referrerValue || "500"} Credit`),
        inviteeReward: createdData.invitee_reward_label || (inviteeType === "percentage" ? `${inviteeValue || "20"}% OFF` : `₹${inviteeValue || "500"} OFF`),
        validity: createdData.validity_label || `${validFrom} – ${validTill}`,
        status: createdData.status || (isEnabled ? "Active" : "Scheduled"),
        message: createdData.message,
        shareLink: createdData.share_link,
        item: newReferralItem,
      });

      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem("leadlens_view_referral", JSON.stringify(createdData));
        } catch {
          // ignore
        }
      }

      addToast(createdData.message || "Referral program created successfully!", "success");
      setIsSuccessModalOpen(true);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Failed to create referral program";
      addToast(errMsg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full text-slate-100 font-sans antialiased space-y-6">
      {/* 1. Header with Back Button */}
      <div className="flex items-start space-x-3.5">
        <button
          type="button"
          onClick={onCancel}
          className="p-2 rounded-xl bg-[#091122] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer mt-0.5"
          title="Back to Referral Program"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-white tracking-tight leading-tight">
            Create Referral Coupon
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-400 mt-1 font-normal">
            Set up a referral code, rewards for both referrer and invitee, and program validity.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Configuration Sections */}
          <div className="lg:col-span-8 space-y-5">
            {/* 1. Referral Program Details */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <Tag className="w-4 h-4 text-blue-400" />
                <span>Referral Program Details</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Program Name */}
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1.5">
                    Program Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={programName}
                    onChange={(e) => setProgramName(e.target.value)}
                    placeholder="e.g. Refer & Save 20%"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-colors"
                  />
                </div>

                {/* Referral Code */}
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1.5">
                    Referral Code <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="e.g. REFER20"
                      className="w-full bg-[#060C18] border border-slate-800 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-white font-bold tracking-wider placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-colors uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleGenerateCode}
                      className="absolute right-3 text-slate-400 hover:text-blue-400 transition-colors cursor-pointer p-0.5"
                      title="Generate random code"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Program Description */}
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Program Description
                </label>
                <div className="relative">
                  <textarea
                    rows={3}
                    maxLength={200}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your referral program..."
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-colors resize-none leading-relaxed"
                  />
                  <div className="absolute right-3 bottom-2.5 text-[10px] text-slate-500 font-medium">
                    {description.length} / 200
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Referral Rewards */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <span>Referral Rewards</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Reward for Referrer (You) */}
                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-4 space-y-3">
                  <div className="text-xs font-medium text-slate-300">
                    Reward for Referrer (You) <span className="text-rose-500">*</span>
                  </div>

                  <div className="flex items-center space-x-4 text-xs text-slate-300">
                    <label className="flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="referrerType"
                        value="percentage"
                        checked={referrerType === "percentage"}
                        onChange={() => setReferrerType("percentage")}
                        className="w-3.5 h-3.5 accent-blue-600 bg-slate-900 border-slate-700"
                      />
                      <span>Percentage</span>
                    </label>
                    <label className="flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="referrerType"
                        value="fixed"
                        checked={referrerType === "fixed"}
                        onChange={() => setReferrerType("fixed")}
                        className="w-3.5 h-3.5 accent-blue-600 bg-slate-900 border-slate-700"
                      />
                      <span>Fixed Amount</span>
                    </label>
                  </div>

                  <div className="relative">
                    {referrerType === "fixed" && (
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                        ₹
                      </span>
                    )}
                    <input
                      type="number"
                      required
                      min={1}
                      value={referrerValue}
                      onChange={(e) => setReferrerValue(e.target.value)}
                      className={`w-full bg-[#081224] border border-blue-900/40 rounded-xl py-2 text-xs font-bold text-white focus:outline-none focus:border-blue-500/80 transition-colors ${
                        referrerType === "fixed" ? "pl-7 pr-3.5" : "pl-3.5 pr-8"
                      }`}
                    />
                    {referrerType === "percentage" && (
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                        %
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 leading-tight">
                    The person who refers will receive this reward.
                  </p>
                </div>

                {/* Reward for Invitee (Friend) */}
                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-4 space-y-3">
                  <div className="text-xs font-medium text-slate-300">
                    Reward for Invitee (Friend) <span className="text-rose-500">*</span>
                  </div>

                  <div className="flex items-center space-x-4 text-xs text-slate-300">
                    <label className="flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="inviteeType"
                        value="percentage"
                        checked={inviteeType === "percentage"}
                        onChange={() => setInviteeType("percentage")}
                        className="w-3.5 h-3.5 accent-blue-600 bg-slate-900 border-slate-700"
                      />
                      <span>Percentage</span>
                    </label>
                    <label className="flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="inviteeType"
                        value="fixed"
                        checked={inviteeType === "fixed"}
                        onChange={() => setInviteeType("fixed")}
                        className="w-3.5 h-3.5 accent-blue-600 bg-slate-900 border-slate-700"
                      />
                      <span>Fixed Amount</span>
                    </label>
                  </div>

                  <div className="relative">
                    {inviteeType === "fixed" && (
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                        ₹
                      </span>
                    )}
                    <input
                      type="number"
                      required
                      min={1}
                      value={inviteeValue}
                      onChange={(e) => setInviteeValue(e.target.value)}
                      className={`w-full bg-[#081224] border border-blue-900/40 rounded-xl py-2 text-xs font-bold text-white focus:outline-none focus:border-blue-500/80 transition-colors ${
                        inviteeType === "fixed" ? "pl-7 pr-3.5" : "pl-3.5 pr-8"
                      }`}
                    />
                    {inviteeType === "percentage" && (
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                        %
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 leading-tight">
                    The person who signs up using your referral will receive this reward.
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Applicable On */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-3.5 shadow-sm">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <Layers className="w-4 h-4 text-blue-400" />
                <span>Applicable On</span>
              </div>
              <p className="text-xs text-slate-400">
                Select the plans this referral offer will be valid for.
              </p>

              <div className="flex items-center space-x-5 text-xs text-slate-300">
                <label className="flex items-center space-x-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="applicableScope"
                    value="all"
                    checked={applicableScope === "all"}
                    onChange={() => setApplicableScope("all")}
                    className="w-3.5 h-3.5 accent-blue-600 bg-slate-900 border-slate-700"
                  />
                  <span>All Plans</span>
                </label>
                <label className="flex items-center space-x-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="applicableScope"
                    value="select"
                    checked={applicableScope === "select"}
                    onChange={() => setApplicableScope("select")}
                    className="w-3.5 h-3.5 accent-blue-600 bg-slate-900 border-slate-700"
                  />
                  <span>Select Plans</span>
                </label>
              </div>

              {/* Checkboxes */}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                {["Connect", "Insight", "Intelligence", "WhatsApp"].map((plan) => {
                  const isChecked = selectedPlans.includes(plan);
                  const isDisabled = applicableScope === "all";
                  return (
                    <label
                      key={plan}
                      className={`flex items-center space-x-2 text-xs ${
                        isDisabled
                          ? "text-slate-500 cursor-not-allowed opacity-60"
                          : "text-slate-300 cursor-pointer"
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={isDisabled}
                        checked={isDisabled ? false : isChecked}
                        onChange={() => {
                          if (isDisabled) return;
                          setSelectedPlans((prev) =>
                            isChecked
                              ? prev.filter((p) => p !== plan)
                              : [...prev, plan]
                          );
                        }}
                        className="w-3.5 h-3.5 rounded bg-slate-900 border-slate-700 text-blue-600 accent-blue-600"
                      />
                      <span>{plan}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 4. Validity */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <Calendar className="w-4 h-4 text-blue-400" />
                <span>Validity</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CalendarDatePicker
                  label="Valid From"
                  value={validFrom}
                  onChange={setValidFrom}
                  required
                  placeholder="Select start date"
                />

                <CalendarDatePicker
                  label="Valid Till"
                  value={validTill}
                  onChange={setValidTill}
                  required
                  placeholder="Select end date"
                />
              </div>
            </div>

            {/* 5. Additional Settings */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <SlidersHorizontal className="w-4 h-4 text-blue-400" />
                <span>Additional Settings</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div>
                  <div className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Max Uses per Referrer</span>
                    <Info className="w-3 h-3 text-slate-400" />
                  </div>
                  <input
                    type="number"
                    value={maxUsesPerReferrer}
                    onChange={(e) => setMaxUsesPerReferrer(e.target.value)}
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500/80 transition-colors"
                  />
                </div>

                <div>
                  <div className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Total Program Limit</span>
                    <Info className="w-3 h-3 text-slate-400" />
                  </div>
                  <input
                    type="number"
                    value={totalProgramLimit}
                    onChange={(e) => setTotalProgramLimit(e.target.value)}
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500/80 transition-colors"
                  />
                </div>

                <div className="pt-4 sm:pt-2">
                  <label className="flex items-center space-x-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      onChange={(e) => setIsEnabled(e.target.checked)}
                      className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-blue-600 accent-blue-600 cursor-pointer"
                    />
                    <div>
                      <div className="text-xs font-semibold text-white leading-tight">
                        Enabled
                      </div>
                      <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                        Make this referral program active.
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-end space-x-3 pt-3">
              <button
                type="button"
                onClick={onCancel}
                className="px-6 py-2.5 rounded-xl border border-slate-800 hover:bg-slate-800/60 text-slate-300 font-medium text-xs sm:text-sm transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-[#2F80ED] hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/25 transition-all cursor-pointer flex items-center space-x-2"
              >
                {isSubmitting && (
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                )}
                <span>{isSubmitting ? "Creating..." : "Create Referral Coupon"}</span>
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: Referral Preview, How Referral Works, Notes */}
          <div className="lg:col-span-4 space-y-5">
            {/* 1. Referral Preview */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-4 shadow-sm">
              <div>
                <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  <span>Referral Preview</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Here&apos;s how your referral offer will look for users.
                </p>
              </div>

              {/* Preview Card (exact match to screenshot) */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1B439A] via-[#122D6E] to-[#0A183C] border border-blue-400/30 p-5 space-y-3.5 text-left shadow-xl min-h-[190px]">
                {/* Pill */}
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-blue-400/20 border border-blue-400/30 text-blue-200 text-[10px] font-bold tracking-wider uppercase">
                  REFER & SAVE
                </div>

                {/* Offer Heading */}
                <h3 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug max-w-[210px]">
                  Get <span className="font-extrabold">{referrerValue || "20"}% OFF</span> for you and a friend!
                </h3>

                {/* Description */}
                <p className="text-xs text-blue-100/80 leading-relaxed max-w-[200px]">
                  Share your referral link, and both of you get {referrerValue || "20"}% off on any LeadLens plan.
                </p>

                {/* Use Code pill button */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white text-[#0A183C] font-bold text-xs shadow-md hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Click to copy code"
                  >
                    <span>Use Code: {code || "REFER20"}</span>
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-600" />
                    )}
                  </button>
                </div>

                {/* gift.png Illustration seamlessly placed on bottom right */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/gift.png"
                  alt="Referral Gift"
                  className="absolute -right-2 -bottom-2 w-28 sm:w-32 h-auto object-contain pointer-events-none drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)] select-none"
                />
              </div>
            </div>

            {/* 2. How Referral Works? */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <Gift className="w-4 h-4 text-blue-400" />
                <span>How Referral Works?</span>
              </div>

              <div className="space-y-3.5">
                {/* Step 1 */}
                <div className="flex items-start space-x-3">
                  <div className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white leading-tight">
                      Share Your Code
                    </div>
                    <div className="text-[11px] text-slate-400 leading-normal mt-0.5">
                      Send your referral code or link to your network.
                    </div>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex items-start space-x-3">
                  <div className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white leading-tight">
                      They Subscribe
                    </div>
                    <div className="text-[11px] text-slate-400 leading-normal mt-0.5">
                      Your referral signs up and purchases a plan.
                    </div>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex items-start space-x-3">
                  <div className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white leading-tight">
                      You Both Get Rewarded
                    </div>
                    <div className="text-[11px] text-slate-400 leading-normal mt-0.5">
                      Both of you receive {referrerValue || "20"}% off as per the program rules.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Notes */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-3 shadow-sm">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <Info className="w-4 h-4 text-blue-400" />
                <span>Notes</span>
              </div>

              <ul className="space-y-2 text-xs text-slate-400 leading-relaxed list-disc list-inside">
                <li>Referral code will be unique and shareable.</li>
                <li>Rewards will be applied at checkout.</li>
                <li>You can set usage limits and program validity.</li>
                <li>This program can be disabled anytime.</li>
              </ul>
            </div>
          </div>
        </div>
      </form>

      {/* Success Modal Popup */}
      {isSuccessModalOpen && createdSuccessReferral && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
            onClick={handleCompleteSuccess}
          />

          {/* Modal Card */}
          <div className="relative w-full max-w-[430px] rounded-3xl bg-[#0F1622] border border-[#1E293B] p-6 sm:p-7 shadow-2xl shadow-black/80 z-10 text-center animate-in zoom-in-95 fade-in duration-200">
            {/* Close Button */}
            <button
              type="button"
              onClick={handleCompleteSuccess}
              className="absolute right-5 top-5 p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Illustration Image: 3d box image.png */}
            <div className="relative flex justify-center items-center pt-2">
              <div className="absolute w-36 h-36 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/3d box image.png"
                alt="Referral Program Created"
                className="relative h-28 sm:h-32 w-auto object-contain select-none drop-shadow-[0_8px_16px_rgba(47,128,237,0.25)]"
              />
            </div>

            {/* Title & Subtitle */}
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-3">
              Referral Program Created!
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-400 mt-2 leading-relaxed max-w-xs mx-auto">
              {createdSuccessReferral.message || "Your referral program is successfully created. You can now share the referral code and start tracking conversions."}
            </p>

            {/* Referral Info Card */}
            <div className="rounded-2xl bg-[#0D121D] border border-[#1E293B] p-4 space-y-3.5 my-5 text-left shadow-inner">
              {/* Code row */}
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  REFERRAL CODE
                </div>
                <div className="rounded-xl bg-[#101928] border border-blue-900/40 px-3.5 py-2.5 flex items-center justify-between mt-1.5">
                  <span className="font-bold text-blue-400 text-sm tracking-wide">
                    {createdSuccessReferral.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyModalCode(createdSuccessReferral.code)}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer p-0.5"
                    title="Copy code"
                  >
                    {isModalCodeCopied ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Referrer Reward row */}
              <div className="flex items-center justify-between text-xs pt-1">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Users className="w-3.5 h-3.5" />
                  <span>Referrer Reward</span>
                </div>
                <span className="font-bold text-white">
                  {createdSuccessReferral.referrerReward}
                </span>
              </div>

              {/* Invitee Reward row */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2 text-slate-400">
                  <User className="w-3.5 h-3.5" />
                  <span>Invitee Reward</span>
                </div>
                <span className="font-bold text-white">
                  {createdSuccessReferral.inviteeReward}
                </span>
              </div>

              {/* Validity row */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Validity</span>
                </div>
                <span className="text-slate-300 font-medium">
                  {createdSuccessReferral.validity}
                </span>
              </div>

              {/* Status row */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Status</span>
                </div>
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#0B231D] text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>{createdSuccessReferral.status}</span>
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsSuccessModalOpen(false);
                  if (createdSuccessReferral) {
                    if (onViewDetails) {
                      onViewDetails(createdSuccessReferral.item);
                    } else {
                      onCreated(createdSuccessReferral.item);
                    }
                  } else {
                    onCancel();
                  }
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#1778FF] hover:bg-blue-600 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/20 flex items-center justify-center space-x-2 transition-all cursor-pointer"
              >
                <span>View Referral Details</span>
                <ArrowRight className="w-4 h-4 text-white" />
              </button>

              <button
                type="button"
                onClick={handleCompleteSuccess}
                className="w-full py-3 px-4 rounded-xl bg-[#0F1622] hover:bg-slate-800/60 border border-[#1E293B] text-slate-200 font-medium text-xs sm:text-sm transition-all cursor-pointer text-center"
              >
                Go to Referral List
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
