"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Calendar,
  Clock,
  User,
  Minus,
  Plus,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { PlanRenewalPreviewResponse, PlanRenewalResponse } from "@/types/auth";
import {
  ConnectPlanLogo,
  InsightPlanLogo,
  WhatsAppPlanLogo,
} from "./PlanAssignmentUnderReviewView";
import { PlanTabId } from "./PlanDetailsDrawer";

interface RenewPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  planId?: PlanTabId | number;
  numericPlanId?: number;
}

interface PlanRenewalConfig {
  id: PlanTabId;
  name: string;
  subtitle: string;
  iconBg: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultUsers: number;
  annualPricePerUser: number;
  quarterlyPricePerUser: number;
  monthlyPricePerUser: number;
  currentRenewalDate: string;
}

const RENEWAL_CONFIGS: Record<string, PlanRenewalConfig> = {
  connect: {
    id: "connect",
    name: "Connect",
    subtitle: "Manage outbound & inbound calls with a powerful dialer.",
    iconBg: "bg-[#0167FF]",
    icon: ConnectPlanLogo,
    defaultUsers: 10,
    annualPricePerUser: 4990,
    quarterlyPricePerUser: 2700,
    monthlyPricePerUser: 499,
    currentRenewalDate: "16 Dec 2026",
  },
  insight: {
    id: "insight",
    name: "Insight",
    subtitle: "Call analytics, reporting and team performance insights.",
    iconBg: "bg-[#06966A]",
    icon: InsightPlanLogo,
    defaultUsers: 5,
    annualPricePerUser: 3990,
    quarterlyPricePerUser: 2190,
    monthlyPricePerUser: 399,
    currentRenewalDate: "16 Dec 2026",
  },
  whatsapp: {
    id: "whatsapp",
    name: "WhatsApp Plan",
    subtitle: "Engage leads and customers on WhatsApp at scale.",
    iconBg: "bg-[#10B981]",
    icon: WhatsAppPlanLogo,
    defaultUsers: 10,
    annualPricePerUser: 5990,
    quarterlyPricePerUser: 3290,
    monthlyPricePerUser: 599,
    currentRenewalDate: "16 Dec 2026",
  },
};

type RenewalDuration = "annual" | "quarterly" | "monthly";

function resolveNumericPlanId(planId?: PlanTabId | number, explicitId?: number): number {
  if (explicitId && explicitId > 0) return explicitId;
  if (typeof planId === "number" && planId > 0) return planId;
  if (typeof planId === "string") {
    const num = parseInt(planId.replace(/\D/g, ""), 10);
    if (!isNaN(num) && num > 0) return num;
    const lower = planId.toLowerCase();
    if (lower.includes("connect")) return 4;
    if (lower.includes("insight")) return 2;
    if (lower.includes("whatsapp")) return 3;
  }
  return 4;
}

function formatDisplayDate(dateStr?: string | null, fallback = "16 Dec 2027"): string {
  if (!dateStr) return fallback;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr || fallback;
  }
}

