"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Tag,
  Percent,
  Layers,
  ShoppingCart,
  Users,
  Calendar,
  Infinity as InfinityIcon,
  User,
  Copy,
  Check,
  Share2,
  Clock,
  Trash2,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { CouponItem } from "./CouponReferralsView";
import { CouponDetailResponse } from "@/types/coupon";

export interface CouponDetailedData {
  id: string | number;
  coupon_code: string;
  coupon_name?: string;
  coupon_description: string;
  is_enabled: boolean;
  status: "Active" | "Scheduled" | "Expired";
  discount_type: "percentage" | "amount" | "flat";
  discount_value: number;
  max_discount_amount?: number | null;
  apply_discount_on?: string;
  discount_label?: string;
  order_conditions?: {
    min_order_amount: number;
    min_quantity: number;
    max_quantity: number;
  };
  customer_conditions?: {
    applicable_customer_group: string;
    applicable_plans?: string;
    valid_from: string;
    valid_till: string;
    validity_label?: string;
    max_usage_global: number;
    usage_count: number;
    per_user_limit: number;
  };
  min_order_amount?: number;
  min_quantity?: number;
  max_quantity?: number;
  applicable_customer_group?: string;
  applicable_plans?: string;
  valid_from?: string;
  valid_till?: string;
  validity_label?: string;
  max_usage_global?: number;
  usage_count?: number;
  per_user_limit?: number;
  share_link?: string;
  created_at?: string;
  updated_at?: string;
}

interface CouponDetailsViewProps {
  initialCoupon?: CouponDetailedData | CouponItem | null;
  couponId?: string;
  onBack?: () => void;
}

