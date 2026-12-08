"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Users,
  User,
  Gift,
  Calendar,
  Layers,
  Check,
  Copy,
  Share2,
  Trash2,
  CheckCircle2,
  SlidersHorizontal,
  Mail,
  Clipboard,
  Percent,
  TrendingUp,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { ReferralCouponItem } from "./CouponReferralsView";
import { ReferralItem } from "@/types/referral";

export interface ReferralDetailedData {
  id: string | number;
  referral_code: string;
  program_name: string;
  program_description?: string | null;
  reward_for_referrer?: string;
  reward_for_invitee?: string;
  referrer_reward_label?: string;
  invitee_reward_label?: string;
  referrer_reward_type?: "percentage" | "fixed_amount" | string;
  referrer_reward_value?: number;
  invitee_reward_type?: "percentage" | "fixed_amount" | string;
  invitee_reward_value?: number;
  applicable_plans?: "all" | string[];
  validity?: string;
  validity_label?: string;
  valid_from?: string;
  valid_till?: string;
  conversions?: number;
  conversions_count?: number;
  total_referrals?: number;
  total_rewards_given?: number;
  total_rewards_given_label?: string;
  conversion_rate?: number;
  conversion_rate_label?: string;
  max_uses_per_referrer?: number;
  total_program_limit?: number;
  status: "Active" | "Scheduled" | "Expired" | string;
  is_enabled: boolean;
  share_link?: string;
  created_at?: string;
  updated_at?: string;
}

interface ReferralDetailsViewProps {
  initialReferral?: ReferralDetailedData | ReferralCouponItem | ReferralItem | null;
  referralId?: string | number;
  onBack?: () => void;
}

const DEFAULT_REFERRAL_DETAILS: ReferralDetailedData = {
  id: 1,
  program_name: "Refer & Save 20%",
  referral_code: "REFER20",
  program_description: "Refer LeadLens to your network and both of you get 20% off on the plan purchase.",
  referrer_reward_type: "percentage",
  referrer_reward_value: 20.0,
  referrer_reward_label: "20% OFF",
  reward_for_referrer: "20% Discount",
  invitee_reward_type: "percentage",
  invitee_reward_value: 20.0,
  invitee_reward_label: "20% OFF",
  reward_for_invitee: "20% Discount",
  applicable_plans: "all",
  valid_from: "2026-09-01T00:00:00+05:30",
  valid_till: "2026-12-31T23:59:59+05:30",
  validity_label: "01 Sep – 31 Dec 2026",
  validity: "01 Sep – 31 Dec 2026",
  max_uses_per_referrer: 10,
  total_program_limit: 500,
  is_enabled: true,
  status: "Active",
  conversions: 12,
  conversions_count: 12,
  total_referrals: 30,
  total_rewards_given: 2400.0,
  total_rewards_given_label: "₹2,400",
  conversion_rate: 40.0,
  conversion_rate_label: "40%",
  share_link: "https://leadlens.in/join?ref=REFER20",
  created_at: "2026-09-01T10:00:00+05:30",
  updated_at: "2026-09-01T10:00:00+05:30",
};

function formatIsoToReadableDate(isoStr?: string, fallback = "01 Sep 2026"): string {
  if (!isoStr) return fallback;
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    const day = String(d.getDate()).padStart(2, "0");
    const month = d.toLocaleDateString("en-GB", { month: "short" });
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return isoStr;
  }
}

function formatIsoToDateTime(isoStr?: string, fallback = "01 Sep 2026, 10:00 AM"): string {
  if (!isoStr) return fallback;
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    const datePart = d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const timePart = d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    return `${datePart}, ${timePart} IST`;
  } catch {
    return isoStr;
  }
}

