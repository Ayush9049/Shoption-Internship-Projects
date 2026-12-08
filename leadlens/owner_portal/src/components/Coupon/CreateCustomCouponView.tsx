"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDatePicker } from "./CalendarDatePicker";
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
  Info,
  ChevronDown,
  Lightbulb,
  BookOpen,
  X,
  Copy,
  Check,
  ArrowRight,
  Loader2,
  Share2,
  AlertCircle,
} from "lucide-react";
import { CouponItem } from "./CouponReferralsView";
import { useSession } from "@/lib/session";
import { CreateCouponPayload, CouponCreateResponse } from "@/types/coupon";

interface CreateCustomCouponViewProps {
  onCancel: () => void;
  onCreated: (coupon: CouponItem) => void;
  onViewDetails?: (coupon: CouponItem) => void;
}

/**
 * Format human-readable date or date string to backend ISO format (e.g. 2026-09-01T00:00:00+05:30)
 */
function formatToBackendIso(val: string, isEndOfDay: boolean): string {
  const trimmed = (val || "").trim();
  if (!trimmed) {
    return isEndOfDay ? "2026-12-01T23:59:59+05:30" : "2026-09-01T00:00:00+05:30";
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
  return isEndOfDay ? "2026-12-01T23:59:59+05:30" : "2026-09-01T00:00:00+05:30";
}

function mapCustomerGroup(group: string): string {
  const lower = (group || "").toLowerCase();
  if (lower.includes("all")) return "all";
  if (lower.includes("new")) return "new_customers";
  if (lower.includes("vip") || lower.includes("enterprise")) return "vip_enterprise";
  if (lower.includes("subscriber") || lower.includes("existing")) return "existing_subscribers";
  return lower.replace(/\s+/g, "_");
}

export function CreateCustomCouponView({
  onCancel,
  onCreated,
  onViewDetails,
}: CreateCustomCouponViewProps) {
  const router = useRouter();
  const { addToast } = useSession();

  // Form states matching screenshot default values
  const [code, setCode] = useState("WELCOME10NOV26");
  const [enabled, setEnabled] = useState(true);
  const [description, setDescription] = useState(
    "Get 10% off on orders above ₹1,000. Maximum discount of ₹500. Valid for a limited time."
  );
  const [discountType, setDiscountType] = useState<"percentage" | "amount">(
    "percentage"
  );
  const [discountValue, setDiscountValue] = useState("10");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("500");
  const [applyDiscountOn, setApplyDiscountOn] = useState("Grand Total");
  const [minOrderAmount, setMinOrderAmount] = useState("1,000");
  const [minQuantity, setMinQuantity] = useState("0");
  const [maxQuantity, setMaxQuantity] = useState("0");
  const [customerGroup, setCustomerGroup] = useState("All Customer Groups");
  const [validFrom, setValidFrom] = useState("01 Sep 2026");
  const [validTill, setValidTill] = useState("01 Dec 2026");
  const [maxUsageGlobal, setMaxUsageGlobal] = useState("100");
  const [usageCount, setUsageCount] = useState("0");
  const [perUserLimit, setPerUserLimit] = useState("1");

  // API Submission & Modal states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [createdSuccessResponse, setCreatedSuccessResponse] = useState<CouponCreateResponse | null>(null);
  const [createdSuccessCoupon, setCreatedSuccessCoupon] = useState<CouponItem | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isCodeCopied, setIsCodeCopied] = useState(false);
  const [isLinkCopied, setIsLinkCopied] = useState(false);

  const handleCopyCode = (codeToCopy: string) => {
    navigator.clipboard?.writeText(codeToCopy);
    setIsCodeCopied(true);
    addToast(`Coupon code "${codeToCopy}" copied to clipboard!`, "success");
    setTimeout(() => setIsCodeCopied(false), 2000);
  };

  const handleCopyShareLink = (linkToCopy: string) => {
    navigator.clipboard?.writeText(linkToCopy);
    setIsLinkCopied(true);
    addToast("Share link copied to clipboard!", "success");
    setTimeout(() => setIsLinkCopied(false), 2000);
  };

  const handleCompleteSuccess = () => {
    setIsSuccessModalOpen(false);
    if (createdSuccessCoupon) {
      onCreated(createdSuccessCoupon);
    } else {
      onCancel();
    }
  };

  const handleViewDetails = () => {
    setIsSuccessModalOpen(false);
    const target = createdSuccessCoupon;
    if (target) {
      onCreated(target);
      if (typeof window !== "undefined") {
        const fullDetails = {
          ...createdSuccessResponse,
          ...target,
          id: target.id,
          coupon_code: target.code,
          coupon_name: target.name,
          coupon_description: description,
          is_enabled: enabled,
          status: target.status,
          discount_type: discountType,
          discount_value: Number(discountValue) || 10,
          max_discount_amount: Number(maxDiscountAmount) || 500,
          apply_discount_on: applyDiscountOn,
          min_order_amount: Number(minOrderAmount.replace(/,/g, "")) || 1000,
          min_quantity: Number(minQuantity) || 0,
          max_quantity: Number(maxQuantity) || 0,
          applicable_customer_group: customerGroup,
          valid_from: validFrom,
          valid_till: validTill,
          validity_label: `${validFrom} – ${validTill}`,
          max_usage_global: Number(maxUsageGlobal) || 100,
          usage_count: Number(usageCount) || 0,
          per_user_limit: Number(perUserLimit) || 1,
          share_link:
            createdSuccessResponse?.share_link ||
            `https://leadlens.in/checkout?coupon=${encodeURIComponent(target.code)}`,
        };
        sessionStorage.setItem("leadlens_view_coupon", JSON.stringify(fullDetails));
        localStorage.setItem("leadlens_view_coupon", JSON.stringify(fullDetails));
      }
      if (onViewDetails) {
        onViewDetails(target);
      } else {
        router.push(`/view-details?id=${encodeURIComponent(target.id)}`);
      }
    } else {
      router.push("/view-details");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      addToast("Please enter a valid coupon code.", "error");
      return;
    }

    setIsSubmitting(true);
    setApiError(null);

    const cleanMinOrder = parseFloat(minOrderAmount.replace(/,/g, "")) || 0;
    const cleanMaxDiscount = parseFloat(maxDiscountAmount.replace(/,/g, "")) || 0;
    const cleanDiscountVal = parseFloat(discountValue) || 0;
    const cleanMinQty = parseInt(minQuantity, 10) || 0;
    const cleanMaxQty = parseInt(maxQuantity, 10) || 0;
    const cleanMaxUsage = parseInt(maxUsageGlobal, 10) || 100;
    const cleanUsageCount = parseInt(usageCount, 10) || 0;
    const cleanPerUser = parseInt(perUserLimit, 10) || 1;

    const validFromIso = formatToBackendIso(validFrom, false);
    const validTillIso = formatToBackendIso(validTill, true);

    const payload: CreateCouponPayload = {
      coupon_code: code.trim().toUpperCase(),
      coupon_description: description.trim(),
      is_enabled: enabled,
      discount_type: discountType,
      discount_value: cleanDiscountVal,
      max_discount_amount: cleanMaxDiscount,
      apply_discount_on: applyDiscountOn.toLowerCase().includes("net") ? "net_total" : "grand_total",
      order_conditions: {
        min_order_amount: cleanMinOrder,
        min_quantity: cleanMinQty,
        max_quantity: cleanMaxQty,
      },
      customer_conditions: {
        applicable_customer_group: mapCustomerGroup(customerGroup),
        valid_from: validFromIso,
        valid_till: validTillIso,
        max_usage_global: cleanMaxUsage,
        usage_count: cleanUsageCount,
        per_user_limit: cleanPerUser,
      },
    };

    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch("/api/owner/coupons", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const resJson = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errMsg =
          resJson.message ||
          resJson.detail ||
          `Failed to create coupon (Status ${response.status})`;
        setApiError(errMsg);
        addToast(errMsg, "error");
        setIsSubmitting(false);
        return;
      }

      // 201 Created Success response
      const createdData: CouponCreateResponse = resJson.data || resJson;
      setCreatedSuccessResponse(createdData);

      // Map to UI representation
      const discountLabel =
        createdData.discount_label ||
        (payload.discount_type === "percentage"
          ? `${payload.discount_value}% OFF`
          : `₹${payload.discount_value} OFF`);

      const validityLabel =
        createdData.validity_label || `${validFrom} – ${validTill}`;

      const newCouponItem: CouponItem = {
        id: String(createdData.id || Date.now()),
        code: createdData.coupon_code || payload.coupon_code,
        name:
          createdData.coupon_name ||
          createdData.coupon_description?.slice(0, 30).trim() ||
          "Custom Offer",
        discount: discountLabel,
        discountType: payload.discount_type === "percentage" ? "percentage" : "flat",
        discountValue: createdData.discount_value || payload.discount_value,
        applicableOn: "All Plans",
        validity: validityLabel,
        startDate: createdData.valid_from || validFromIso,
        endDate: createdData.valid_till || validTillIso,
        usageCurrent: createdData.usage_count ?? cleanUsageCount,
        usageMax: createdData.max_usage_global ?? cleanMaxUsage,
        status: (createdData.status as CouponItem["status"]) || (enabled ? "Active" : "Expired"),
      };

      setCreatedSuccessCoupon(newCouponItem);
      setIsSuccessModalOpen(true);
      addToast("Coupon created successfully!", "success");
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Failed to create coupon. Please try again.";
      setApiError(errMsg);
      addToast(errMsg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full text-slate-100 font-sans antialiased space-y-6">
      {/* 1. Top Header with Back Button */}
      <div className="flex items-center space-x-3.5">
        <button
          type="button"
          onClick={onCancel}
          className="w-9 h-9 rounded-xl bg-[#0A1220] border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title="Go back to Coupons list"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight">
            Create Custom Coupon
          </h1>
          <p className="text-xs text-slate-400 mt-0.5 font-normal">
            Set the coupon details, discount rules and usage limits for your customers.
          </p>
        </div>
      </div>

      {/* API Error Notification */}
      {apiError && (
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs animate-in fade-in">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setApiError(null)}
            className="text-rose-400 hover:text-rose-200 p-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Main Form */}
        <div className="lg:col-span-8 rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 sm:p-6 shadow-xl space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Row 1: Coupon Code + Enabled Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-7">
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Coupon Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. WELCOME10NOV26"
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div className="sm:col-span-5 flex flex-col justify-end pt-1 sm:pt-0">
                <span className="text-xs font-medium text-slate-400 mb-1.5">Enabled</span>
                <div className="flex items-center space-x-2.5">
                  <button
                    type="button"
                    onClick={() => setEnabled((prev) => !prev)}
                    className={`w-10 h-5.5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                      enabled ? "bg-[#2F80ED]" : "bg-slate-700"
                    }`}
                  >
                    <div
                      className={`bg-white w-4.5 h-4.5 rounded-full shadow-md transform transition-transform ${
                        enabled ? "translate-x-4.5" : "translate-x-0"
                      }`}
                    />
                  </button>
                  <span className="text-xs text-slate-400">
                    Make this coupon active for customers.
                  </span>
                </div>
              </div>
            </div>

            {/* Row 2: Coupon Description */}
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">
                Coupon Description <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <textarea
                  rows={3}
                  maxLength={200}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Get 10% off on orders above ₹1,000. Maximum discount of ₹500. Valid for a limited time."
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 resize-none transition-colors leading-relaxed"
                />
                <div className="absolute right-3 bottom-2.5 text-[10px] text-slate-500 font-medium">
                  {description.length} / 200
                </div>
              </div>
            </div>

            {/* Row 3: Discount Type, Discount, Maximum Discount Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              {/* Discount Type */}
              <div className="sm:col-span-5">
                <label className="text-xs font-medium text-slate-300 block mb-2">
                  Discount Type <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center space-x-4 pt-1">
                  <label className="flex items-center space-x-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="radio"
                      name="discountType"
                      value="percentage"
                      checked={discountType === "percentage"}
                      onChange={() => setDiscountType("percentage")}
                      className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 focus:ring-0 accent-blue-600 cursor-pointer"
                    />
                    <span>Percentage</span>
                  </label>
                  <label className="flex items-center space-x-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="radio"
                      name="discountType"
                      value="amount"
                      checked={discountType === "amount"}
                      onChange={() => setDiscountType("amount")}
                      className="w-4 h-4 text-blue-600 bg-slate-900 border-slate-700 focus:ring-0 accent-blue-600 cursor-pointer"
                    />
                    <span>Amount</span>
                  </label>
                </div>
              </div>

              {/* Discount Value */}
              <div className="sm:col-span-3">
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Discount <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl pl-3.5 pr-8 py-2 text-xs text-white outline-none focus:border-blue-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">
                    {discountType === "percentage" ? "%" : "₹"}
                  </span>
                </div>
              </div>

              {/* Maximum Discount Amount */}
              <div className="sm:col-span-4">
                <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                  <span>Maximum Discount Amount</span>
                  <Info className="w-3.5 h-3.5 text-slate-500" />
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">
                    ₹
                  </span>
                  <input
                    type="text"
                    value={maxDiscountAmount}
                    onChange={(e) => setMaxDiscountAmount(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl pl-7 pr-3.5 py-2 text-xs text-white outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Row 4: Apply Discount On */}
            <div>
              <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                <span>Apply Discount On</span>
                <span className="text-rose-500">*</span>
                <Info className="w-3.5 h-3.5 text-slate-500" />
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative w-full sm:w-60">
                  <select
                    value={applyDiscountOn}
                    onChange={(e) => setApplyDiscountOn(e.target.value)}
                    className="w-full appearance-none bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2 pr-9 text-xs text-white outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="Grand Total">Grand Total</option>
                    <option value="Net Total">Net Total</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <span className="text-[11px] text-slate-400">
                  Grand Total = final amount including taxes/charges.
                </span>
              </div>
            </div>

            {/* Row 5: Section Divider: Order Conditions */}
            <div className="pt-2 border-t border-slate-800/80 space-y-3.5">
              <div className="flex items-center space-x-2 text-blue-400">
                <ShoppingCart className="w-4 h-4" />
                <h3 className="text-sm font-semibold text-white">Order Conditions</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Minimum Order Amount</span>
                    <Info className="w-3.5 h-3.5 text-slate-500" />
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">
                      ₹
                    </span>
                    <input
                      type="text"
                      value={minOrderAmount}
                      onChange={(e) => setMinOrderAmount(e.target.value)}
                      className="w-full bg-[#050B16] border border-slate-800 rounded-xl pl-7 pr-3.5 py-2 text-xs text-white outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Minimum Quantity</span>
                    <Info className="w-3.5 h-3.5 text-slate-500" />
                  </label>
                  <input
                    type="number"
                    value={minQuantity}
                    onChange={(e) => setMinQuantity(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Maximum Quantity</span>
                    <Info className="w-3.5 h-3.5 text-slate-500" />
                  </label>
                  <input
                    type="number"
                    value={maxQuantity}
                    onChange={(e) => setMaxQuantity(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Row 6: Section Divider: User / Customer Conditions */}
            <div className="pt-2 border-t border-slate-800/80 space-y-4">
              <div className="flex items-center space-x-2 text-blue-400">
                <Users className="w-4 h-4" />
                <h3 className="text-sm font-semibold text-white">
                  User / Customer Conditions
                </h3>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Applicable Customer Group <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={customerGroup}
                    onChange={(e) => setCustomerGroup(e.target.value)}
                    className="w-full appearance-none bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2 pr-9 text-xs text-white outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="All Customer Groups">All Customer Groups</option>
                    <option value="New Customers Only">New Customers Only</option>
                    <option value="VIP / Enterprise">VIP / Enterprise</option>
                    <option value="Existing Subscribers">Existing Subscribers</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Validity Dates with Interactive Calendar Pickers */}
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

              {/* Usage Limits */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Max Usage (Global)</span>
                    <span className="text-rose-500">*</span>
                    <Info className="w-3.5 h-3.5 text-slate-500" />
                  </label>
                  <input
                    type="number"
                    value={maxUsageGlobal}
                    onChange={(e) => setMaxUsageGlobal(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Usage Count</span>
                    <Info className="w-3.5 h-3.5 text-slate-500" />
                  </label>
                  <input
                    type="number"
                    value={usageCount}
                    onChange={(e) => setUsageCount(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="flex items-center space-x-1 text-xs font-medium text-slate-300 mb-1.5">
                    <span>Per User Limit</span>
                    <Info className="w-3.5 h-3.5 text-slate-500" />
                  </label>
                  <input
                    type="number"
                    value={perUserLimit}
                    onChange={(e) => setPerUserLimit(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-800/80">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onCancel}
                className="px-4 py-2 rounded-xl text-slate-300 hover:text-white bg-[#0F1623] hover:bg-slate-800/80 border border-slate-800 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white text-xs font-semibold shadow-md shadow-blue-500/25 transition-all cursor-pointer flex items-center space-x-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Creating Coupon...</span>
                  </>
                ) : (
                  <span>Create Coupon</span>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: Coupon Summary & Field Guide */}
        <div className="lg:col-span-4 space-y-5">
          {/* 1. Coupon Summary Card */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-3.5 shadow-xl">
            <div>
              <div className="flex items-center space-x-2 text-blue-400">
                <Tag className="w-4 h-4" />
                <h3 className="text-sm font-bold text-white tracking-tight">
                  Coupon Summary
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Here&apos;s how this coupon will work for your customers.
              </p>
            </div>

            {/* Preview Box */}
            <div className="rounded-xl bg-[#060C18] border border-slate-800/90 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-blue-400">
                  {code || "COUPONCODE"}
                </span>
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/60 text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>{enabled ? "Active" : "Inactive"}</span>
                </span>
              </div>

              <div className="flex items-end justify-between pt-1">
                <div>
                  <div className="text-xl font-extrabold text-white">
                    {discountType === "percentage"
                      ? `${discountValue || 0}% OFF`
                      : `₹${discountValue || 0} OFF`}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    On orders above ₹{minOrderAmount || "0"}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Max Discount</div>
                  <div className="text-xl font-extrabold text-white mt-0.5">
                    ₹{maxDiscountAmount || "0"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Field Guide Card */}
          <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-5 space-y-4 shadow-xl">
            <div>
              <div className="flex items-center space-x-2 text-blue-400">
                <BookOpen className="w-4 h-4" />
                <h3 className="text-sm font-bold text-white tracking-tight">
                  Field Guide
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Quick reference for each field.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-start space-x-2.5">
                <Tag className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">Coupon Code</div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    Unique code customers enter to get the discount.
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <Percent className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">
                    Discount Type & Discount
                  </div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    Choose Percentage (e.g., 10%) or Amount (e.g., ₹500).
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <Layers className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">Apply Discount On</div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    Select Net Total (before taxes) or Grand Total (including taxes).
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <ShoppingCart className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">
                    Minimum Order Amount
                  </div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    Minimum order value to use the coupon.
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <Users className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">
                    Applicable Customer Group
                  </div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    Limit the coupon to a selected customer group.
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <Calendar className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">
                    Validity (From – Till)
                  </div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    The period during which the coupon can be used.
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <InfinityIcon className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">
                    Max Usage (Global)
                  </div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    Total number of times the coupon can be used by all customers.
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <User className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-200">Per User Limit</div>
                  <div className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    Maximum number of times one customer can use the coupon.
                  </div>
                </div>
              </div>
            </div>

            {/* Example Callout Box */}
            <div className="rounded-xl bg-[#0B152A] border border-blue-500/30 p-3.5 space-y-1">
              <div className="flex items-center space-x-1.5 text-blue-300">
                <Lightbulb className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-xs font-bold">Example</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-normal">
                <strong className="text-white font-semibold">
                  {code || "WELCOME10NOV26"}
                </strong>{" "}
                gives {discountType === "percentage" ? `${discountValue || 10}%` : `₹${discountValue || 500}`} off on orders above ₹{minOrderAmount || "1,000"}, with a maximum discount of ₹{maxDiscountAmount || "500"}, usable once per customer.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. SUCCESS MODAL POPUP (Populated from API 201 response) */}
      {isSuccessModalOpen && (createdSuccessCoupon || createdSuccessResponse) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Dark backdrop */}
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

            {/* Illustration Image: coupon.png */}
            <div className="relative flex justify-center items-center pt-2">
              <div className="absolute w-36 h-36 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/coupon.png"
                alt="Coupon Created"
                className="relative h-28 sm:h-32 w-auto object-contain drop-shadow-[0_8px_16px_rgba(47,128,237,0.25)] select-none"
              />
            </div>

            {/* Title & Subtitle */}
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-3">
              Coupon Created Successfully!
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-400 mt-2 leading-relaxed max-w-xs mx-auto">
              {createdSuccessResponse?.message ||
                "Your coupon code has been created and is ready to be shared with customers."}
            </p>

            {/* Coupon Card */}
            <div className="rounded-2xl bg-[#0D121D] border border-[#1E293B] p-4 space-y-3.5 my-5 text-left shadow-inner">
              {/* Code row */}
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  COUPON CODE
                </div>
                <div className="rounded-xl bg-[#101928] border border-blue-900/40 px-3.5 py-2.5 flex items-center justify-between mt-1.5">
                  <span className="font-bold text-blue-400 text-sm tracking-wide">
                    {createdSuccessResponse?.coupon_code || createdSuccessCoupon?.code}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyCode(
                        createdSuccessResponse?.coupon_code || createdSuccessCoupon?.code || ""
                      )
                    }
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer p-0.5"
                    title="Copy code"
                  >
                    {isCodeCopied ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Discount row */}
              <div className="flex items-center justify-between text-xs pt-1">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Tag className="w-3.5 h-3.5" />
                  <span>Discount</span>
                </div>
                <span className="font-bold text-white">
                  {createdSuccessResponse?.discount_label || createdSuccessCoupon?.discount}
                </span>
              </div>

              {/* Validity row */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Validity</span>
                </div>
                <span className="text-slate-300 font-medium text-[11px]">
                  {createdSuccessResponse?.validity_label || createdSuccessCoupon?.validity}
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
                  <span>
                    {createdSuccessResponse?.status || createdSuccessCoupon?.status || "Active"}
                  </span>
                </span>
              </div>

              {/* Share Link row (if returned by API) */}
              {createdSuccessResponse?.share_link && (
                <div className="pt-2 border-t border-slate-800/80">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    SHARE LINK
                  </div>
                  <div className="rounded-xl bg-[#101928] border border-slate-800 px-3 py-2 flex items-center justify-between">
                    <span className="text-[11px] text-slate-300 truncate max-w-[260px]">
                      {createdSuccessResponse.share_link}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(createdSuccessResponse.share_link)}
                      className="text-slate-400 hover:text-white transition-colors cursor-pointer p-0.5 shrink-0"
                      title="Copy share link"
                    >
                      {isLinkCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleViewDetails}
                className="w-full py-3 px-4 rounded-xl bg-[#1778FF] hover:bg-blue-600 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/20 flex items-center justify-center space-x-2 transition-all cursor-pointer"
              >
                <span>View Coupon Details</span>
                <ArrowRight className="w-4 h-4 text-white" />
              </button>

              <button
                type="button"
                onClick={handleCompleteSuccess}
                className="w-full py-3 px-4 rounded-xl bg-[#0F1622] hover:bg-slate-800/60 border border-[#1E293B] text-slate-200 font-medium text-xs sm:text-sm transition-all cursor-pointer text-center"
              >
                Go to Coupon List
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
