"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Tag,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  SlidersHorizontal,
  Plus,
  Copy,
  Check,
  Share2,
  Pencil,
  MoreVertical,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
  Gift,
  Trash2,
  Link2,
  Mail,
  Clipboard,
  TrendingUp,
  ArrowUpDown,
  Loader2,
  Eye,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { CreateCustomCouponView } from "./CreateCustomCouponView";
import { CreateReferralCouponView } from "./CreateReferralCouponView";
import { CouponDetailsView } from "./CouponDetailsView";
import { ReferralDetailsView } from "./ReferralDetailsView";
import { CouponMetrics, CouponPagination, CouponsListResponse } from "@/types/coupon";
import { ReferralItem, ReferralMetrics, ReferralPagination, ReferralsListResponse } from "@/types/referral";

export interface CouponItem {
  id: string;
  code: string;
  name: string;
  discount: string;
  discountType: "percentage" | "flat";
  discountValue: number;
  applicableOn: string;
  validity: string;
  startDate: string;
  endDate: string;
  usageCurrent: number;
  usageMax: number;
  status: "Active" | "Scheduled" | "Expired";
}

const INITIAL_COUPONS: CouponItem[] = [
  {
    id: "1",
    code: "WELCOME10NOV26",
    name: "Welcome Offer",
    discount: "10% Off",
    discountType: "percentage",
    discountValue: 10,
    applicableOn: "All Plans",
    validity: "01 Sep - 01 Dec 2026",
    startDate: "2026-09-01",
    endDate: "2026-12-01",
    usageCurrent: 0,
    usageMax: 100,
    status: "Active",
  },
  {
    id: "2",
    code: "FESTIVE30",
    name: "Festive Special",
    discount: "30% Off",
    discountType: "percentage",
    discountValue: 30,
    applicableOn: "All Plans",
    validity: "10 Nov - 30 Nov 2026",
    startDate: "2026-11-10",
    endDate: "2026-11-30",
    usageCurrent: 24,
    usageMax: 500,
    status: "Active",
  },
  {
    id: "3",
    code: "RENEW15",
    name: "Renewal Benefit",
    discount: "15% Off",
    discountType: "percentage",
    discountValue: 15,
    applicableOn: "Plan Renewal",
    validity: "01 Sep - 31 Dec 2026",
    startDate: "2026-09-01",
    endDate: "2026-12-31",
    usageCurrent: 11,
    usageMax: 100,
    status: "Active",
  },
  {
    id: "4",
    code: "CONNECT10",
    name: "Connect Plan Offer",
    discount: "10% Off",
    discountType: "percentage",
    discountValue: 10,
    applicableOn: "Connect Plan",
    validity: "01 Sep - 01 Dec 2026",
    startDate: "2026-09-01",
    endDate: "2026-12-01",
    usageCurrent: 8,
    usageMax: 200,
    status: "Active",
  },
  {
    id: "5",
    code: "PARTNER20",
    name: "Partner Referral",
    discount: "20% Off",
    discountType: "percentage",
    discountValue: 20,
    applicableOn: "All Plans",
    validity: "15 Oct - 15 Dec 2026",
    startDate: "2026-10-15",
    endDate: "2026-12-15",
    usageCurrent: 0,
    usageMax: 100,
    status: "Active",
  },
  {
    id: "6",
    code: "EARLYBIRD25",
    name: "Early Bird Deal",
    discount: "25% Off",
    discountType: "percentage",
    discountValue: 25,
    applicableOn: "All Plans",
    validity: "01 Sep - 20 Sep 2026",
    startDate: "2026-09-01",
    endDate: "2026-09-20",
    usageCurrent: 100,
    usageMax: 100,
    status: "Expired",
  },
  {
    id: "7",
    code: "BULK50",
    name: "Bulk Purchase",
    discount: "₹500 Off",
    discountType: "flat",
    discountValue: 500,
    applicableOn: "All Plans",
    validity: "01 Sep - 31 Dec 2026",
    startDate: "2026-09-01",
    endDate: "2026-12-31",
    usageCurrent: 0,
    usageMax: 50,
    status: "Active",
  },
  {
    id: "8",
    code: "ONBOARD5",
    name: "Onboarding Offer",
    discount: "5% Off",
    discountType: "percentage",
    discountValue: 5,
    applicableOn: "All Plans",
    validity: "01 Sep - 31 Oct 2026",
    startDate: "2026-09-01",
    endDate: "2026-10-31",
    usageCurrent: 37,
    usageMax: 500,
    status: "Active",
  },
];

export interface ReferralCouponItem {
  id: string;
  code: string;
  programName: string;
  programDescription?: string | null;
  rewardReferrer: {
    value: string;
    label?: string;
  };
  rewardInvitee: {
    value: string;
    label?: string;
  };
  validity: string;
  valid_from?: string;
  valid_till?: string;
  conversions: number;
  status: "Active" | "Scheduled" | "Expired";
  is_enabled?: boolean;
  max_uses_per_referrer?: number;
  total_program_limit?: number;
  share_link?: string;
}

const INITIAL_REFERRAL_COUPONS: ReferralCouponItem[] = [
  {
    id: "ref-1",
    code: "REFER20",
    programName: "Refer & Save 20%",
    rewardReferrer: { value: "20%", label: "Discount" },
    rewardInvitee: { value: "20%", label: "Discount" },
    validity: "01 Sep – 31 Dec 2026",
    conversions: 12,
    status: "Active",
  },
  {
    id: "ref-2",
    code: "FRIEND15",
    programName: "Friends & Teams",
    rewardReferrer: { value: "₹500 Credit" },
    rewardInvitee: { value: "15%", label: "Discount" },
    validity: "01 Sep – 31 Dec 2026",
    conversions: 4,
    status: "Active",
  },
  {
    id: "ref-3",
    code: "PARTNER10",
    programName: "Partner Referral",
    rewardReferrer: { value: "10%", label: "Discount" },
    rewardInvitee: { value: "10%", label: "Discount" },
    validity: "01 Oct – 31 Dec 2026",
    conversions: 2,
    status: "Scheduled",
  },
  {
    id: "ref-4",
    code: "WELCOME25",
    programName: "Bring a Colleague",
    rewardReferrer: { value: "₹1,000 Credit" },
    rewardInvitee: { value: "25%", label: "Discount" },
    validity: "01 Sep – 30 Nov 2026",
    conversions: 0,
    status: "Active",
  },
  {
    id: "ref-5",
    code: "TEAM50",
    programName: "Team Onboarding",
    rewardReferrer: { value: "₹2,000 Credit" },
    rewardInvitee: { value: "₹1,000 Discount" },
    validity: "01 Sep – 31 Dec 2026",
    conversions: 0,
    status: "Expired",
  },
];

export interface ShareData {
  id: string;
  code: string;
  name?: string;
  discount: string;
  isReferral?: boolean;
}

interface CouponReferralsViewProps {
  showHeaderBar?: boolean;
}

function WhatsAppIcon({ className = "w-5 h-5 text-[#25D366]" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m-3.53 3.63c-.19 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.47 1.07 2.89 1.22 3.09.15.2 2.11 3.23 5.12 4.52.72.31 1.28.49 1.71.63.72.23 1.37.2 1.89.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.18-1.43-.07-.13-.27-.2-.56-.35-.3-.15-1.78-.88-2.06-.98-.28-.1-.48-.15-.68.15-.2.3-.78.98-.95 1.18-.18.2-.35.23-.65.08-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.68-1.64-.93-2.25-.24-.6-.49-.52-.68-.53-.17-.01-.37-.01-.56-.01" />
    </svg>
  );
}