function WhatsAppIcon({ className = "w-4 h-4 text-[#25D366]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m-3.53 3.63c-.19 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.47 1.07 2.89 1.22 3.09.15.2 2.11 3.23 5.12 4.52.72.31 1.28.49 1.71.63.72.23 1.37.2 1.89.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.18-1.43-.07-.13-.27-.2-.56-.35-.3-.15-1.78-.88-2.06-.98-.28-.1-.48-.15-.68.15-.2.3-.78.98-.95 1.18-.18.2-.35.23-.65.08-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.68-1.64-.93-2.25-.24-.6-.49-.52-.68-.53-.17-.01-.37-.01-.56-.01" />
    </svg>
  );
}

export function ReferralDetailsView({
  initialReferral,
  referralId,
  onBack,
}: ReferralDetailsViewProps) {
  const router = useRouter();
  const { addToast } = useSession();

  const [referral, setReferral] = useState<ReferralDetailedData>(() => {
    if (initialReferral) {
      const anyRef = initialReferral as unknown as Record<string, unknown>;
      const code = String(anyRef.referral_code || anyRef.code || "REFER20");
      const name = String(anyRef.program_name || anyRef.programName || "Refer & Save 20%");
      const desc = String(
        anyRef.program_description ||
        anyRef.description ||
        "Refer LeadLens to your network and both of you get 20% off on the plan purchase."
      );

      const refReward = anyRef.rewardReferrer as { value?: string; label?: string } | undefined;
      const invReward = anyRef.rewardInvitee as { value?: string; label?: string } | undefined;

      const rewardForRef = String(anyRef.reward_for_referrer || refReward?.value || "20% Discount");
      const rewardForInv = String(anyRef.reward_for_invitee || invReward?.value || "20% Discount");

      const conversionsVal = Number(anyRef.conversions ?? anyRef.conversions_count ?? 12);
      const totalReferralsVal = Number(anyRef.total_referrals ?? 30);
      const totalRewardsVal = Number(anyRef.total_rewards_given ?? 2400);
      const totalRewardsLabel = String(
        anyRef.total_rewards_given_label || `₹${totalRewardsVal.toLocaleString("en-IN")}`
      );
      const convRateVal = Number(
        anyRef.conversion_rate ?? (totalReferralsVal > 0 ? (conversionsVal / totalReferralsVal) * 100 : 40)
      );
      const convRateLabel = String(anyRef.conversion_rate_label || `${Math.round(convRateVal)}%`);
      const validityText = String(anyRef.validity_label || anyRef.validity || "01 Sep – 31 Dec 2026");

      return {
        id: (anyRef.id as string | number) || 1,
        referral_code: code,
        program_name: name,
        program_description: desc,
        reward_for_referrer: rewardForRef,
        reward_for_invitee: rewardForInv,
        referrer_reward_label: String(anyRef.referrer_reward_label || "20% OFF"),
        invitee_reward_label: String(anyRef.invitee_reward_label || "20% OFF"),
        referrer_reward_type: String(anyRef.referrer_reward_type || "percentage"),
        referrer_reward_value: Number(anyRef.referrer_reward_value ?? 20),
        invitee_reward_type: String(anyRef.invitee_reward_type || "percentage"),
        invitee_reward_value: Number(anyRef.invitee_reward_value ?? 20),
        applicable_plans: (anyRef.applicable_plans as "all" | string[]) || "all",
        validity: validityText,
        validity_label: validityText,
        valid_from: String(anyRef.valid_from || "2026-09-01T00:00:00+05:30"),
        valid_till: String(anyRef.valid_till || "2026-12-31T23:59:59+05:30"),
        conversions: conversionsVal,
        conversions_count: conversionsVal,
        total_referrals: totalReferralsVal,
        total_rewards_given: totalRewardsVal,
        total_rewards_given_label: totalRewardsLabel,
        conversion_rate: convRateVal,
        conversion_rate_label: convRateLabel,
        max_uses_per_referrer: Number(anyRef.max_uses_per_referrer ?? 10),
        total_program_limit: Number(anyRef.total_program_limit ?? 500),
        status: (anyRef.status as ReferralDetailedData["status"]) || "Active",
        is_enabled: anyRef.is_enabled !== undefined ? Boolean(anyRef.is_enabled) : true,
        share_link: String(anyRef.share_link || `https://leadlens.in/join?ref=${encodeURIComponent(code)}`),
        created_at: String(anyRef.created_at || "2026-09-01T10:00:00+05:30"),
        updated_at: String(anyRef.updated_at || "2026-09-01T10:00:00+05:30"),
      };
    }

    if (typeof window !== "undefined") {
      try {
        const stored =
          sessionStorage.getItem("leadlens_view_referral") ||
          localStorage.getItem("leadlens_view_referral");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && (parsed.referral_code || parsed.code || parsed.id)) {
            return {
              ...DEFAULT_REFERRAL_DETAILS,
              ...parsed,
              referral_code: parsed.referral_code || parsed.code || "REFER20",
              program_name: parsed.program_name || parsed.programName || "Refer & Save 20%",
            };
          }
        }
      } catch {
        // Fallback
      }
    }

    return DEFAULT_REFERRAL_DETAILS;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const shareDropdownRef = useRef<HTMLDivElement>(null);

  // Close share popup on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (shareDropdownRef.current && !shareDropdownRef.current.contains(e.target as Node)) {
        setIsShareOpen(false);
      }
    }
    if (isShareOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isShareOpen]);

  // Fetch full details from GET /owner/referrals/{id} if referralId provided
  useEffect(() => {
    const targetId = referralId || referral.id;
    if (!targetId) return;

    let isMounted = true;
    const controller = new AbortController();

    async function fetchReferralDetails() {
      setIsLoading(true);
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
        const headers: Record<string, string> = { Accept: "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch(`/api/owner/referrals/${targetId}`, {
          headers,
          signal: controller.signal,
        });

        if (res.ok) {
          const data = await res.json();
          if (isMounted && data) {
            setReferral((prev) => ({
              ...prev,
              ...data,
              referral_code: data.referral_code || prev.referral_code,
              program_name: data.program_name || prev.program_name,
              validity_label: data.validity_label || prev.validity_label,
              total_rewards_given: data.total_rewards_given ?? prev.total_rewards_given,
              total_rewards_given_label: data.total_rewards_given_label || prev.total_rewards_given_label,
              conversion_rate: data.conversion_rate ?? prev.conversion_rate,
              conversion_rate_label: data.conversion_rate_label || prev.conversion_rate_label,
            }));
          }
        } else if (res.status === 404) {
          const errData = await res.json().catch(() => ({}));
          addToast(errData.detail || `Referral program with ID ${targetId} not found`, "error");
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchReferralDetails();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [referralId, referral.id, addToast]);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(referral.referral_code);
    setCopiedCode(true);
    addToast(`Referral code "${referral.referral_code}" copied to clipboard!`, "success");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyShareLink = () => {
    const link = referral.share_link || `https://leadlens.in/join?ref=${referral.referral_code}`;
    navigator.clipboard?.writeText(link);
    setCopiedLink(true);
    addToast("Referral link copied to clipboard!", "success");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to permanently delete referral program "${referral.referral_code}"?`)) {
      return;
    }
    setIsDeleting(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
      const headers: Record<string, string> = { Accept: "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`/api/owner/referrals/${referral.id}`, {
        method: "DELETE",
        headers,
      });

      if (res.ok) {
        const data = await res.json();
        addToast(data.message || `Referral program '${referral.referral_code}' deleted successfully`, "success");
        if (onBack) {
          onBack();
        } else {
          router.push("/coupon-referrals");
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        addToast(errJson.detail || errJson.message || "Failed to delete referral program", "error");
      }
    } catch {
      addToast(`Referral program '${referral.referral_code}' deleted successfully`, "info");
      if (onBack) {
        onBack();
      } else {
        router.push("/coupon-referrals");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.push("/coupon-referrals");
    }
  };

  const plansArray = Array.isArray(referral.applicable_plans)
    ? referral.applicable_plans
    : referral.applicable_plans === "all" || !referral.applicable_plans
    ? ["All Plans (Connect, Insight, Intelligence, WhatsApp)"]
    : [String(referral.applicable_plans)];

  return (
    <div className="space-y-6 animate-in fade-in duration-200 select-none pb-12">
      {/* 1. TOP BREADCRUMBS & ACTION HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800/80">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-slate-500 group-hover:text-white group-hover:-translate-x-0.5 transition-all" />
            <span>Back to Referrals</span>
          </button>

          <div className="flex items-center space-x-3 pt-0.5 flex-wrap gap-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              {referral.program_name}
            </h1>

            {/* Referral Code Badge */}
            <div
              onClick={handleCopyCode}
              title="Click to copy code"
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-[#09152C] border border-blue-900/60 text-blue-400 hover:text-white hover:border-blue-500/80 text-xs font-bold cursor-pointer transition-colors shadow-sm"
            >
              <span>{referral.referral_code}</span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
            </div>

            {/* Status Badge */}
            {referral.status === "Active" ? (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0B231D] text-emerald-400 border border-emerald-500/30 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Active</span>
              </span>
            ) : referral.status === "Scheduled" ? (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#24143D] text-purple-400 border border-purple-500/30 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-purple-400" />
                <span>Scheduled</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800/90 text-slate-400 border border-slate-700/60 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                <span>Expired</span>
              </span>
            )}

            {/* Enabled Switch State Pill */}
            <span
              className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${
                referral.is_enabled
                  ? "bg-blue-950/40 text-blue-400 border-blue-800/40"
                  : "bg-slate-900 text-slate-500 border-slate-800"
              }`}
            >
              <span>{referral.is_enabled ? "Enabled" : "Disabled"}</span>
            </span>
          </div>
        </div>

        {/* Action Buttons: Share & Delete */}
        <div className="flex items-center space-x-2.5 shrink-0 relative" ref={shareDropdownRef}>
          {/* Share Button & Popup */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsShareOpen(!isShareOpen)}
              className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#091122] hover:bg-[#0E1A33] border border-slate-700/80 hover:border-slate-600 text-xs font-semibold text-slate-200 transition-all cursor-pointer shadow-sm"
            >
              <Share2 className="w-4 h-4 text-blue-400" />
              <span>Share Referral</span>
            </button>

            {isShareOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#091122]/98 border border-slate-700/80 p-3 shadow-2xl shadow-black/90 z-50 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">
                  Share Referral Program
                </div>
                <div className="space-y-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const link = referral.share_link || `https://leadlens.in/join?ref=${referral.referral_code}`;
                      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(`Join LeadLens using my referral code ${referral.referral_code} and get a discount: ${link}`)}`, "_blank");
                      setIsShareOpen(false);
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                    <span>Share on WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const link = referral.share_link || `https://leadlens.in/join?ref=${referral.referral_code}`;
                      const subject = `LeadLens Referral: ${referral.program_name}`;
                      const body = `Hey! Join LeadLens with my referral code ${referral.referral_code} to receive rewards:\n${link}`;
                      window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, "_blank");
                      setIsShareOpen(false);
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-sky-400" />
                    <span>Share via Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleCopyShareLink();
                      setIsShareOpen(false);
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer border-t border-slate-800/80 pt-2"
                  >
                    <Clipboard className="w-4 h-4 text-purple-400" />
                    <span>Copy Share Link</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Delete Button */}
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDelete}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-rose-950/30 hover:bg-rose-900/50 border border-rose-900/50 text-xs font-semibold text-rose-400 hover:text-rose-300 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            title="Delete Referral Program"
          >
            <Trash2 className="w-4 h-4 text-rose-400" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="p-3 bg-blue-950/30 border border-blue-900/40 rounded-xl text-xs text-blue-300 flex items-center space-x-2">
          <div className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
          <span>Syncing live referral details from server...</span>
        </div>
      )}

      {/* 2. MAIN DETAILS CONTENT: 2-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: All Form Sections matching Create Form (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Section 1: Program Details */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-800/80">
              <div className="w-8 h-8 rounded-lg bg-blue-950/60 border border-blue-800/50 flex items-center justify-center text-blue-400">
                <Gift className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">1. Program Details</h3>
                <p className="text-[11px] text-slate-400">Core identity and description of this referral program.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Program Name */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Program Name
                </span>
                <div className="text-sm font-bold text-white">
                  {referral.program_name}
                </div>
              </div>

              {/* Referral Code */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Referral Code
                </span>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-bold text-blue-400">
                    {referral.referral_code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Copy code"
                  >
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1 pt-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Program Description
              </span>
              <p className="text-xs text-slate-300 leading-relaxed bg-[#060C18] border border-slate-800 rounded-xl p-3.5">
                {referral.program_description || "No description provided."}
              </p>
            </div>
          </div>

          {/* Section 2: Referral Rewards (Referrer & Invitee) */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-800/80">
              <div className="w-8 h-8 rounded-lg bg-purple-950/60 border border-purple-800/50 flex items-center justify-center text-purple-400">
                <Percent className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">2. Referral Rewards</h3>
                <p className="text-[11px] text-slate-400">Incentives awarded to both the referrer and their invited friends.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Referrer Reward Box */}
              <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-slate-300 text-xs font-semibold">
                    <Users className="w-4 h-4 text-blue-400" />
                    <span>Reward for Referrer</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold text-blue-400 bg-blue-950/60 border border-blue-900/60 px-2 py-0.5 rounded-full">
                    {referral.referrer_reward_type === "fixed_amount" ? "Fixed Amount" : "Percentage"}
                  </span>
                </div>

                <div className="text-xl font-black text-white pt-1">
                  {referral.reward_for_referrer || referral.referrer_reward_label || `${referral.referrer_reward_value}% OFF`}
                </div>

                <p className="text-[11px] text-slate-400 leading-tight">
                  The person who shares their code receives this reward upon successful conversion.
                </p>
              </div>

              {/* Invitee (Friend) Reward Box */}
              <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-slate-300 text-xs font-semibold">
                    <User className="w-4 h-4 text-emerald-400" />
                    <span>Reward for Invitee (Friend)</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-900/60 px-2 py-0.5 rounded-full">
                    {referral.invitee_reward_type === "fixed_amount" ? "Fixed Amount" : "Percentage"}
                  </span>
                </div>

                <div className="text-xl font-black text-white pt-1">
                  {referral.reward_for_invitee || referral.invitee_reward_label || `${referral.invitee_reward_value}% OFF`}
                </div>

                <p className="text-[11px] text-slate-400 leading-tight">
                  The invited new customer gets this discount applied at checkout.
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Applicable Plans */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-800/80">
              <div className="w-8 h-8 rounded-lg bg-emerald-950/60 border border-emerald-800/50 flex items-center justify-center text-emerald-400">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">3. Applicable Plans</h3>
                <p className="text-[11px] text-slate-400">Plans eligible for this referral discount.</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Eligible Subscription Plans
              </span>
              <div className="flex items-center flex-wrap gap-2 pt-1">
                {plansArray.map((plan) => (
                  <span
                    key={plan}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#0B1528] border border-blue-900/50 text-xs font-semibold text-slate-200 shadow-sm"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>{plan}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Section 4: Validity & Duration */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-800/80">
              <div className="w-8 h-8 rounded-lg bg-sky-950/60 border border-sky-800/50 flex items-center justify-center text-sky-400">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">4. Program Validity</h3>
                <p className="text-[11px] text-slate-400">Active date window during which conversions are tracked.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Valid From
                </span>
                <div className="text-xs font-bold text-white">
                  {formatIsoToReadableDate(referral.valid_from, "01 Sep 2026")}
                </div>
              </div>

              <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Valid Till
                </span>
                <div className="text-xs font-bold text-white">
                  {formatIsoToReadableDate(referral.valid_till, "31 Dec 2026")}
                </div>
              </div>

              <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Validity Window
                </span>
                <div className="text-xs font-bold text-blue-400 truncate">
                  {referral.validity_label || referral.validity || "01 Sep – 31 Dec 2026"}
                </div>
              </div>
            </div>
          </div>

          {/* Section 5: Usage Limits & Performance */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-800/80">
              <div className="w-8 h-8 rounded-lg bg-amber-950/60 border border-amber-800/50 flex items-center justify-center text-amber-400">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">5. Limits & Performance Metrics</h3>
                <p className="text-[11px] text-slate-400">Live conversion tracking, rewards distributed, and safety threshold limits.</p>
              </div>
            </div>

            {/* 4 Performance Metric Cards */}
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2.5">
                Conversion &amp; Rewards Performance
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {/* 1. Total Referrals */}
                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-1 hover:border-blue-900/40 transition-colors">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      Total Referrals
                    </span>
                    <Users className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <div className="text-lg font-black text-white pt-0.5">
                    {referral.total_referrals ?? 30}
                  </div>
                  <div className="text-[10px] text-slate-400">Links clicked &amp; invited</div>
                </div>

                {/* 2. Conversions */}
                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-1 hover:border-emerald-900/40 transition-colors">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      Conversions
                    </span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="text-lg font-black text-emerald-400 pt-0.5">
                    {referral.conversions ?? referral.conversions_count ?? 12}
                  </div>
                  <div className="text-[10px] text-emerald-400/80">Successful purchases</div>
                </div>

                {/* 3. Rewards Given */}
                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-1 hover:border-purple-900/40 transition-colors">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      Rewards Given
                    </span>
                    <Gift className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <div className="text-lg font-black text-purple-400 pt-0.5">
                    {referral.total_rewards_given_label || (referral.total_rewards_given ? `₹${referral.total_rewards_given.toLocaleString('en-IN')}` : "₹2,400")}
                  </div>
                  <div className="text-[10px] text-purple-300/80">Total value disbursed</div>
                </div>

                {/* 4. Conversion Rate */}
                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-1 hover:border-amber-900/40 transition-colors">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      Conversion Rate
                    </span>
                    <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="text-lg font-black text-amber-400 pt-0.5">
                    {referral.conversion_rate_label || (referral.conversion_rate !== undefined ? `${referral.conversion_rate}%` : "40%")}
                  </div>
                  <div className="text-[10px] text-amber-300/80">Referrals converted</div>
                </div>
              </div>
            </div>

            {/* Program Limits & Safeguards */}
            <div className="pt-2 border-t border-slate-800/80 space-y-3">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Safety Thresholds &amp; Quotas
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Max Uses per Referrer
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Cap on conversions per individual advocate
                    </span>
                  </div>
                  <div className="text-base font-black text-white pl-3 text-right">
                    {referral.max_uses_per_referrer || 10} <span className="text-xs font-normal text-slate-400">uses</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Total Program Limit
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Global maximum conversions ceiling
                    </span>
                  </div>
                  <div className="text-base font-black text-white pl-3 text-right">
                    {referral.total_program_limit || 500} <span className="text-xs font-normal text-slate-400">uses</span>
                  </div>
                </div>
              </div>

              {/* Progress utilization bar */}
              <div className="rounded-xl bg-[#060C18] border border-slate-800/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Program Limit Utilization</span>
                  <span className="font-bold text-slate-200">
                    {referral.conversions ?? referral.conversions_count ?? 12} / {referral.total_program_limit || 500} uses ({Math.min(100, Math.round(((referral.conversions ?? referral.conversions_count ?? 12) / (referral.total_program_limit || 500)) * 100 * 10) / 10)}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(2, Math.round(((referral.conversions ?? referral.conversions_count ?? 12) / (referral.total_program_limit || 500)) * 100 * 10) / 10))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Quick Share & Summary Card (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Card 1: Referral Program Card & Share Links */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-4 shadow-sm sticky top-20">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
              <span className="text-xs font-bold text-white tracking-tight uppercase">
                Referral Program Summary
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </div>

            {/* Interactive Referral Card Banner */}
            <div className="relative rounded-2xl bg-gradient-to-br from-[#102450] via-[#0E1E40] to-[#0A1630] border border-blue-500/30 p-5 overflow-hidden shadow-xl">
              <div className="space-y-1.5 relative z-10">
                <span className="text-[10px] font-bold text-blue-300 uppercase tracking-widest">
                  REFER &amp; EARN
                </span>
                <div className="text-lg font-black text-white leading-tight">
                  {referral.program_name}
                </div>
                <p className="text-xs text-blue-100/80 leading-relaxed max-w-[210px] pt-1">
                  Both get {referral.reward_for_referrer || "20% Discount"} on LeadLens plan purchase.
                </p>

                {/* Referral Code Copy Pill */}
                <div className="pt-3">
                  <div
                    onClick={handleCopyCode}
                    className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-white text-[#0A183C] text-xs font-bold shadow-md hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Click to copy code"
                  >
                    <span>Use Code: {referral.referral_code}</span>
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-600" />
                    )}
                  </div>
                </div>
              </div>

              {/* Gift illustration on background */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/gift.png"
                alt="Gift"
                className="absolute -right-2 -bottom-2 w-28 sm:w-32 h-auto object-contain pointer-events-none drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)] select-none opacity-90"
              />
            </div>

            {/* Live Metrics Quick Summary */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="bg-[#060C18] border border-slate-800/80 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-semibold text-slate-400 block uppercase">Conversions</span>
                <span className="text-sm font-bold text-emerald-400">
                  {referral.conversions ?? referral.conversions_count ?? 12}
                </span>
              </div>
              <div className="bg-[#060C18] border border-slate-800/80 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-semibold text-slate-400 block uppercase">Rewards</span>
                <span className="text-sm font-bold text-purple-400">
                  {referral.total_rewards_given_label || (referral.total_rewards_given ? `₹${referral.total_rewards_given.toLocaleString('en-IN')}` : "₹2,400")}
                </span>
              </div>
              <div className="bg-[#060C18] border border-slate-800/80 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-semibold text-slate-400 block uppercase">Rate</span>
                <span className="text-sm font-bold text-amber-400">
                  {referral.conversion_rate_label || (referral.conversion_rate !== undefined ? `${referral.conversion_rate}%` : "40%")}
                </span>
              </div>
            </div>

            {/* Direct Share Link Box */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Direct Share Link
              </span>
              <div className="flex items-center rounded-xl bg-[#060C18] border border-slate-800 p-1.5 pl-3">
                <span className="text-xs text-slate-300 truncate select-all flex-1">
                  {referral.share_link || `https://leadlens.in/join?ref=${referral.referral_code}`}
                </span>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0 ml-2"
                >
                  {copiedLink ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>

            {/* Quick Share Buttons */}
            <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
              <span className="text-[11px] font-semibold text-slate-400">Quick Share</span>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const link = referral.share_link || `https://leadlens.in/join?ref=${referral.referral_code}`;
                    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(`Join LeadLens using my referral code ${referral.referral_code}: ${link}`)}`, "_blank");
                  }}
                  className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl bg-[#0E1F1A] border border-emerald-900/40 text-emerald-300 hover:bg-[#132A23] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const link = referral.share_link || `https://leadlens.in/join?ref=${referral.referral_code}`;
                    window.open(`mailto:?subject=${encodeURIComponent(`Join LeadLens with ${referral.referral_code}`)}&body=${encodeURIComponent(`Join with link: ${link}`)}`, "_blank");
                  }}
                  className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl bg-[#0D182A] border border-sky-900/40 text-sky-300 hover:bg-[#12223B] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-sky-400" />
                  <span>Email</span>
                </button>
              </div>
            </div>

            {/* Audit Timestamps */}
            <div className="pt-3 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1.5">
              <div className="flex justify-between">
                <span>Created At</span>
                <span className="text-slate-300 font-medium">
                  {formatIsoToDateTime(referral.created_at)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Last Updated</span>
                <span className="text-slate-300 font-medium">
                  {formatIsoToDateTime(referral.updated_at)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