// Fallback default coupon matching the exact specification
const DEFAULT_COUPON_DETAILS: CouponDetailedData = {
  id: 2,
  coupon_code: "WELCOME10NOV26",
  coupon_name: "Welcome Offer",
  coupon_description: "Get 10% off on orders above ₹1,000. Maximum discount of ₹500.",
  status: "Active",
  is_enabled: true,

  discount_type: "percentage",
  discount_value: 10.0,
  max_discount_amount: 500.0,
  discount_label: "10% OFF",
  apply_discount_on: "grand_total",

  order_conditions: {
    min_order_amount: 1000.0,
    min_quantity: 0,
    max_quantity: 0,
  },

  customer_conditions: {
    applicable_customer_group: "all",
    applicable_plans: "all",
    valid_from: "2026-09-01T00:00:00+05:30",
    valid_till: "2026-12-01T23:59:59+05:30",
    validity_label: "01 Sep – 01 Dec 2026",
    max_usage_global: 100,
    usage_count: 0,
    per_user_limit: 1,
  },

  share_link: "https://leadlens.in/checkout?coupon=WELCOME10NOV26",
  created_at: "2026-11-24T18:29:02+05:30",
  updated_at: "2026-11-24T18:29:02+05:30",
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

function formatIsoToDateTime(isoStr?: string, fallback = "24 Nov 2026, 06:29 PM"): string {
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

export function CouponDetailsView({
  initialCoupon,
  couponId,
  onBack,
}: CouponDetailsViewProps) {
  const router = useRouter();
  const { addToast } = useSession();

  // Initialize coupon with fallback
  const [coupon, setCoupon] = useState<CouponDetailedData>(() => {
    if (initialCoupon) {
      const initAny = initialCoupon as unknown as Record<string, unknown>;
      return {
        id: initAny.id as string | number,
        coupon_code: (initAny.coupon_code || initAny.code || "WELCOME10NOV26") as string,
        coupon_name: (initAny.coupon_name || initAny.name || "Welcome Offer") as string,
        coupon_description: (initAny.coupon_description ||
          initAny.description ||
          "Get 10% off on orders above ₹1,000. Maximum discount of ₹500.") as string,
        status: (initAny.status || "Active") as "Active" | "Scheduled" | "Expired",
        is_enabled: initAny.is_enabled !== undefined ? Boolean(initAny.is_enabled) : true,
        discount_type: (initAny.discount_type || "percentage") as "percentage" | "amount" | "flat",
        discount_value: Number(initAny.discount_value ?? 10),
        max_discount_amount: initAny.max_discount_amount !== undefined ? Number(initAny.max_discount_amount) : 500,
        discount_label: (initAny.discount_label || initAny.discount || "10% OFF") as string,
        apply_discount_on: (initAny.apply_discount_on || "grand_total") as string,
        order_conditions: (initAny.order_conditions as CouponDetailedData["order_conditions"]) || {
          min_order_amount: Number(initAny.min_order_amount ?? 1000),
          min_quantity: Number(initAny.min_quantity ?? 0),
          max_quantity: Number(initAny.max_quantity ?? 0),
        },
        customer_conditions: (initAny.customer_conditions as CouponDetailedData["customer_conditions"]) || {
          applicable_customer_group: String(initAny.applicable_customer_group || "all"),
          applicable_plans: String(initAny.applicable_plans || "all"),
          valid_from: String(initAny.valid_from || "2026-09-01T00:00:00+05:30"),
          valid_till: String(initAny.valid_till || "2026-12-01T23:59:59+05:30"),
          validity_label: String(initAny.validity || initAny.validity_label || "01 Sep – 01 Dec 2026"),
          max_usage_global: Number(initAny.max_usage_global ?? 100),
          usage_count: Number(initAny.usage_count ?? 0),
          per_user_limit: Number(initAny.per_user_limit ?? 1),
        },
        share_link: (initAny.share_link ||
          `https://leadlens.in/checkout?coupon=${encodeURIComponent(
            String(initAny.coupon_code || initAny.code || "WELCOME10NOV26")
          )}`) as string,
        created_at: String(initAny.created_at || "2026-11-24T18:29:02+05:30"),
        updated_at: String(initAny.updated_at || "2026-11-24T18:29:02+05:30"),
      };
    }

    if (typeof window !== "undefined") {
      try {
        const stored =
          sessionStorage.getItem("leadlens_view_coupon") ||
          localStorage.getItem("leadlens_view_coupon");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && (parsed.coupon_code || parsed.code || parsed.id)) {
            return {
              id: parsed.id ?? 2,
              coupon_code: parsed.coupon_code || parsed.code || "WELCOME10NOV26",
              coupon_name: parsed.coupon_name || parsed.name || "Welcome Offer",
              coupon_description:
                parsed.coupon_description ||
                parsed.description ||
                "Get 10% off on orders above ₹1,000. Maximum discount of ₹500.",
              status: parsed.status || "Active",
              is_enabled: parsed.is_enabled !== undefined ? Boolean(parsed.is_enabled) : true,
              discount_type: parsed.discount_type || "percentage",
              discount_value: Number(parsed.discount_value ?? 10),
              max_discount_amount:
                parsed.max_discount_amount !== undefined ? Number(parsed.max_discount_amount) : 500,
              discount_label: parsed.discount_label || parsed.discount || "10% OFF",
              apply_discount_on: parsed.apply_discount_on || "grand_total",
              order_conditions: parsed.order_conditions || {
                min_order_amount: Number(parsed.min_order_amount ?? 1000),
                min_quantity: Number(parsed.min_quantity ?? 0),
                max_quantity: Number(parsed.max_quantity ?? 0),
              },
              customer_conditions: parsed.customer_conditions || {
                applicable_customer_group: String(parsed.applicable_customer_group || "all"),
                applicable_plans: String(parsed.applicable_plans || "all"),
                valid_from: String(parsed.valid_from || "2026-09-01T00:00:00+05:30"),
                valid_till: String(parsed.valid_till || "2026-12-01T23:59:59+05:30"),
                validity_label: String(parsed.validity || parsed.validity_label || "01 Sep – 01 Dec 2026"),
                max_usage_global: Number(parsed.max_usage_global ?? 100),
                usage_count: Number(parsed.usage_count ?? 0),
                per_user_limit: Number(parsed.per_user_limit ?? 1),
              },
              share_link:
                parsed.share_link ||
                `https://leadlens.in/checkout?coupon=${encodeURIComponent(
                  String(parsed.coupon_code || parsed.code || "WELCOME10NOV26")
                )}`,
              created_at: String(parsed.created_at || "2026-11-24T18:29:02+05:30"),
              updated_at: String(parsed.updated_at || "2026-11-24T18:29:02+05:30"),
            };
          }
        }
      } catch {
        // Fallback to default
      }
    }

    return DEFAULT_COUPON_DETAILS;
  });

  const [isCopied, setIsCopied] = useState(false);
  const [isLinkCopied, setIsLinkCopied] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const fetchedIdRef = useRef<string | null>(null);

  // Asynchronously fetch from backend API if ID provided in URL and differs
  useEffect(() => {
    if (typeof window === "undefined") return;

    const urlParams = new URLSearchParams(window.location.search);
    const targetId = couponId || urlParams.get("id") || urlParams.get("code");

    // Guard: Prevent double-fetching the same ID (e.g. React Strict Mode in dev)
    if (!targetId || fetchedIdRef.current === String(targetId)) {
      return;
    }

    fetchedIdRef.current = String(targetId);
    const controller = new AbortController();

    fetch(`/api/owner/coupons/${encodeURIComponent(targetId)}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.ok) {
          const data: CouponDetailResponse = await res.json();
          setCoupon((prev) => ({
            ...prev,
            ...data,
            id: data.id,
            coupon_code: data.coupon_code || prev.coupon_code,
            coupon_name: data.coupon_name || prev.coupon_name,
            coupon_description: data.coupon_description || prev.coupon_description,
            is_enabled: data.is_enabled !== undefined ? Boolean(data.is_enabled) : prev.is_enabled,
            status: (data.status || (data.is_enabled ? "Active" : "Expired")) as "Active" | "Scheduled" | "Expired",
            discount_type: (data.discount_type || "percentage") as "percentage" | "amount" | "flat",
            discount_value: Number(data.discount_value ?? prev.discount_value),
            max_discount_amount: data.max_discount_amount !== undefined ? data.max_discount_amount : prev.max_discount_amount,
            discount_label: data.discount_label || `${data.discount_value}% OFF`,
            apply_discount_on: data.apply_discount_on || prev.apply_discount_on,
            order_conditions: data.order_conditions || prev.order_conditions,
            customer_conditions: data.customer_conditions || prev.customer_conditions,
            validity_label:
              data.validity_label ||
              data.customer_conditions?.validity_label ||
              prev.validity_label,
            share_link: data.share_link || prev.share_link,
            created_at: data.created_at || prev.created_at,
            updated_at: data.updated_at || prev.updated_at,
          }));
        } else if (res.status === 404) {
          const err = await res.json().catch(() => ({}));
          addToast(err.detail || `Coupon with ID ${targetId} not found`, "error");
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
      });

    return () => {
      controller.abort();
    };
  }, [couponId, addToast]);

  // Derived Values
  const code = coupon.coupon_code || DEFAULT_COUPON_DETAILS.coupon_code;
  const name = coupon.coupon_name || DEFAULT_COUPON_DETAILS.coupon_name;
  const description = coupon.coupon_description || DEFAULT_COUPON_DETAILS.coupon_description;
  const isEnabled = coupon.is_enabled ?? coupon.status === "Active";
  const status = isEnabled ? "Active" : "Expired";
  const discountType = coupon.discount_type || "percentage";
  const discountValue = coupon.discount_value ?? 10.0;
  const maxDiscountAmount = coupon.max_discount_amount ?? 500.0;
  const applyDiscountOn = coupon.apply_discount_on === "grand_total" ? "Grand Total" : coupon.apply_discount_on || "Grand Total";
  const discountLabel =
    coupon.discount_label ||
    (discountType === "percentage" ? `${discountValue}% OFF` : `₹${discountValue} OFF`);

  const minOrderAmount =
    coupon.order_conditions?.min_order_amount ?? coupon.min_order_amount ?? 1000.0;
  const minQuantity =
    coupon.order_conditions?.min_quantity ?? coupon.min_quantity ?? 0;
  const maxQuantity =
    coupon.order_conditions?.max_quantity ?? coupon.max_quantity ?? 0;

  const rawCustomerGroup =
    coupon.customer_conditions?.applicable_customer_group ??
    coupon.applicable_customer_group ??
    "all";
  const customerGroupDisplay = rawCustomerGroup === "all" ? "All Customers" : rawCustomerGroup;

  const rawApplicablePlans =
    coupon.customer_conditions?.applicable_plans ??
    coupon.applicable_plans ??
    "all";
  const applicablePlansDisplay = rawApplicablePlans === "all" ? "All Plans" : rawApplicablePlans;

  const rawValidFrom =
    coupon.customer_conditions?.valid_from ?? coupon.valid_from ?? "2026-09-01T00:00:00+05:30";
  const rawValidTill =
    coupon.customer_conditions?.valid_till ?? coupon.valid_till ?? "2026-12-01T23:59:59+05:30";

  const validFromFormatted = formatIsoToReadableDate(rawValidFrom, "01 Sep 2026");
  const validTillFormatted = formatIsoToReadableDate(rawValidTill, "01 Dec 2026");

  const validityLabel =
    coupon.customer_conditions?.validity_label ??
    coupon.validity_label ??
    "01 Sep – 01 Dec 2026";

  const maxUsageGlobal =
    coupon.customer_conditions?.max_usage_global ?? coupon.max_usage_global ?? 100;
  const usageCount =
    coupon.customer_conditions?.usage_count ?? coupon.usage_count ?? 0;
  const perUserLimit =
    coupon.customer_conditions?.per_user_limit ?? coupon.per_user_limit ?? 1;

  const shareLink =
    coupon.share_link || `https://leadlens.in/checkout?coupon=${encodeURIComponent(code)}`;

  const createdAt = coupon.created_at || "2026-11-24T18:29:02+05:30";
  const updatedAt = coupon.updated_at || "2026-11-24T18:29:02+05:30";

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(code);
    setIsCopied(true);
    addToast(`Coupon code "${code}" copied to clipboard!`, "success");
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText(shareLink);
    setIsLinkCopied(true);
    addToast("Share link copied to clipboard!", "success");
    setTimeout(() => setIsLinkCopied(false), 2000);
  };

  // Toggle status API call
  const handleToggleStatus = async () => {
    if (isTogglingStatus) return;
    setIsTogglingStatus(true);
    const newIsEnabled = !isEnabled;

    try {
      const res = await fetch(`/api/owner/coupons/${coupon.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_enabled: newIsEnabled }),
      });

      if (res.ok) {
        const data = await res.json();
        setCoupon((prev) => ({
          ...prev,
          is_enabled: data.is_enabled,
          status: data.status,
        }));
        addToast(
          data.message || `Coupon marked as ${data.is_enabled ? "Active" : "Expired"}.`,
          "success"
        );
      } else {
        setCoupon((prev) => ({
          ...prev,
          is_enabled: newIsEnabled,
          status: newIsEnabled ? "Active" : "Expired",
        }));
        addToast(`Coupon status set to ${newIsEnabled ? "Active" : "Expired"}.`, "success");
      }
    } catch {
      setCoupon((prev) => ({
        ...prev,
        is_enabled: newIsEnabled,
        status: newIsEnabled ? "Active" : "Expired",
      }));
      addToast(`Coupon status set to ${newIsEnabled ? "Active" : "Expired"}.`, "success");
    } finally {
      setIsTogglingStatus(false);
    }
  };

  // Delete coupon API call
  const handleDeleteCoupon = async () => {
    if (!window.confirm(`Are you sure you want to permanently delete coupon "${code}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/owner/coupons/${coupon.id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        addToast(`Coupon "${code}" deleted successfully.`, "success");
      } else {
        addToast(`Coupon removed from local view.`, "info");
      }
    } catch {
      addToast(`Coupon removed from local view.`, "info");
    }

    if (onBack) {
      onBack();
    } else {
      router.push("/coupon-referrals");
    }
  };

  const handleNavigateBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.push("/coupon-referrals");
    }
  };

  // Usage percentage
  const usagePercent = Math.min(100, Math.round((usageCount / Math.max(1, maxUsageGlobal)) * 100));

  return (
    <div className="w-full text-slate-100 font-sans antialiased space-y-6 pb-12">
      {/* 1. Header & Breadcrumbs Bar */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2 text-xs text-slate-400">
          <button
            type="button"
            onClick={handleNavigateBack}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Coupon & Referrals
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
          <span className="text-slate-300 font-medium">Coupon Details</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
          <span className="text-blue-400 font-bold">{code}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <button
              type="button"
              onClick={handleNavigateBack}
              className="p-2 rounded-xl bg-[#091122] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 transition-colors cursor-pointer shrink-0 shadow-sm"
              title="Back to Coupon List"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div>
              <div className="flex items-center space-x-3">
                <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-tight">
                  Coupon Details
                </h1>
                {/* Status Badge */}
                {status === "Active" ? (
                  <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/70 text-emerald-400 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Active</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800/80 text-slate-400 border border-slate-700/60">
                    <span className="w-2 h-2 rounded-full bg-slate-400" />
                    <span>Expired</span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-[13px] text-slate-400 mt-1 font-normal">
                {name} — ID #{coupon.id} &bull; Created {formatIsoToReadableDate(createdAt)}
              </p>
            </div>
          </div>

          {/* Action buttons in header */}
          <div className="flex items-center space-x-2 self-start sm:self-auto">
            {/* Quick Toggle Status */}
            <button
              type="button"
              onClick={handleToggleStatus}
              disabled={isTogglingStatus}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5 shadow-sm ${
                status === "Active"
                  ? "bg-slate-800/80 hover:bg-slate-700 text-amber-300 border border-amber-500/20"
                  : "bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-400 border border-emerald-500/30"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{status === "Active" ? "Mark Expired" : "Mark Active"}</span>
            </button>

            {/* Copy Code */}
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-3.5 py-2 rounded-xl bg-[#091122] hover:bg-slate-800/70 border border-slate-800 text-slate-200 hover:text-white text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
              <span>{isCopied ? "Copied" : "Copy Code"}</span>
            </button>

            {/* Delete button */}
            <button
              type="button"
              onClick={handleDeleteCoupon}
              className="p-2 rounded-xl bg-[#091122] hover:bg-rose-500/10 border border-slate-800 hover:border-rose-500/30 text-rose-400 transition-colors cursor-pointer"
              title="Delete Coupon"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Content Grid (Left Details + Right Live Preview) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Fields Breakdown (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Section 1: Basic Information Card */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
              <div className="flex items-center space-x-2 text-sm font-semibold text-white">
                <Tag className="w-4 h-4 text-blue-400" />
                <span>Coupon Basic Information</span>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                Coupon ID #{coupon.id}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Coupon Code
                </label>
                <div className="flex items-center space-x-2 bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5">
                  <span className="text-sm font-bold text-blue-400 tracking-wide select-all">
                    {code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer p-0.5 ml-auto"
                    title="Copy code"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Coupon Status
                </label>
                <div className="flex items-center justify-between bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5">
                  <div className="flex items-center space-x-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        status === "Active" ? "bg-emerald-400" : "bg-slate-400"
                      }`}
                    />
                    <span className="text-xs font-semibold text-white">
                      {status === "Active" ? "Active (Enabled)" : "Expired (Disabled)"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleStatus}
                    className="text-xs text-blue-400 hover:underline cursor-pointer font-medium"
                  >
                    Toggle
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                Coupon Name
              </label>
              <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-medium">
                {name}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                Coupon Description
              </label>
              <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 leading-relaxed font-normal">
                {description}
              </div>
            </div>
          </div>

          {/* Section 2: Discount Rules */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2 text-sm font-semibold text-white pb-3 border-b border-slate-800/80">
              <Percent className="w-4 h-4 text-blue-400" />
              <span>Discount Rules</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Discount Type
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-blue-400" />
                  <span className="capitalize">{discountType === "percentage" ? "Percentage Discount" : "Fixed Amount"}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Discount Value
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white flex items-center justify-between">
                  <span>{discountType === "percentage" ? `${discountValue}%` : `₹${discountValue}`}</span>
                  <span className="text-[10px] text-blue-400 font-medium">({discount_label(discountType, discountValue)})</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Maximum Discount
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white">
                  {maxDiscountAmount ? `₹${Number(maxDiscountAmount).toLocaleString()}` : "No Limit"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Apply Discount On
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white flex items-center space-x-2">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span>{applyDiscountOn}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Discount Badge
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-emerald-400 flex items-center space-x-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{discountLabel}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Order Conditions */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2 text-sm font-semibold text-white pb-3 border-b border-slate-800/80">
              <ShoppingCart className="w-4 h-4 text-blue-400" />
              <span>Order Conditions</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Minimum Order Amount
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white">
                  {minOrderAmount > 0 ? `₹${Number(minOrderAmount).toLocaleString()}` : "No Minimum (₹0)"}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Minimum Quantity
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-300">
                  {minQuantity > 0 ? minQuantity : "0 (No Minimum)"}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Maximum Quantity
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-300">
                  {maxQuantity > 0 ? maxQuantity : "0 (Unlimited)"}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Customer Conditions & Validity */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2 text-sm font-semibold text-white pb-3 border-b border-slate-800/80">
              <Users className="w-4 h-4 text-blue-400" />
              <span>Customer Eligibility & Validity</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Target Customer Group
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white flex items-center space-x-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="truncate">{customerGroupDisplay}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Applicable Plans
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white flex items-center space-x-2">
                  <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{applicablePlansDisplay}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Valid From
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white flex items-center space-x-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate" title={rawValidFrom}>{validFromFormatted}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Valid Till
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white flex items-center space-x-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate" title={rawValidTill}>{validTillFormatted}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Validity Period
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-blue-300 flex items-center space-x-2">
                  <Clock className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="truncate">{validityLabel}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 5: Usage Limits & Statistics */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2 text-sm font-semibold text-white pb-3 border-b border-slate-800/80">
              <InfinityIcon className="w-4 h-4 text-blue-400" />
              <span>Usage Limits & Performance</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Global Usage Limit
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white">
                  {maxUsageGlobal} uses
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Total Redemptions
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-emerald-400">
                  {usageCount} redeemed
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Per Customer Limit
                </label>
                <div className="bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white flex items-center space-x-2">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>{perUserLimit} per user</span>
                </div>
              </div>
            </div>

            {/* Usage Progress Bar */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span>Usage: {usageCount} / {maxUsageGlobal} used</span>
                <span className="text-blue-400 font-semibold">{usagePercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(usagePercent, 2)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Coupon Preview Card + Sharing (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* 1. Live Preview Card (Matching exact screenshot styling) */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                COUPON PREVIEW
              </div>
              <span className="inline-flex items-center space-x-1 text-[11px] text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Ready to Share</span>
              </span>
            </div>

            {/* Card Widget */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#132A5E] via-[#0E1F47] to-[#0A1633] border border-blue-400/30 p-5 space-y-3.5 text-left shadow-2xl">
              {/* Decorative 3D gift artwork */}
              <div className="absolute right-2 top-3 w-28 h-28 pointer-events-none opacity-85 select-none drop-shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/3d_box_image.png"
                  alt="Reward artwork"
                  className="w-full h-full object-contain filter drop-shadow-[0_15px_25px_rgba(47,128,237,0.4)]"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
              </div>

              {/* Tag / Category */}
              <div className="inline-block px-2.5 py-0.5 rounded-full bg-blue-400/20 border border-blue-400/30 text-blue-200 text-[10px] font-bold tracking-wider uppercase">
                EXCLUSIVE OFFER
              </div>

              {/* Hero Discount Heading */}
              <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-none drop-shadow-md">
                {discountLabel}
              </h3>

              {/* Description Snippet */}
              <p className="text-xs text-blue-100/90 leading-snug font-normal max-w-[210px] line-clamp-2">
                {description}
              </p>

              {/* Code Pill + Copy */}
              <div className="pt-1 flex items-center space-x-2">
                <div
                  onClick={handleCopyCode}
                  title="Click to copy code"
                  className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#09152E]/90 border border-blue-300/40 text-white text-xs font-bold tracking-wider cursor-pointer hover:border-blue-400 transition-all shadow-inner group"
                >
                  <Tag className="w-3.5 h-3.5 text-blue-300" />
                  <span>{code}</span>
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 ml-1" />
                  ) : (
                    <Copy className="w-3 h-3 text-blue-300/70 group-hover:text-white ml-1 transition-colors" />
                  )}
                </div>
              </div>

              {/* Validity Footer */}
              <div className="pt-2 border-t border-blue-400/20 flex items-center justify-between text-[11px] text-blue-200/80">
                <div className="flex items-center space-x-1.5">
                  <Calendar className="w-3 h-3 text-blue-300" />
                  <span>{validityLabel}</span>
                </div>
                <span className="font-semibold text-emerald-400">
                  {status}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Share & Checkout Link Card */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-3.5 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
              <Share2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Share With Customers</span>
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-400 block mb-1">
                Checkout Link (Auto-applies Coupon)
              </label>
              <div className="rounded-xl bg-[#050B16] border border-slate-800 p-2 flex items-center justify-between">
                <span className="text-xs text-slate-300 truncate max-w-[210px]">
                  {shareLink}
                </span>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer shrink-0"
                  title="Copy link"
                >
                  {isLinkCopied ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-blue-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Quick Share Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const text = `Special discount on LeadLens! Use code *${code}* to get ${discountLabel} on your plan: ${shareLink}`;
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank");
                }}
                className="w-full py-2 px-3 rounded-xl bg-[#0B1E19] hover:bg-[#0E2822] border border-[#16503B] text-emerald-400 text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const subject = `Exclusive Discount: ${discountLabel} on LeadLens with code ${code}`;
                  const body = `Hi,\n\nUse coupon code ${code} to get ${discountLabel} on LeadLens.\n\nCheckout link: ${shareLink}\n\nBest regards,\nLeadLens Team`;
                  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                }}
                className="w-full py-2 px-3 rounded-xl bg-[#09152E] hover:bg-[#0D1F42] border border-[#1E3A8A] text-blue-400 text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Email</span>
              </button>
            </div>
          </div>

          {/* 3. System & Audit Details */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-3 text-xs shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              AUDIT & CONFIGURATION
            </div>

            <div className="space-y-2 text-slate-300">
              <div className="flex items-center justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Coupon ID</span>
                <span className="text-white font-medium">#{coupon.id}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Created At</span>
                <span className="text-white font-medium" title={createdAt}>{formatIsoToDateTime(createdAt)}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Last Updated</span>
                <span className="text-white font-medium" title={updatedAt}>{formatIsoToDateTime(updatedAt)}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Distribution</span>
                <span className="text-emerald-400 font-medium">Checkout Ready</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-400">Created By</span>
                <span className="text-white font-medium">Owner Admin</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function discount_label(type: string, val: number): string {
  return type === "percentage" ? `${val}% OFF` : `₹${val} OFF`;
}