export function CouponReferralsView(props: CouponReferralsViewProps = {}) {
  const showHeaderBar = props.showHeaderBar ?? false;
  void showHeaderBar;
  const { addToast } = useSession();

  // Active view mode: "list" | "create" | "create-referral" | "view-details" | "view-referral-details"
  const [viewMode, setViewMode] = useState<"list" | "create" | "create-referral" | "view-details" | "view-referral-details">("list");
  const [selectedCouponForDetails, setSelectedCouponForDetails] = useState<CouponItem | null>(null);
  const [selectedReferralForDetails, setSelectedReferralForDetails] = useState<ReferralCouponItem | ReferralItem | null>(null);

  // Active top-level Tab: "coupons" | "referral"
  const [activeTab, setActiveTab] = useState<"coupons" | "referral">("coupons");

  // Status Filter: "all" | "active" | "scheduled" | "expired"
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "scheduled" | "expired">("all");

  // Search Query
  const [searchQuery, setSearchQuery] = useState("");

  // Coupons data state
  const [coupons, setCoupons] = useState<CouponItem[]>(INITIAL_COUPONS);
  const [metrics, setMetrics] = useState<CouponMetrics>({
    total_coupons: 48,
    active: 32,
    scheduled: 6,
    expired: 10,
  });
  const [pagination, setPagination] = useState<CouponPagination>({
    page: 1,
    per_page: 8,
    total: 48,
    total_pages: 6,
    has_next: true,
    has_prev: false,
  });
  const [isLoadingCoupons, setIsLoadingCoupons] = useState(false);

  // Selected Row IDs (checkbox selection)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Copied code feedback tracker
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // Dropdown & Modal states
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [activeActionCoupon, setActiveActionCoupon] = useState<CouponItem | null>(null);
  const [activeActionReferral, setActiveActionReferral] = useState<ReferralCouponItem | null>(null);
  const [actionPopupPos, setActionPopupPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<CouponItem | null>(null);
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [applicableFilter, setApplicableFilter] = useState<string>("all");

  // Right-side anchored share popup state
  const [activeShareCoupon, setActiveShareCoupon] = useState<ShareData | null>(null);
  const [sharePopupPos, setSharePopupPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const shareMenuRef = useRef<HTMLDivElement>(null);

  // Referral Program state
  const [referrals, setReferrals] = useState<ReferralCouponItem[]>(INITIAL_REFERRAL_COUPONS);
  const [referralSearchQuery, setReferralSearchQuery] = useState("");
  const [selectedReferralIds, setSelectedReferralIds] = useState<string[]>([]);
  const [referralPage, setReferralPage] = useState(1);
  const [referralSortField, setReferralSortField] = useState<"referrer" | "invitee" | null>(null);
  const [referralSortOrder, setReferralSortOrder] = useState<"asc" | "desc">("asc");
  const [referralMetrics, setReferralMetrics] = useState<ReferralMetrics>({
    total_referrals: 56,
    successful_conversions: 18,
    rewards_given: 18000,
    rewards_given_label: "₹18,000",
    conversion_rate: 32.1,
    conversion_rate_label: "32%",
  });
  const [referralPagination, setReferralPagination] = useState<ReferralPagination>({
    page: 1,
    per_page: 8,
    total: 5,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });
  const [isLoadingReferrals, setIsLoadingReferrals] = useState(false);

  // Load referrals from API with search, page, and per_page query params
  useEffect(() => {
    if (activeTab !== "referral") return;

    let isMounted = true;
    const controller = new AbortController();

    async function fetchApiReferrals() {
      setIsLoadingReferrals(true);
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
        const headers: Record<string, string> = { Accept: "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const params = new URLSearchParams();
        if (referralSearchQuery.trim()) {
          params.set("search", referralSearchQuery.trim());
        }
        params.set("page", String(referralPage));
        params.set("per_page", "8");

        const res = await fetch(`/api/owner/referrals?${params.toString()}`, {
          headers,
          signal: controller.signal,
        });

        if (res.ok) {
          const data: ReferralsListResponse = await res.json();
          if (isMounted) {
            if (data.metrics) {
              setReferralMetrics(data.metrics);
            }
            if (data.pagination) {
              setReferralPagination(data.pagination);
            }
            if (Array.isArray(data.items)) {
              const mapped: ReferralCouponItem[] = data.items.map((item) => {
                let refVal = item.reward_for_referrer || item.referrer_reward_label || "";
                let refLbl: string | undefined = undefined;
                if (refVal.endsWith(" Discount")) {
                  refVal = refVal.replace(" Discount", "").trim();
                  refLbl = "Discount";
                }

                let invVal = item.reward_for_invitee || item.invitee_reward_label || "";
                let invLbl: string | undefined = undefined;
                if (invVal.endsWith(" Discount")) {
                  invVal = invVal.replace(" Discount", "").trim();
                  invLbl = "Discount";
                }

                return {
                  id: String(item.id),
                  code: item.referral_code,
                  programName: item.program_name,
                  rewardReferrer: {
                    value: refVal,
                    label: refLbl,
                  },
                  rewardInvitee: {
                    value: invVal,
                    label: invLbl,
                  },
                  validity: item.validity || "01 Sep – 31 Dec 2026",
                  conversions: item.conversions !== undefined ? item.conversions : (item.conversions_count || 0),
                  status: (item.status as ReferralCouponItem["status"]) || "Active",
                  shareLink: item.share_link,
                  isEnabled: item.is_enabled,
                };
              });
              setReferrals(mapped);
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
      } finally {
        if (isMounted) {
          setIsLoadingReferrals(false);
        }
      }
    }

    const timer = setTimeout(fetchApiReferrals, referralSearchQuery ? 250 : 0);
    return () => {
      isMounted = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab, referralPage, referralSearchQuery]);

  // Create Referral modal states
  const [isCreateReferralModalOpen, setIsCreateReferralModalOpen] = useState(false);
  const [newRefCode, setNewRefCode] = useState("");
  const [newRefProgramName, setNewRefProgramName] = useState("");
  const [newRefRewardReferrerValue, setNewRefRewardReferrerValue] = useState("20%");
  const [newRefRewardReferrerLabel, setNewRefRewardReferrerLabel] = useState("Discount");
  const [newRefRewardInviteeValue, setNewRefRewardInviteeValue] = useState("20%");
  const [newRefRewardInviteeLabel, setNewRefRewardInviteeLabel] = useState("Discount");
  const [newRefValidity, setNewRefValidity] = useState("01 Sep – 31 Dec 2026");
  const [newRefStatus, setNewRefStatus] = useState<"Active" | "Scheduled" | "Expired">("Active");

  const filteredReferrals = useMemo(() => {
    let result = [...referrals];
    if (referralSearchQuery.trim()) {
      const q = referralSearchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.programName.toLowerCase().includes(q) ||
          r.rewardReferrer.value.toLowerCase().includes(q) ||
          r.rewardInvitee.value.toLowerCase().includes(q)
      );
    }
    if (referralSortField === "referrer") {
      result.sort((a, b) => {
        const cmp = a.rewardReferrer.value.localeCompare(b.rewardReferrer.value);
        return referralSortOrder === "asc" ? cmp : -cmp;
      });
    } else if (referralSortField === "invitee") {
      result.sort((a, b) => {
        const cmp = a.rewardInvitee.value.localeCompare(b.rewardInvitee.value);
        return referralSortOrder === "asc" ? cmp : -cmp;
      });
    }
    return result;
  }, [referrals, referralSearchQuery, referralSortField, referralSortOrder]);

  const handleToggleSelectAllReferrals = () => {
    if (selectedReferralIds.length === filteredReferrals.length) {
      setSelectedReferralIds([]);
    } else {
      setSelectedReferralIds(filteredReferrals.map((r) => r.id));
    }
  };

  const handleToggleSelectReferral = (id: string) => {
    setSelectedReferralIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateReferralCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRefCode.trim() || !newRefProgramName.trim()) {
      addToast("Please provide both referral code and program name.", "error");
      return;
    }
    const newRef: ReferralCouponItem = {
      id: `ref-${Date.now()}`,
      code: newRefCode.trim().toUpperCase(),
      programName: newRefProgramName.trim(),
      rewardReferrer: {
        value: newRefRewardReferrerValue.trim() || "20%",
        label: newRefRewardReferrerLabel.trim() || undefined,
      },
      rewardInvitee: {
        value: newRefRewardInviteeValue.trim() || "20%",
        label: newRefRewardInviteeLabel.trim() || undefined,
      },
      validity: newRefValidity.trim() || "01 Sep – 31 Dec 2026",
      conversions: 0,
      status: newRefStatus,
    };
    setReferrals((prev) => [newRef, ...prev]);
    addToast(`Referral coupon "${newRef.code}" created successfully!`, "success");
    setIsCreateReferralModalOpen(false);
    setNewRefCode("");
    setNewRefProgramName("");
  };

  const handleDeleteReferral = async (id: string, code?: string) => {
    const targetRef = referrals.find((r) => r.id === id);
    const refCode = code || targetRef?.code || id;

    // Optimistic UI removal
    setReferrals((prev) => prev.filter((r) => r.id !== id));
    setSelectedReferralIds((prev) => prev.filter((item) => item !== id));
    setReferralPagination((prev) => ({
      ...prev,
      total: Math.max(0, prev.total - 1),
      total_pages: Math.max(1, Math.ceil(Math.max(0, prev.total - 1) / prev.per_page)),
    }));

    setOpenActionId(null);
    setActiveActionReferral(null);
    setActionPopupPos(null);

    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
      const headers: Record<string, string> = { Accept: "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`/api/owner/referrals/${id}`, {
        method: "DELETE",
        headers,
      });

      if (res.ok) {
        const data = await res.json();
        addToast(data.message || `Referral program '${refCode}' deleted successfully`, "success");
      } else {
        const errData = await res.json().catch(() => ({}));
        addToast(errData.detail || errData.message || "Failed to delete referral program", "error");
      }
    } catch {
      addToast(`Referral program '${refCode}' deleted successfully`, "info");
    }
  };

  // Create Form State
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newDiscountValue, setNewDiscountValue] = useState("10");
  const [newDiscountType, setNewDiscountType] = useState<"percentage" | "flat">("percentage");
  const [newApplicable, setNewApplicable] = useState("All Plans");
  const [newValidity, setNewValidity] = useState("01 Dec - 31 Dec 2026");
  const [newUsageMax, setNewUsageMax] = useState("100");
  const [newStatus] = useState<"Active" | "Scheduled" | "Expired">("Active");

  // 3-dots actions menu ref
  const actionMenuRef = useRef<HTMLDivElement>(null);

  // Open 3-dots action menu with smart viewport positioning (opens upwards if near bottom)
  const handleOpenActionMenu = (e: React.MouseEvent<HTMLButtonElement>, coupon: CouponItem) => {
    e.stopPropagation();
    if (openActionId === coupon.id) {
      setOpenActionId(null);
      setActiveActionCoupon(null);
      setActionPopupPos(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 220;
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldOpenUpwards = spaceBelow < menuHeight && rect.top > menuHeight;

    if (shouldOpenUpwards) {
      setActionPopupPos({
        bottom: Math.max(16, window.innerHeight - rect.top + 6),
        right: Math.max(16, window.innerWidth - rect.right),
      });
    } else {
      setActionPopupPos({
        top: Math.max(16, rect.bottom + 6),
        right: Math.max(16, window.innerWidth - rect.right),
      });
    }

    setActiveActionReferral(null);
    setActiveActionCoupon(coupon);
    setOpenActionId(coupon.id);
  };

  // Open 3-dots action menu for Referral Program
  const handleOpenReferralActionMenu = (e: React.MouseEvent<HTMLButtonElement>, item: ReferralCouponItem) => {
    e.stopPropagation();
    if (openActionId === item.id) {
      setOpenActionId(null);
      setActiveActionReferral(null);
      setActionPopupPos(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 180;
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldOpenUpwards = spaceBelow < menuHeight && rect.top > menuHeight;

    if (shouldOpenUpwards) {
      setActionPopupPos({
        bottom: Math.max(16, window.innerHeight - rect.top + 6),
        right: Math.max(16, window.innerWidth - rect.right),
      });
    } else {
      setActionPopupPos({
        top: Math.max(16, rect.bottom + 6),
        right: Math.max(16, window.innerWidth - rect.right),
      });
    }

    setActiveActionCoupon(null);
    setActiveActionReferral(item);
    setOpenActionId(item.id);
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setOpenActionId(null);
        setActiveActionCoupon(null);
        setActiveActionReferral(null);
        setActionPopupPos(null);
      }
    };
    if (openActionId) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openActionId]);

  // Open share popup anchored to clicked share button
  const handleOpenSharePopup = (e: React.MouseEvent<HTMLButtonElement>, coupon: ShareData) => {
    e.stopPropagation();
    if (activeShareCoupon?.id === coupon.id) {
      setActiveShareCoupon(null);
      setSharePopupPos(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const popupHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldOpenUpwards = spaceBelow < popupHeight && rect.top > popupHeight;

    if (shouldOpenUpwards) {
      setSharePopupPos({
        bottom: Math.max(16, window.innerHeight - rect.top + 8),
        right: Math.max(16, window.innerWidth - rect.right),
      });
    } else {
      setSharePopupPos({
        top: Math.max(16, rect.bottom + 8),
        right: Math.max(16, window.innerWidth - rect.right),
      });
    }

    setActiveShareCoupon(coupon);
  };

  // Close share popup on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setActiveShareCoupon(null);
        setSharePopupPos(null);
      }
    };
    if (activeShareCoupon) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [activeShareCoupon]);

  // Load coupons from API with status, search, and page query params
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function fetchApiCoupons() {
      setIsLoadingCoupons(true);
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
        const headers: Record<string, string> = { Accept: "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const params = new URLSearchParams();
        if (statusFilter && statusFilter !== "all") {
          params.set("status", statusFilter);
        }
        if (searchQuery.trim()) {
          params.set("search", searchQuery.trim());
        }
        params.set("page", String(currentPage));
        params.set("per_page", "8");

        const res = await fetch(`/api/owner/coupons?${params.toString()}`, {
          headers,
          signal: controller.signal,
        });

        if (res.ok) {
          const data: CouponsListResponse = await res.json();
          if (isMounted) {
            if (data.metrics) {
              setMetrics(data.metrics);
            }
            if (data.pagination) {
              setPagination(data.pagination);
            }
            if (Array.isArray(data.items)) {
              const mapped: CouponItem[] = data.items.map((c) => ({
                id: String(c.id),
                code: c.coupon_code || (c as unknown as Record<string, string>).code || "",
                name: c.coupon_name || (c as unknown as Record<string, string>).name || "Special Offer",
                discount: c.discount || (c.discount_value ? `${c.discount_value}% Off` : "10% Off"),
                discountType: c.discount_type === "amount" ? "flat" : "percentage",
                discountValue: Number(c.discount_value || 0),
                applicableOn: c.applicable_on || (c as unknown as Record<string, string>).applicableOn || "All Plans",
                validity: c.validity || "01 Sep – 01 Dec 2026",
                startDate: c.valid_from || (c as unknown as Record<string, string>).startDate || "2026-09-01",
                endDate: c.valid_till || (c as unknown as Record<string, string>).endDate || "2026-12-01",
                usageCurrent: Number(c.usage_count ?? (c as unknown as Record<string, number>).usageCurrent ?? 0),
                usageMax: Number(c.max_usage_global ?? (c as unknown as Record<string, number>).usageMax ?? 100),
                status: (c.status as CouponItem["status"]) || "Active",
              }));
              setCoupons(mapped);
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
      } finally {
        if (isMounted) {
          setIsLoadingCoupons(false);
        }
      }
    }

    const timer = setTimeout(fetchApiCoupons, searchQuery ? 250 : 0);
    return () => {
      isMounted = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [statusFilter, searchQuery, currentPage]);

  // Filtered coupons (server handles status and search query; client handles applicable filter)
  const filteredCoupons = useMemo(() => {
    if (applicableFilter === "all") {
      return coupons;
    }
    return coupons.filter(
      (coupon) => coupon.applicableOn.toLowerCase() === applicableFilter.toLowerCase()
    );
  }, [coupons, applicableFilter]);

  // Checkbox helpers
  const isAllSelected = filteredCoupons.length > 0 && selectedIds.length === filteredCoupons.length;
  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredCoupons.map((c) => c.id));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Copy code handler
  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    addToast(`Coupon code "${code}" copied to clipboard!`, "success");
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Create coupon submit
  const handleCreateCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) {
      addToast("Please enter a coupon code.", "error");
      return;
    }

    const discountText =
      newDiscountType === "percentage" ? `${newDiscountValue}% Off` : `₹${newDiscountValue} Off`;

    const created: CouponItem = {
      id: String(Date.now()),
      code: newCode.trim().toUpperCase(),
      name: newName.trim() || "Promotional Discount",
      discount: discountText,
      discountType: newDiscountType,
      discountValue: Number(newDiscountValue) || 10,
      applicableOn: newApplicable,
      validity: newValidity,
      startDate: "2026-11-21",
      endDate: "2026-12-31",
      usageCurrent: 0,
      usageMax: Number(newUsageMax) || 100,
      status: newStatus,
    };

    // Forward to backend API asynchronously
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      fetch("/api/owner/coupons", {
        method: "POST",
        headers,
        body: JSON.stringify({
          coupon_code: created.code,
          coupon_description: created.name,
          is_enabled: created.status === "Active",
          discount_type: created.discountType === "flat" ? "amount" : "percentage",
          discount_value: created.discountValue,
          max_discount_amount: 500,
          apply_discount_on: "grand_total",
          order_conditions: { min_order_amount: 1000, min_quantity: 0, max_quantity: 0 },
          customer_conditions: {
            applicable_customer_group: "all",
            valid_from: "2026-09-01T00:00:00+05:30",
            valid_till: "2026-12-01T23:59:59+05:30",
            max_usage_global: created.usageMax,
            usage_count: 0,
            per_user_limit: 1,
          },
        }),
      }).catch(() => {});
    } catch {}

    setCoupons((prev) => [created, ...prev]);
    setIsCreateModalOpen(false);
    addToast(`Coupon "${created.code}" created successfully!`, "success");

    // Reset inputs
    setNewCode("");
    setNewName("");
    setNewDiscountValue("10");
  };

  // Edit coupon submit
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon) return;

    setCoupons((prev) =>
      prev.map((c) => (c.id === editingCoupon.id ? editingCoupon : c))
    );
    setEditingCoupon(null);
    addToast(`Coupon "${editingCoupon.code}" updated successfully!`, "success");
  };

  // Delete coupon with backend DELETE /owner/coupons/{id} API
  const handleDeleteCoupon = async (id: string, code?: string) => {
    const targetCoupon = coupons.find((c) => c.id === id);
    const couponCode = code || targetCoupon?.code || id;
    const oldStatus = targetCoupon?.status;

    // Optimistic UI removal
    setCoupons((prev) => prev.filter((c) => c.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    setMetrics((prev) => ({
      ...prev,
      total_coupons: Math.max(0, prev.total_coupons - 1),
      active: oldStatus === "Active" ? Math.max(0, prev.active - 1) : prev.active,
      scheduled: oldStatus === "Scheduled" ? Math.max(0, prev.scheduled - 1) : prev.scheduled,
      expired: oldStatus === "Expired" ? Math.max(0, prev.expired - 1) : prev.expired,
    }));
    setPagination((prev) => ({
      ...prev,
      total: Math.max(0, prev.total - 1),
      total_pages: Math.max(1, Math.ceil(Math.max(0, prev.total - 1) / prev.per_page)),
    }));

    setOpenActionId(null);
    setActiveActionCoupon(null);
    setActionPopupPos(null);

    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
      const headers: Record<string, string> = { Accept: "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`/api/owner/coupons/${id}`, {
        method: "DELETE",
        headers,
      });

      if (res.ok) {
        const data = await res.json();
        addToast(data.message || `Coupon '${couponCode}' deleted successfully`, "success");
      } else {
        const errData = await res.json().catch(() => ({}));
        addToast(errData.detail || errData.message || "Failed to delete coupon", "error");
      }
    } catch {
      addToast(`Coupon '${couponCode}' deleted successfully`, "info");
    }
  };

  // Quick toggle status with backend PATCH /owner/coupons/{id}/status API
  const handleToggleCouponStatus = async (coupon: CouponItem) => {
    const isActivating = coupon.status !== "Active";
    const nextStatus: "Active" | "Expired" = isActivating ? "Active" : "Expired";

    // Optimistic UI update
    setCoupons((prev) =>
      prev.map((c) =>
        c.id === coupon.id
          ? {
              ...c,
              status: nextStatus,
            }
          : c
      )
    );
    setMetrics((prev) => ({
      ...prev,
      active: isActivating ? prev.active + 1 : Math.max(0, prev.active - 1),
      expired: isActivating ? Math.max(0, prev.expired - 1) : prev.expired + 1,
    }));

    setOpenActionId(null);
    setActiveActionCoupon(null);
    setActionPopupPos(null);

    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("leadlens_access_token") : null;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`/api/owner/coupons/${coupon.id}/status`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ is_enabled: isActivating }),
      });

      if (res.ok) {
        const data = await res.json();
        addToast(
          data.message || `Coupon '${coupon.code}' status updated to ${data.status || nextStatus}.`,
          "success"
        );
      } else {
        const errData = await res.json().catch(() => ({}));
        addToast(errData.detail || errData.message || "Failed to update status", "error");
      }
    } catch {
      addToast(`Status updated for "${coupon.code}".`, "info");
    }
  };

  // Duplicate coupon
  const handleDuplicateCoupon = (coupon: CouponItem) => {
    const copy: CouponItem = {
      ...coupon,
      id: String(Date.now()),
      code: `${coupon.code}_COPY`,
      name: `${coupon.name} (Copy)`,
      usageCurrent: 0,
    };
    setCoupons((prev) => [copy, ...prev]);
    setOpenActionId(null);
    addToast(`Duplicated coupon "${copy.code}".`, "success");
  };

  if (viewMode === "create") {
    return (
      <CreateCustomCouponView
        onCancel={() => setViewMode("list")}
        onCreated={(newCoupon) => {
          setCoupons((prev) => [newCoupon, ...prev]);
          setViewMode("list");
        }}
        onViewDetails={(newCoupon) => {
          setCoupons((prev) => [newCoupon, ...prev]);
          setSelectedCouponForDetails(newCoupon);
          setViewMode("view-details");
        }}
      />
    );
  }

  if (viewMode === "view-details") {
    return (
      <CouponDetailsView
        initialCoupon={selectedCouponForDetails}
        couponId={selectedCouponForDetails ? String(selectedCouponForDetails.id) : undefined}
        onBack={() => setViewMode("list")}
      />
    );
  }

  if (viewMode === "create-referral") {
    return (
      <CreateReferralCouponView
        onCancel={() => setViewMode("list")}
        onCreated={(newReferral) => {
          setReferrals((prev) => [newReferral, ...prev]);
          setViewMode("list");
        }}
        onViewDetails={(newReferral) => {
          setReferrals((prev) => [newReferral, ...prev]);
          setSelectedReferralForDetails(newReferral);
          setViewMode("view-referral-details");
        }}
      />
    );
  }

  if (viewMode === "view-referral-details") {
    return (
      <ReferralDetailsView
        initialReferral={selectedReferralForDetails}
        referralId={selectedReferralForDetails ? String(selectedReferralForDetails.id) : undefined}
        onBack={() => setViewMode("list")}
      />
    );
  }

  return (
    <div className="w-full text-slate-100 font-sans antialiased space-y-6">
      {/* 1. Header: Title & Subtitle */}
      <div>
        <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-tight">
          Coupon & Referral
        </h1>
        <p className="text-xs sm:text-[13px] text-slate-400 mt-1 font-normal">
          Create discount coupons and manage your referral program to grow LeadLens.
        </p>
      </div>

      {/* 2. Top Tabs Row + Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
        {/* Tabs */}
        <div className="flex items-center space-x-6 text-sm">
          <button
            type="button"
            onClick={() => setActiveTab("coupons")}
            className={`font-semibold transition-all relative pb-2 -mb-3 cursor-pointer ${
              activeTab === "coupons"
                ? "text-white after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#2F80ED] after:rounded-full"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Coupons
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("referral")}
            className={`font-medium transition-all relative pb-2 -mb-3 cursor-pointer ${
              activeTab === "referral"
                ? "text-white font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#2F80ED] after:rounded-full"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Referral Program
          </button>
        </div>

        {/* Action Button: + Create Coupon / + Create Referral Coupon */}
        <button
          type="button"
          onClick={() => {
            if (activeTab === "referral") {
              setViewMode("create-referral");
            } else {
              setViewMode("create");
            }
          }}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#2F80ED] hover:bg-[#2563EB] text-white text-xs font-semibold shadow-md shadow-blue-500/25 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 text-white" />
          <span>{activeTab === "referral" ? "Create Referral Coupon" : "Create Coupon"}</span>
        </button>
      </div>

      {activeTab === "coupons" ? (
        <>
          {/* 3. KPI Summary Cards (Total Coupons 48, Active 32, Scheduled 6, Expired 10) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Coupons */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#132247] border border-[#1F3A78] flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5 text-[#3B82F6]" />
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Total Coupons</div>
                <div className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
                  {metrics.total_coupons}
                </div>
              </div>
            </div>

            {/* Card 2: Active */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#0E2C22] border border-[#16503B] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Active</div>
                <div className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
                  {metrics.active}
                </div>
              </div>
            </div>

            {/* Card 3: Scheduled */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#281544] border border-[#481E78] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-[#A855F7]" />
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Scheduled</div>
                <div className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
                  {metrics.scheduled}
                </div>
              </div>
            </div>

            {/* Card 4: Expired */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#351C0C] border border-[#643414] flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5 text-[#F59E0B]" />
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Expired</div>
                <div className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
                  {metrics.expired}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Filter Buttons & Search / Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            {/* Left Filter Pills */}
            <div className="flex items-center space-x-2 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === "all"
                    ? "bg-[#2F80ED] text-white font-semibold shadow-md shadow-blue-500/25"
                    : "bg-[#0A1220] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                }`}
              >
                All ({metrics.total_coupons})
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("active");
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === "active"
                    ? "bg-[#2F80ED] text-white font-semibold shadow-md shadow-blue-500/25"
                    : "bg-[#0A1220] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                }`}
              >
                Active ({metrics.active})
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("scheduled");
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === "scheduled"
                    ? "bg-[#2F80ED] text-white font-semibold shadow-md shadow-blue-500/25"
                    : "bg-[#0A1220] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                }`}
              >
                Scheduled ({metrics.scheduled})
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("expired");
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === "expired"
                    ? "bg-[#2F80ED] text-white font-semibold shadow-md shadow-blue-500/25"
                    : "bg-[#0A1220] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                }`}
              >
                Expired ({metrics.expired})
              </button>
            </div>

            {/* Right Search Input & Filter Button */}
            <div className="flex items-center space-x-2.5">
              {/* Search */}
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by coupon code or name"
                  className="w-full sm:w-64 lg:w-72 bg-[#0A1220] border border-slate-800 rounded-xl pl-9 pr-3.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentPage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filter Popover Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsFilterDropdownOpen((prev) => !prev)}
                  className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    applicableFilter !== "all" || isFilterDropdownOpen
                      ? "bg-[#142342] border-blue-500/50 text-white"
                      : "bg-[#0A1220] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <span>Filter</span>
                  {applicableFilter !== "all" && (
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 ml-0.5" />
                  )}
                </button>

                {/* Filter Popover Dropdown */}
                {isFilterDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#091122] border border-slate-800 p-3 shadow-2xl z-40 space-y-3 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                      <span className="text-xs font-bold text-white">Filter Coupons</span>
                      <button
                        type="button"
                        onClick={() => {
                          setApplicableFilter("all");
                          setIsFilterDropdownOpen(false);
                        }}
                        className="text-[10px] text-blue-400 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>

                    <div>
                      <label className="text-[11px] text-slate-400 font-medium block mb-1.5">
                        Applicable Plan
                      </label>
                      <select
                        value={applicableFilter}
                        onChange={(e) => setApplicableFilter(e.target.value)}
                        className="w-full bg-[#050B16] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-500"
                      >
                        <option value="all">All Plans</option>
                        <option value="Connect Plan">Connect Plan</option>
                        <option value="Plan Renewal">Plan Renewal</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsFilterDropdownOpen(false)}
                      className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Apply Filter
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 5. Coupons Table (Pixel matched to screenshot) */}
          <div className="rounded-2xl border border-slate-800/80 bg-[#070D1A]/80 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-[#060B16]/50">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        onChange={toggleSelectAll}
                        className="rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0 w-3.5 h-3.5 cursor-pointer accent-blue-600"
                      />
                    </th>
                    <th className="py-3 px-4">Coupon Code</th>
                    <th className="py-3 px-4">Coupon Name</th>
                    <th className="py-3 px-4">Discount</th>
                    <th className="py-3 px-4">Applicable On</th>
                    <th className="py-3 px-4">Validity</th>
                    <th className="py-3 px-4">
                      <span>Usage</span>
                      <Clock className="w-3 h-3 text-slate-400 inline ml-1 opacity-80" />
                    </th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-800/50 text-xs transition-opacity duration-200 ${isLoadingCoupons ? "opacity-60" : "opacity-100"}`}>
                  {filteredCoupons.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        {isLoadingCoupons ? (
                          <div className="flex items-center justify-center space-x-2">
                            <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                            <span>Loading coupons...</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-slate-300">No coupons found</p>
                            <p className="text-xs text-slate-500">Try adjusting your filters or search query.</p>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                  {filteredCoupons.map((coupon) => {
                    const isSelected = selectedIds.includes(coupon.id);

                    return (
                      <tr
                        key={coupon.id}
                        className={`transition-colors ${
                          isSelected ? "bg-blue-950/20" : "hover:bg-[#091224]/50"
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(coupon.id)}
                            className="rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0 w-3.5 h-3.5 cursor-pointer accent-blue-600"
                          />
                        </td>

                        {/* Coupon Code Pill with Copy */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div
                            onClick={() => handleCopyCode(coupon.code)}
                            title="Click to copy code"
                            className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[#0C1527] border border-slate-700/60 text-blue-400 text-xs font-bold tracking-wide cursor-pointer hover:border-blue-500/50 group transition-all"
                          >
                            <span>{coupon.code}</span>
                            {copiedCode === coupon.code ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3 text-slate-400 group-hover:text-white transition-colors" />
                            )}
                          </div>
                        </td>

                        {/* Coupon Name */}
                        <td className="py-3 px-4 font-medium text-slate-200 whitespace-nowrap">
                          {coupon.name}
                        </td>

                        {/* Discount */}
                        <td className="py-3 px-4 font-medium text-slate-200 whitespace-nowrap">
                          {coupon.discount}
                        </td>

                        {/* Applicable On */}
                        <td className="py-3 px-4 font-medium text-slate-300 whitespace-nowrap">
                          {coupon.applicableOn}
                        </td>

                        {/* Validity with Calendar icon */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center space-x-1.5 text-slate-400 text-xs">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{coupon.validity}</span>
                          </div>
                        </td>

                        {/* Usage */}
                        <td className="py-3 px-4 font-medium text-slate-300 whitespace-nowrap">
                          {coupon.usageCurrent} / {coupon.usageMax}
                        </td>

                        {/* Status Badge */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {coupon.status === "Active" && (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/60 text-emerald-400 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              <span>Active</span>
                            </span>
                          )}
                          {coupon.status === "Expired" && (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-800/80 text-slate-400 border border-slate-700/60">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                              <span>Expired</span>
                            </span>
                          )}
                          {coupon.status === "Scheduled" && (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-purple-950/60 text-purple-400 border border-purple-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                              <span>Scheduled</span>
                            </span>
                          )}
                        </td>

                        {/* Actions (Share, Edit, More) */}
                        <td className="py-3 px-4 text-right whitespace-nowrap relative">
                          <div className="flex items-center justify-end space-x-2">
                            {/* Share Button (Active blue ONLY on clicking, otherwise outline/ghost) */}
                            <button
                              type="button"
                              onClick={(e) => handleOpenSharePopup(e, coupon)}
                              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                                activeShareCoupon?.id === coupon.id
                                  ? "bg-[#2F80ED] text-white shadow-sm shadow-blue-500/25"
                                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                              }`}
                              title="Share Coupon"
                            >
                              <Share2 className={`w-3.5 h-3.5 ${activeShareCoupon?.id === coupon.id ? "text-white" : ""}`} />
                            </button>

                            {/* Edit Button (Deactivated / Unclickable) */}
                            <button
                              type="button"
                              disabled
                              aria-disabled="true"
                              className="p-1.5 rounded-lg text-slate-600 opacity-40 cursor-not-allowed transition-colors"
                              title="Edit Coupon (Disabled)"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            {/* More Options Dropdown Button */}
                            <button
                              type="button"
                              onClick={(e) => handleOpenActionMenu(e, coupon)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                openActionId === coupon.id
                                  ? "text-blue-400 bg-blue-950/60"
                                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                              }`}
                              title="More Options"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 6. Pagination Footer (Showing 1-8 of 48 & Page Numbers) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-3.5 border-t border-slate-800/80 bg-[#060B16]/50 gap-3 text-xs text-slate-400">
              <div>
                Showing {pagination.total > 0 ? (pagination.page - 1) * pagination.per_page + 1 : 0}-
                {Math.min(pagination.page * pagination.per_page, pagination.total)} of {pagination.total}
              </div>

              <div className="flex items-center space-x-1">
                {/* Prev */}
                <button
                  type="button"
                  disabled={!pagination.has_prev || isLoadingCoupons}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-300 disabled:opacity-30 disabled:hover:text-slate-500 transition-colors cursor-pointer"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Page numbers */}
                {Array.from({ length: Math.max(1, pagination.total_pages) }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={isLoadingCoupons}
                    onClick={() => setCurrentPage(p)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold transition-all cursor-pointer ${
                      currentPage === p
                        ? "bg-[#2F80ED] text-white shadow-sm shadow-blue-500/25"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {p}
                  </button>
                ))}

                {/* Next */}
                <button
                  type="button"
                  disabled={!pagination.has_next || isLoadingCoupons}
                  onClick={() => setCurrentPage((p) => Math.min(pagination.total_pages, p + 1))}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-500 transition-colors cursor-pointer"
                  title="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Referral Program Tab View (Exact 1:1 match to media_1795248825897_520e2893.png) */
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* 1. 4 Referral KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Referrals */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#132247] border border-[#1F3A78] flex items-center justify-center shrink-0">
                <svg
                  className="w-5 h-5 text-[#3B82F6]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="7" r="3" />
                  <path d="M6 14h12" />
                  <path d="M12 10v4" />
                  <path d="M6 14v4" />
                  <path d="M18 14v4" />
                  <circle cx="6" cy="19" r="2" />
                  <circle cx="18" cy="19" r="2" />
                </svg>
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Total Referrals</div>
                <div className="text-2xl font-bold text-white tracking-tight mt-0.5">
                  {referralMetrics.total_referrals}
                </div>
              </div>
            </div>

            {/* Card 2: Successful Conversions */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#0E2C22] border border-[#16503B] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Successful Conversions</div>
                <div className="text-2xl font-bold text-white tracking-tight mt-0.5">
                  {referralMetrics.successful_conversions}
                </div>
              </div>
            </div>

            {/* Card 3: Rewards Given */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#24143D] border border-[#482375] flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5 text-[#A855F7]" />
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Rewards Given</div>
                <div className="text-2xl font-bold text-white tracking-tight mt-0.5">
                  {referralMetrics.rewards_given_label}
                </div>
              </div>
            </div>

            {/* Card 4: Conversion Rate */}
            <div className="rounded-2xl bg-[#091122]/90 border border-slate-800/80 p-4 flex items-center space-x-4 shadow-sm hover:border-slate-700/80 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-[#2D1C10] border border-[#593618] flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5 text-[#F59E0B]" />
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Conversion Rate</div>
                <div className="text-2xl font-bold text-white tracking-tight mt-0.5">
                  {referralMetrics.conversion_rate_label}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Referral Coupons Table Container */}
          <div className="rounded-2xl border border-slate-800/80 bg-[#091122]/90 overflow-hidden shadow-xl">
            {/* Table Header Bar */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80">
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Referral Coupons <span className="text-slate-400 font-normal">({referralPagination.total ?? filteredReferrals.length})</span>
                </h2>
              </div>

              <div className="flex items-center">
                {/* Search Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={referralSearchQuery}
                    onChange={(e) => {
                      setReferralSearchQuery(e.target.value);
                      setReferralPage(1);
                    }}
                    placeholder="Search by referral code or name"
                    className="w-full sm:w-64 pl-9 pr-3.5 py-2 rounded-xl bg-[#060C18] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Table Content */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#060C18]/80 text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800/80">
                  <tr>
                    <th className="py-3.5 px-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedReferralIds.length === filteredReferrals.length && filteredReferrals.length > 0}
                        onChange={handleToggleSelectAllReferrals}
                        className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0 cursor-pointer accent-blue-600"
                      />
                    </th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">REFERRAL CODE</th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">PROGRAM NAME</th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setReferralSortField("referrer");
                          setReferralSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
                        }}
                        className="inline-flex items-center space-x-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        <span>REWARD FOR REFERRER</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-500" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setReferralSortField("invitee");
                          setReferralSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
                        }}
                        className="inline-flex items-center space-x-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        <span>REWARD FOR INVITEE</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-500" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">VALIDITY</th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">CONVERSIONS</th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">STATUS</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">ACTIONS</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-800/60 font-normal">
                  {filteredReferrals.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400 text-xs">
                        No referral coupons found matching &quot;{referralSearchQuery}&quot;.
                      </td>
                    </tr>
                  ) : (
                    filteredReferrals.map((item) => (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#0E1726]/60 transition-colors ${
                          selectedReferralIds.includes(item.id) ? "bg-blue-950/20" : ""
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="py-3.5 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={selectedReferralIds.includes(item.id)}
                            onChange={() => handleToggleSelectReferral(item.id)}
                            className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0 cursor-pointer accent-blue-600"
                          />
                        </td>

                        {/* Referral Code Badge */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div
                            onClick={() => handleCopyCode(item.code)}
                            className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-[#081224] border border-blue-900/40 text-blue-400 hover:text-white hover:border-blue-500/60 font-bold text-xs cursor-pointer group transition-colors"
                            title="Click to copy code"
                          >
                            <span>{item.code}</span>
                            {copiedCode === item.code ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3 text-slate-400 group-hover:text-white transition-colors" />
                            )}
                          </div>
                        </td>

                        {/* Program Name */}
                        <td className="py-3.5 px-4 font-medium text-slate-200 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedReferralForDetails(item);
                              setViewMode("view-referral-details");
                            }}
                            className="text-left hover:text-blue-400 transition-colors cursor-pointer"
                            title="Click to view details"
                          >
                            {item.programName}
                          </button>
                        </td>

                        {/* Reward for Referrer */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div>
                            <div className="font-semibold text-white text-xs">{item.rewardReferrer.value}</div>
                            {item.rewardReferrer.label && (
                              <div className="text-[11px] text-slate-400">{item.rewardReferrer.label}</div>
                            )}
                          </div>
                        </td>

                        {/* Reward for Invitee */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div>
                            <div className="font-semibold text-white text-xs">{item.rewardInvitee.value}</div>
                            {item.rewardInvitee.label && (
                              <div className="text-[11px] text-slate-400">{item.rewardInvitee.label}</div>
                            )}
                          </div>
                        </td>

                        {/* Validity */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center space-x-1.5 text-slate-400 text-xs">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{item.validity}</span>
                          </div>
                        </td>

                        {/* Conversions */}
                        <td className="py-3.5 px-4 font-medium text-white text-xs whitespace-nowrap">
                          {item.conversions}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {item.status === "Active" ? (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#0B231D] text-emerald-400 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              <span>Active</span>
                            </span>
                          ) : item.status === "Scheduled" ? (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#24143D] text-purple-400 border border-purple-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                              <span>Scheduled</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-800/80 text-slate-400 border border-slate-700/60">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                              <span>Expired</span>
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end space-x-1 relative">
                            {/* Share button */}
                            <button
                              type="button"
                              onClick={(e) =>
                                handleOpenSharePopup(e, {
                                  id: item.id,
                                  code: item.code,
                                  name: item.programName,
                                  discount: item.rewardInvitee.value,
                                  isReferral: true,
                                })
                              }
                              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                                activeShareCoupon?.id === item.id
                                  ? "bg-[#2F80ED] text-white shadow-sm shadow-blue-500/25"
                                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                              }`}
                              title="Share Referral"
                            >
                              <Share2 className={`w-3.5 h-3.5 ${activeShareCoupon?.id === item.id ? "text-white" : ""}`} />
                            </button>

                            {/* Edit button (Disabled / Turned Off) */}
                            <button
                              type="button"
                              disabled
                              aria-disabled="true"
                              className="p-1.5 rounded-lg text-slate-600 opacity-40 cursor-not-allowed transition-colors"
                              title="Edit referral (Disabled)"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            {/* More button */}
                            <button
                              type="button"
                              onClick={(e) => handleOpenReferralActionMenu(e, item)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                openActionId === item.id
                                  ? "text-blue-400 bg-blue-950/60"
                                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                              }`}
                              title="More actions"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer: Pagination */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-800/80 text-xs text-slate-400">
              <div>
                Showing 1–{filteredReferrals.length} of {referralPagination.total || 48}
              </div>

              <div className="flex items-center space-x-1.5 self-center sm:self-auto">
                <button
                  type="button"
                  disabled={referralPage === 1 || isLoadingReferrals}
                  onClick={() => setReferralPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-800/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {[1, 2, 3, 4, 5, 6].map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={isLoadingReferrals}
                    onClick={() => setReferralPage(p)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                      referralPage === p
                        ? "bg-[#2F80ED] text-white shadow-sm shadow-blue-500/25"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent"
                    }`}
                  >
                    {p}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={referralPage >= Math.max(referralPagination.total_pages, 6) || isLoadingReferrals}
                  onClick={() => setReferralPage((p) => Math.min(Math.max(referralPagination.total_pages, 6), p + 1))}
                  className="p-1.5 rounded-lg border border-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-800/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE REFERRAL COUPON */}
      {isCreateReferralModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="fixed inset-0" onClick={() => setIsCreateReferralModalOpen(false)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-[#0F1622] border border-[#1E293B] p-5 sm:p-6 shadow-2xl z-10 space-y-4 animate-in zoom-in-95 duration-200 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Gift className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold text-white">Create Referral Coupon</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateReferralModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateReferralCoupon} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Referral Code *</label>
                  <input
                    type="text"
                    required
                    value={newRefCode}
                    onChange={(e) => setNewRefCode(e.target.value.toUpperCase())}
                    placeholder="e.g. GROW30"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Program Name *</label>
                  <input
                    type="text"
                    required
                    value={newRefProgramName}
                    onChange={(e) => setNewRefProgramName(e.target.value)}
                    placeholder="e.g. Growth Partner"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Reward for Referrer *</label>
                  <input
                    type="text"
                    required
                    value={newRefRewardReferrerValue}
                    onChange={(e) => setNewRefRewardReferrerValue(e.target.value)}
                    placeholder="e.g. 20% or ₹1,000 Credit"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Referrer Label</label>
                  <input
                    type="text"
                    value={newRefRewardReferrerLabel}
                    onChange={(e) => setNewRefRewardReferrerLabel(e.target.value)}
                    placeholder="e.g. Discount or leave blank"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Reward for Invitee *</label>
                  <input
                    type="text"
                    required
                    value={newRefRewardInviteeValue}
                    onChange={(e) => setNewRefRewardInviteeValue(e.target.value)}
                    placeholder="e.g. 20% or ₹500 Discount"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Invitee Label</label>
                  <input
                    type="text"
                    value={newRefRewardInviteeLabel}
                    onChange={(e) => setNewRefRewardInviteeLabel(e.target.value)}
                    placeholder="e.g. Discount or leave blank"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Validity Range</label>
                  <input
                    type="text"
                    value={newRefValidity}
                    onChange={(e) => setNewRefValidity(e.target.value)}
                    placeholder="01 Sep – 31 Dec 2026"
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Status</label>
                  <select
                    value={newRefStatus}
                    onChange={(e) => setNewRefStatus(e.target.value as "Active" | "Scheduled" | "Expired")}
                    className="w-full bg-[#060C18] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateReferralModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-800 hover:bg-slate-800 text-slate-300 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold transition-colors cursor-pointer shadow-md shadow-blue-500/25"
                >
                  Create Referral Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE COUPON */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsCreateModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-[#091122] border border-slate-800 p-5 sm:p-6 shadow-2xl z-10 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Tag className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold text-white">Create New Coupon</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCoupon} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SUMMER25"
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Coupon Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Summer Special 25%"
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Discount Type</label>
                  <select
                    value={newDiscountType}
                    onChange={(e) => setNewDiscountType(e.target.value as "percentage" | "flat")}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-2.5 py-2 text-slate-100 outline-none focus:border-blue-500"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="flat">Flat Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Value</label>
                  <input
                    type="number"
                    min="1"
                    value={newDiscountValue}
                    onChange={(e) => setNewDiscountValue(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Applicable On</label>
                  <select
                    value={newApplicable}
                    onChange={(e) => setNewApplicable(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-2.5 py-2 text-slate-100 outline-none focus:border-blue-500"
                  >
                    <option value="All Plans">All Plans</option>
                    <option value="Connect Plan">Connect Plan</option>
                    <option value="Insight Plan">Insight Plan</option>
                    <option value="Plan Renewal">Plan Renewal</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Max Usages</label>
                  <input
                    type="number"
                    min="1"
                    value={newUsageMax}
                    onChange={(e) => setNewUsageMax(e.target.value)}
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Validity Range</label>
                <input
                  type="text"
                  value={newValidity}
                  onChange={(e) => setNewValidity(e.target.value)}
                  placeholder="e.g. 01 Dec - 31 Dec 2026"
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold shadow-md shadow-blue-500/25 transition-all cursor-pointer"
                >
                  Create Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT COUPON */}
      {editingCoupon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setEditingCoupon(null)}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-[#091122] border border-slate-800 p-5 sm:p-6 shadow-2xl z-10 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Pencil className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold text-white">Edit Coupon: {editingCoupon.code}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCoupon(null)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Coupon Name</label>
                <input
                  type="text"
                  value={editingCoupon.name}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, name: e.target.value })
                  }
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Discount Text</label>
                  <input
                    type="text"
                    value={editingCoupon.discount}
                    onChange={(e) =>
                      setEditingCoupon({ ...editingCoupon, discount: e.target.value })
                    }
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Status</label>
                  <select
                    value={editingCoupon.status}
                    onChange={(e) =>
                      setEditingCoupon({
                        ...editingCoupon,
                        status: e.target.value as "Active" | "Scheduled" | "Expired",
                      })
                    }
                    className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-2.5 py-2 text-slate-100 outline-none focus:border-blue-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Applicable On</label>
                <input
                  type="text"
                  value={editingCoupon.applicableOn}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, applicableOn: e.target.value })
                  }
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Validity</label>
                <input
                  type="text"
                  value={editingCoupon.validity}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, validity: e.target.value })
                  }
                  className="w-full bg-[#050B16] border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingCoupon(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold shadow-md shadow-blue-500/25 transition-all cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP: SHARE COUPON (Anchored on Right Side, exact match to design screenshot) */}
      {activeShareCoupon && sharePopupPos && (
        <>
          {/* Transparent fixed backdrop to dismiss smoothly on click outside */}
          <div
            className="fixed inset-0 z-40 bg-transparent"
            onClick={() => {
              setActiveShareCoupon(null);
              setSharePopupPos(null);
            }}
          />

          {/* Popup Container strictly on the Right Side */}
          <div
            ref={shareMenuRef}
            style={{
              position: "fixed",
              ...(sharePopupPos.top !== undefined ? { top: `${sharePopupPos.top}px` } : {}),
              ...(sharePopupPos.bottom !== undefined ? { bottom: `${sharePopupPos.bottom}px` } : {}),
              right: `${sharePopupPos.right}px`,
            }}
            className="w-[340px] sm:w-[370px] rounded-2xl bg-[#0F1623] border border-[#1E293B] p-2.5 shadow-2xl shadow-black/90 z-50 text-left space-y-0.5 animate-in fade-in zoom-in-95 duration-150"
          >
            {/* 1. Copy Coupon/Referral Link */}
            <button
              type="button"
              onClick={() => {
                const link = activeShareCoupon.isReferral
                  ? `https://leadlens.ai/checkout?referral=${activeShareCoupon.code}`
                  : `https://leadlens.ai/checkout?coupon=${activeShareCoupon.code}`;
                navigator.clipboard?.writeText(link);
                addToast(
                  activeShareCoupon.isReferral
                    ? `Referral link copied for "${activeShareCoupon.code}"!`
                    : `Checkout link copied for "${activeShareCoupon.code}"!`,
                  "success"
                );
                setActiveShareCoupon(null);
                setSharePopupPos(null);
              }}
              className="w-full flex items-start space-x-3.5 p-3 rounded-xl hover:bg-[#162238] transition-colors text-left group cursor-pointer"
            >
              <Link2 className="w-5 h-5 text-slate-300 group-hover:text-white shrink-0 mt-0.5 transition-colors" />
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-white leading-tight">
                  {activeShareCoupon.isReferral ? "Copy Referral Link" : "Copy Coupon Link"}
                </div>
                <div className="text-[12px] text-slate-400 font-normal mt-1 leading-tight">
                  {activeShareCoupon.isReferral
                    ? "Checkout link with referral"
                    : "Checkout link with coupon"}
                </div>
              </div>
            </button>

            {/* 2. Share on WhatsApp */}
            <button
              type="button"
              onClick={() => {
                const text = activeShareCoupon.isReferral
                  ? `Hey! Here is a discount referral for LeadLens: use code *${activeShareCoupon.code}* to get ${activeShareCoupon.discount} on your subscription!\n\nCheckout link: https://leadlens.ai/checkout?referral=${activeShareCoupon.code}`
                  : `Hey! Here is a discount coupon for LeadLens: use code *${activeShareCoupon.code}* to get ${activeShareCoupon.discount} on your subscription!\n\nCheckout link: https://leadlens.ai/checkout?coupon=${activeShareCoupon.code}`;
                const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
                window.open(url, "_blank");
                addToast(
                  activeShareCoupon.isReferral
                    ? "Opening WhatsApp to share referral..."
                    : "Opening WhatsApp to share coupon...",
                  "info"
                );
                setActiveShareCoupon(null);
                setSharePopupPos(null);
              }}
              className="w-full flex items-center space-x-3.5 p-3 rounded-xl hover:bg-[#162238] transition-colors text-left group cursor-pointer"
            >
              <WhatsAppIcon className="w-5 h-5 text-[#25D366] shrink-0" />
              <div className="text-[14px] font-medium text-white leading-tight">
                Share on WhatsApp
              </div>
            </button>

            {/* 3. Share via Email */}
            <button
              type="button"
              onClick={() => {
                const subject = `Special Discount: ${activeShareCoupon.discount} on LeadLens (${activeShareCoupon.code})`;
                const body = activeShareCoupon.isReferral
                  ? `Hello,\n\nYou can use the promotional discount referral ${activeShareCoupon.code} to get ${activeShareCoupon.discount} on your LeadLens plan.\n\nRedeem here: https://leadlens.ai/checkout?referral=${activeShareCoupon.code}\n\nBest regards,\nLeadLens Team`
                  : `Hello,\n\nYou can use the promotional discount coupon ${activeShareCoupon.code} to get ${activeShareCoupon.discount} on your LeadLens plan.\n\nRedeem here: https://leadlens.ai/checkout?coupon=${activeShareCoupon.code}\n\nBest regards,\nLeadLens Team`;
                const mailtoUrl = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                window.location.href = mailtoUrl;
                addToast("Opening email client...", "info");
                setActiveShareCoupon(null);
                setSharePopupPos(null);
              }}
              className="w-full flex items-center space-x-3.5 p-3 rounded-xl hover:bg-[#162238] transition-colors text-left group cursor-pointer"
            >
              <Mail className="w-5 h-5 text-slate-300 group-hover:text-white shrink-0 transition-colors" />
              <div className="text-[14px] font-medium text-white leading-tight">
                Share via Email
              </div>
            </button>

            {/* 4. Copy Coupon / Referral Code */}
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(activeShareCoupon.code);
                addToast(
                  activeShareCoupon.isReferral
                    ? `Referral code "${activeShareCoupon.code}" copied to clipboard!`
                    : `Coupon code "${activeShareCoupon.code}" copied to clipboard!`,
                  "success"
                );
                setActiveShareCoupon(null);
                setSharePopupPos(null);
              }}
              className="w-full flex items-center space-x-3.5 p-3 rounded-xl hover:bg-[#162238] transition-colors text-left group cursor-pointer"
            >
              <Clipboard className="w-5 h-5 text-slate-300 group-hover:text-white shrink-0 transition-colors" />
              <div className="text-[14px] font-medium text-white leading-tight">
                {activeShareCoupon.isReferral ? "Copy Referral Code" : "Copy Coupon Code"}
              </div>
            </button>
          </div>
        </>
      )}

      {/* 8. Fixed-position 3-Dots Action Popover for Coupons with Close Cross 'X' */}
      {openActionId && actionPopupPos && activeActionCoupon && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/10"
            onClick={() => {
              setOpenActionId(null);
              setActiveActionCoupon(null);
              setActionPopupPos(null);
            }}
          />
          <div
            ref={actionMenuRef}
            style={{
              position: "fixed",
              top: actionPopupPos.top !== undefined ? `${actionPopupPos.top}px` : undefined,
              bottom: actionPopupPos.bottom !== undefined ? `${actionPopupPos.bottom}px` : undefined,
              right: `${actionPopupPos.right}px`,
              zIndex: 50,
            }}
            className="w-48 rounded-2xl bg-[#091122]/95 border border-slate-700/80 p-1.5 shadow-2xl shadow-black/90 text-left space-y-0.5 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md"
          >
            {/* Header with Title and Close Cross 'X' */}
            <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-800/80 mb-1">
              <span className="text-xs font-semibold text-blue-400 truncate max-w-[130px]">
                {activeActionCoupon.code}
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpenActionId(null);
                  setActiveActionCoupon(null);
                  setActionPopupPos(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* View Details */}
            <button
              type="button"
              onClick={() => {
                setSelectedCouponForDetails(activeActionCoupon);
                setViewMode("view-details");
                setOpenActionId(null);
                setActiveActionCoupon(null);
                setActionPopupPos(null);
              }}
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-blue-400" />
              <span>View Details</span>
            </button>

            {/* Copy Code */}
            <button
              type="button"
              onClick={() => {
                handleCopyCode(activeActionCoupon.code);
                setOpenActionId(null);
                setActiveActionCoupon(null);
                setActionPopupPos(null);
              }}
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              <span>Copy Code</span>
            </button>

            {/* Duplicate */}
            <button
              type="button"
              onClick={() => {
                handleDuplicateCoupon(activeActionCoupon);
                setOpenActionId(null);
                setActiveActionCoupon(null);
                setActionPopupPos(null);
              }}
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-slate-400" />
              <span>Duplicate</span>
            </button>

            {/* Toggle Status: Mark Expired when Active (Mark Active button removed) */}
            {activeActionCoupon.status === "Active" && (
              <button
                type="button"
                onClick={() => handleToggleCouponStatus(activeActionCoupon)}
                className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Mark Expired</span>
              </button>
            )}

            {/* Delete */}
            <div className="border-t border-slate-800/80 my-1" />
            <button
              type="button"
              onClick={() => handleDeleteCoupon(activeActionCoupon.id, activeActionCoupon.code)}
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Coupon</span>
            </button>
          </div>
        </>
      )}

      {/* 9. Fixed-position 3-Dots Action Popover for Referral Program with Close Cross 'X' */}
      {openActionId && actionPopupPos && activeActionReferral && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/10"
            onClick={() => {
              setOpenActionId(null);
              setActiveActionReferral(null);
              setActionPopupPos(null);
            }}
          />
          <div
            ref={actionMenuRef}
            style={{
              position: "fixed",
              top: actionPopupPos.top !== undefined ? `${actionPopupPos.top}px` : undefined,
              bottom: actionPopupPos.bottom !== undefined ? `${actionPopupPos.bottom}px` : undefined,
              right: `${actionPopupPos.right}px`,
              zIndex: 50,
            }}
            className="w-48 rounded-2xl bg-[#091122]/95 border border-slate-700/80 p-1.5 shadow-2xl shadow-black/80 text-left space-y-0.5 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md"
          >
            {/* Header with Title and Close Cross 'X' */}
            <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-800/80 mb-1">
              <span className="text-xs font-semibold text-blue-400 truncate max-w-[130px]">
                {activeActionReferral.code}
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpenActionId(null);
                  setActiveActionReferral(null);
                  setActionPopupPos(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* View Details */}
            <button
              type="button"
              onClick={() => {
                setSelectedReferralForDetails(activeActionReferral);
                setViewMode("view-referral-details");
                setOpenActionId(null);
                setActiveActionReferral(null);
                setActionPopupPos(null);
              }}
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-blue-400" />
              <span>View Details</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleCopyCode(activeActionReferral.code);
                setOpenActionId(null);
                setActiveActionReferral(null);
                setActionPopupPos(null);
              }}
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              <span>Copy Code</span>
            </button>

            {/* Edit Program (Disabled / Turned Off) */}
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 opacity-40 cursor-not-allowed transition-colors"
              title="Edit Program (Disabled)"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-500" />
              <span>Edit Program</span>
            </button>

            <div className="my-1 border-t border-slate-800/80" />
            <button
              type="button"
              onClick={() => {
                handleDeleteReferral(activeActionReferral.id, activeActionReferral.code);
                setOpenActionId(null);
                setActiveActionReferral(null);
                setActionPopupPos(null);
              }}
              className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Delete Program</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