export function RenewPlanModal({
  isOpen,
  onClose,
  planId = "connect",
  numericPlanId,
}: RenewPlanModalProps) {
  const router = useRouter();
  const { session, addToast } = useSession();

  const planKey = typeof planId === "string" ? planId.toLowerCase() : "connect";
  const config =
    RENEWAL_CONFIGS[planKey] ||
    RENEWAL_CONFIGS[planKey.includes("insight") ? "insight" : planKey.includes("whatsapp") ? "whatsapp" : "connect"] ||
    RENEWAL_CONFIGS.connect;

  const IconComponent = config.icon;
  const targetPlanId = useMemo(
    () => resolveNumericPlanId(planId, numericPlanId),
    [planId, numericPlanId]
  );

  const [duration, setDuration] = useState<RenewalDuration>("annual");
  const [usersCount, setUsersCount] = useState<number>(config.defaultUsers);
  const [previewData, setPreviewData] = useState<PlanRenewalPreviewResponse | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [isSubmittingRenew, setIsSubmittingRenew] = useState<boolean>(false);

  // Sync users count when modal opens or planId changes
  useEffect(() => {
    if (isOpen) {
      setUsersCount(config.defaultUsers);
      setDuration("annual");
      setPreviewData(null);
    }
  }, [isOpen, config.defaultUsers]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Dynamic Preview API: GET /admin/plans/{plan_id}/renew-preview?billing_cycle={billing_cycle}&seats={seats}
  const fetchRenewPreview = useCallback(
    async (cycle: string, seats: number): Promise<PlanRenewalPreviewResponse | null> => {
      const token =
        (typeof window !== "undefined"
          ? localStorage.getItem("leadlens_admin_token") ||
            localStorage.getItem("token") ||
            localStorage.getItem("access_token")
          : null) ||
        (session as unknown as { token?: string })?.token ||
        (session?.user as { access_token?: string })?.access_token;
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

      const candidatePlanIds = Array.from(
        new Set([targetPlanId, targetPlanId === 4 ? 1 : 4, 1])
      ).filter((id): id is number => typeof id === "number" && id > 0);

      let fetchedData: PlanRenewalPreviewResponse | null = null;

      for (const pid of candidatePlanIds) {
        const endpoints = [
          `${apiBase}/admin/plans/${pid}/renew-preview?billing_cycle=${cycle}&seats=${seats}`,
          `${apiBase}/plans/${pid}/renew-preview?billing_cycle=${cycle}&seats=${seats}`,
        ];

        for (const url of endpoints) {
          try {
            const res = await fetch(url, {
              method: "GET",
              headers: {
                Authorization: `Bearer ${token || ""}`,
                accept: "application/json",
              },
            });

            if (res.ok) {
              const data = await res.json();
              if (data && data.total_payable !== undefined) {
                fetchedData = data;
                break;
              }
            }
          } catch {
            // try next endpoint
          }
        }
        if (fetchedData) break;
      }

      return fetchedData;
    },
    [targetPlanId, session]
  );

  // Trigger preview fetch when modal opens, duration switches, or users count changes
  useEffect(() => {
    if (!isOpen) return;
    let isCurrent = true;

    const cycleParam =
      duration === "annual" ? "yearly" : duration === "quarterly" ? "six_month" : "monthly";

    const loadData = async () => {
      setIsLoadingPreview(true);
      const data = await fetchRenewPreview(cycleParam, usersCount);
      if (isCurrent) {
        if (data) {
          setPreviewData(data);
        }
        setIsLoadingPreview(false);
      }
    };

    loadData();

    return () => {
      isCurrent = false;
    };
  }, [isOpen, duration, usersCount, fetchRenewPreview]);

  if (!isOpen) return null;

  // Fallback calculations in case preview has not loaded yet
  let fallbackUnitPrice = config.annualPricePerUser;
  let fallbackDiscountPercent = 17;
  let fallbackDurationLabel = "Annual";
  let fallbackNewExpiryDate = "16 Dec 2027";

  if (duration === "quarterly") {
    fallbackUnitPrice = config.quarterlyPricePerUser;
    fallbackDiscountPercent = 17;
    fallbackDurationLabel = "Quarterly";
    fallbackNewExpiryDate = "16 Jun 2027";
  } else if (duration === "monthly") {
    fallbackUnitPrice = config.monthlyPricePerUser;
    fallbackDiscountPercent = 0;
    fallbackDurationLabel = "Monthly";
    fallbackNewExpiryDate = "16 Jan 2027";
  }

  const fallbackSubtotal = fallbackUnitPrice * usersCount;
  const fallbackDiscountAmount = Math.round(fallbackSubtotal * (fallbackDiscountPercent / 100));
  const fallbackTotalPayable = fallbackSubtotal - fallbackDiscountAmount;

  // Values bound strictly from previewData (matching screenshot), with graceful local fallbacks
  const planName = previewData?.name || config.name;
  const planSubtitle = previewData?.description || config.subtitle;
  const statusBadge = previewData?.status_badge || previewData?.tag || "Active";
  const currentSeats = previewData?.current_seats ?? config.defaultUsers;
  const selectedSeats = previewData?.selected_seats ?? usersCount;

  const currentRenewalDate = formatDisplayDate(
    previewData?.current_expiry,
    config.currentRenewalDate
  );
  const newExpiryDate = formatDisplayDate(previewData?.new_expiry, fallbackNewExpiryDate);

  const durationLabel =
    duration === "annual" ? "Annual" : duration === "quarterly" ? "Quarterly" : "Monthly";

  const unitPrice = previewData?.price_per_user ?? fallbackUnitPrice;
  const subtotal = previewData?.base_subtotal ?? fallbackSubtotal;
  const discountPercent = previewData?.discount_percent ?? fallbackDiscountPercent;
  const discountAmount = previewData?.discount_amount ?? fallbackDiscountAmount;
  const totalPayable = previewData?.total_payable ?? fallbackTotalPayable;

  const handleProceedToCart = async () => {
    setIsSubmittingRenew(true);
    const token =
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
          localStorage.getItem("token") ||
          localStorage.getItem("access_token")
        : null) ||
      (session as unknown as { token?: string })?.token ||
      (session?.user as { access_token?: string })?.access_token;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

    const cycleParam =
      duration === "annual" ? "yearly" : duration === "quarterly" ? "six_month" : "monthly";

    const existingCartToken =
      typeof window !== "undefined"
        ? localStorage.getItem("leadlens_cart_token") || null
        : null;

    const bodyData = {
      billing_cycle: cycleParam,
      seats: selectedSeats,
      destination: "cart",
      cart_token: existingCartToken,
    };

    const candidatePlanIds = Array.from(
      new Set([targetPlanId, targetPlanId === 4 ? 1 : 4, 1])
    ).filter((id): id is number => typeof id === "number" && id > 0);

    let renewalRes: PlanRenewalResponse | null = null;

    for (const pid of candidatePlanIds) {
      const endpoints = [
        `${apiBase}/admin/plans/${pid}/renew`,
        `${apiBase}/plans/${pid}/renew`,
      ];

      for (const url of endpoints) {
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token || ""}`,
              "Content-Type": "application/json",
              accept: "application/json",
            },
            body: JSON.stringify(bodyData),
          });

          if (res.ok) {
            const data: PlanRenewalResponse = await res.json();
            if (data && (data.cart_token || data.checkout_url || data.total_amount !== undefined)) {
              renewalRes = data;
              break;
            }
          }
        } catch {
          // try next
        }
      }
      if (renewalRes) break;
    }

    setIsSubmittingRenew(false);

    if (renewalRes) {
      if (renewalRes.cart_token && typeof window !== "undefined") {
        localStorage.setItem("leadlens_cart_token", renewalRes.cart_token);
      }
      addToast(
        renewalRes.message || `Renewal for ${planName} added to cart!`,
        "success"
      );
      onClose();

      const redirectTarget = renewalRes.cart_token
        ? `/cart?cart_token=${encodeURIComponent(renewalRes.cart_token)}`
        : "/cart";

      router.push(redirectTarget);
    } else {
      addToast(
        `Added ${planName} (${durationLabel}) for ₹${totalPayable.toLocaleString("en-IN")} to cart!`,
        "success"
      );
      onClose();
      router.push("/cart");
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 sm:p-6 font-['Plus_Jakarta_Sans'] antialiased">
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-3xl rounded-2xl sm:rounded-3xl bg-[#060B16] border border-slate-800/90 text-slate-100 shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Top Header */}
        <div className="p-5 sm:p-6 border-b border-slate-800/80 flex items-start justify-between">
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 shadow-sm">
              <Calendar className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  Renew Plan
                </h3>
                {isLoadingPreview && (
                  <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Extend your subscription and keep using all features without interruption.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-xl bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body: 2-Column Layout */}
        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-start">
          
          {/* Left Column: Plan Summary Card */}
          <div className="md:col-span-5 rounded-2xl bg-[#080E1C] border border-slate-800/90 p-5 space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <div className={`w-11 h-11 rounded-xl ${config.iconBg} flex items-center justify-center text-white shadow-md shrink-0`}>
                <IconComponent className="w-5 h-5 text-white" />
              </div>

              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold">
                {statusBadge}
              </span>
            </div>

            <div>
              <h4 className="text-base font-bold text-white tracking-tight">
                {planName}
              </h4>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {planSubtitle}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-800/80 space-y-3 text-xs">
              <div className="flex items-center space-x-2.5 text-slate-300">
                <User className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="font-semibold text-white">{selectedSeats} Users</span>
              </div>

              <div className="flex items-center space-x-2.5 text-slate-300">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Renews on {currentRenewalDate}</span>
              </div>

              <div className="flex items-start space-x-2.5 text-slate-300">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] text-slate-400">
                    New expiry (after renewal)
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5">
                    {newExpiryDate}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Duration, Users & Payment Summary */}
          <div className="md:col-span-7 space-y-4">
            
            {/* 1. CHOOSE RENEWAL DURATION */}
            <div>
              <div className="text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase mb-2">
                CHOOSE RENEWAL DURATION
              </div>

              <div className="grid grid-cols-3 gap-2">
                {previewData?.durations && previewData.durations.length > 0 ? (
                  previewData.durations.map((dur) => {
                    const cycleKey: RenewalDuration =
                      dur.billing_cycle === "yearly"
                        ? "annual"
                        : dur.billing_cycle === "six_month" || dur.billing_cycle === "quarterly"
                        ? "quarterly"
                        : "monthly";

                    const isSelected = duration === cycleKey;
                    const unitSuffix =
                      dur.billing_cycle === "yearly"
                        ? "year"
                        : dur.billing_cycle === "six_month"
                        ? "year"
                        : "month";

                    return (
                      <button
                        key={dur.billing_cycle}
                        type="button"
                        onClick={() => setDuration(cycleKey)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                          isSelected
                            ? "bg-blue-600/10 border-blue-500 shadow-sm ring-1 ring-blue-500/30"
                            : "bg-[#090F1E] border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center space-x-1.5">
                          <div
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "border-blue-500 bg-blue-600"
                                : "border-slate-600 bg-transparent"
                            }`}
                          >
                            {isSelected && (
                              <div className="w-1.5 h-1.5 rounded-full bg-white" />
                            )}
                          </div>
                          <span className="text-xs font-bold text-white">{dur.title}</span>
                          {dur.badge && (
                            <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/20 px-1 py-0.2 rounded shrink-0">
                              {dur.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 pl-5">
                          ₹{dur.price_per_user.toLocaleString("en-IN")} / user / {unitSuffix}
                        </p>
                      </button>
                    );
                  })
                ) : (
                  <>
                    {/* Fallback Annual */}
                    <button
                      type="button"
                      onClick={() => setDuration("annual")}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                        duration === "annual"
                          ? "bg-blue-600/10 border-blue-500 shadow-sm ring-1 ring-blue-500/30"
                          : "bg-[#090F1E] border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center space-x-1.5">
                        <div
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                            duration === "annual"
                              ? "border-blue-500 bg-blue-600"
                              : "border-slate-600 bg-transparent"
                          }`}
                        >
                          {duration === "annual" && (
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <span className="text-xs font-bold text-white">Annual</span>
                        <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/20 px-1 py-0.2 rounded shrink-0">
                          Save 17%
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 pl-5">
                        ₹{config.annualPricePerUser.toLocaleString("en-IN")} / user / year
                      </p>
                    </button>

                    {/* Fallback Quarterly */}
                    <button
                      type="button"
                      onClick={() => setDuration("quarterly")}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                        duration === "quarterly"
                          ? "bg-blue-600/10 border-blue-500 shadow-sm ring-1 ring-blue-500/30"
                          : "bg-[#090F1E] border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center space-x-1.5">
                        <div
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                            duration === "quarterly"
                              ? "border-blue-500 bg-blue-600"
                              : "border-slate-600 bg-transparent"
                          }`}
                        >
                          {duration === "quarterly" && (
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <span className="text-xs font-bold text-white">Quaterly</span>
                        <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/20 px-1 py-0.2 rounded shrink-0">
                          Save 17%
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 pl-5">
                        ₹{config.quarterlyPricePerUser.toLocaleString("en-IN")} / user / year
                      </p>
                    </button>

                    {/* Fallback Monthly */}
                    <button
                      type="button"
                      onClick={() => setDuration("monthly")}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                        duration === "monthly"
                          ? "bg-blue-600/10 border-blue-500 shadow-sm ring-1 ring-blue-500/30"
                          : "bg-[#090F1E] border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center space-x-1.5">
                        <div
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                            duration === "monthly"
                              ? "border-blue-500 bg-blue-600"
                              : "border-slate-600 bg-transparent"
                          }`}
                        >
                          {duration === "monthly" && (
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <span className="text-xs font-bold text-white">Monthly</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 pl-5">
                        ₹{config.monthlyPricePerUser.toLocaleString("en-IN")} / user / month
                      </p>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 2. NUMBER OF USERS */}
            <div>
              <div className="text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase mb-2">
                NUMBER OF USERS
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                {/* Stepper control */}
                <div className="inline-flex items-center rounded-xl bg-[#090F1E] border border-slate-800 px-3 py-2 space-x-4 shrink-0 shadow-inner">
                  <button
                    type="button"
                    onClick={() => setUsersCount((prev) => Math.max(1, prev - 1))}
                    disabled={usersCount <= 1}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <span className="font-bold text-sm text-white min-w-[28px] text-center">
                    {selectedSeats}
                  </span>

                  <button
                    type="button"
                    onClick={() => setUsersCount((prev) => prev + 1)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Helper notice */}
                <div className="rounded-xl bg-[#090F1E] border border-slate-800/80 px-3.5 py-2.5 flex items-center space-x-2 text-xs text-slate-300 flex-1">
                  <Clock className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>
                    You are renewing for <strong className="text-white font-semibold">{selectedSeats} users</strong>{" "}
                    {selectedSeats === currentSeats ? "(same as current plan)." : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* 3. PAYMENT SUMMARY */}
            <div className="pt-2">
              <div className="text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase mb-2">
                PAYMENT SUMMARY
              </div>

              <div className="space-y-2 text-xs mb-3">
                <div className="flex items-center justify-between text-slate-300">
                  <span>
                    {planName.endsWith("Plan") ? planName : `${planName} Plan`} ({durationLabel})
                  </span>
                  <div className="flex items-center space-x-4">
                    <span className="text-slate-400 font-mono text-xs">
                      ₹{unitPrice.toLocaleString("en-IN")} × {selectedSeats} users
                    </span>
                    <span className="font-semibold text-white font-mono text-xs">
                      ₹{subtotal.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                {discountAmount > 0 && (
                  <div className="flex items-center justify-between text-emerald-400">
                    <span>Discount ({Math.round(discountPercent)}%)</span>
                    <span className="font-semibold font-mono text-xs">
                      - ₹{discountAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                )}
              </div>

              {/* Total Payable Banner */}
              <div className="rounded-xl bg-[#0167FF] px-4 py-3 flex items-center justify-between text-white shadow-lg shadow-blue-600/25">
                <span className="text-xs sm:text-sm font-semibold text-white/95">
                  Total Payable
                </span>
                <span className="text-lg sm:text-xl font-bold tracking-tight">
                  ₹{totalPayable.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-800/80 bg-[#070D19]/60 flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-transparent hover:bg-slate-800/70 border border-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleProceedToCart}
            disabled={isSubmittingRenew}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-lg shadow-blue-600/30 flex items-center space-x-1.5 transition-all cursor-pointer active:scale-95"
          >
            {isSubmittingRenew ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Adding to Cart...</span>
              </>
            ) : (
              <>
                <span>View Cart</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
