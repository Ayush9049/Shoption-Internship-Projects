"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Calendar,
  RefreshCw,
  User,
  CheckCircle2,
  ArrowLeftRight,
  Info,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { PlanQuotasOverviewResponse } from "@/types/auth";
import {
  ConnectPlanLogo,
  InsightPlanLogo,
  WhatsAppPlanLogo,
} from "./PlanAssignmentUnderReviewView";
import { AutoRenewalModal } from "./AutoRenewalModal";

export type PlanTabId = "connect" | "insight" | "whatsapp";

interface PlanDetailsData {
  id: PlanTabId;
  name: string;
  subtitle: string;
  status: string;
  totalSeats: number;
  assignedSeats: number;
  availableSeats: number;
  iconBg: string;
  icon: React.ComponentType<{ className?: string }>;
  features: string[];
  billingCycle: string;
  activatedOn: string;
  nextRenewalOn: string;
  userLimit: string;
}

const PLAN_DETAILS: Record<PlanTabId, PlanDetailsData> = {
  connect: {
    id: "connect",
    name: "Connect Plan",
    subtitle: "Outbound & inbound calling with a powerful dialer.",
    status: "Active",
    totalSeats: 10,
    assignedSeats: 8,
    availableSeats: 2,
    iconBg: "bg-[#0167FF]",
    icon: ConnectPlanLogo,
    features: [
      "Auto & manual dialer (single / bulk)",
      "Inbound & outbound calling",
      "Call recording & playback",
      "Call disposition & notes",
      "Basic call reports & agent performance",
      "CRM integration (if enabled)",
    ],
    billingCycle: "Annually",
    activatedOn: "16 Nov 2026",
    nextRenewalOn: "16 Dec 2027",
    userLimit: "10 Users",
  },
  insight: {
    id: "insight",
    name: "Insight Plan",
    subtitle: "Call analytics, reporting and team performance insights.",
    status: "Active",
    totalSeats: 5,
    assignedSeats: 3,
    availableSeats: 2,
    iconBg: "bg-[#06966A]",
    icon: InsightPlanLogo,
    features: [
      "Real-time team performance dashboard",
      "Call duration & sentiment analytics",
      "Agent leaderboards & conversion metrics",
      "Custom report builder & scheduling",
      "Export reports in CSV, PDF and Excel",
      "Historical trend & funnel tracking",
    ],
    billingCycle: "Annually",
    activatedOn: "16 Nov 2026",
    nextRenewalOn: "16 Dec 2027",
    userLimit: "5 Users",
  },
  whatsapp: {
    id: "whatsapp",
    name: "WhatsApp Plan",
    subtitle: "Engage leads and customers on WhatsApp at scale.",
    status: "Active",
    totalSeats: 10,
    assignedSeats: 6,
    availableSeats: 4,
    iconBg: "bg-[#10B981]",
    icon: WhatsAppPlanLogo,
    features: [
      "Official WhatsApp Business API access",
      "Broadcast campaigns & interactive templates",
      "Carousel & rich media message support",
      "Automated chatbots & quick replies",
      "Multi-agent shared team inbox",
      "Webhook & CRM contact synchronization",
    ],
    billingCycle: "Annually",
    activatedOn: "16 Nov 2026",
    nextRenewalOn: "16 Dec 2027",
    userLimit: "10 Users",
  },
};

interface PlanDetailsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialPlanId?: PlanTabId;
  onRenewPlan?: (planId: PlanTabId) => void;
  planQuotas?: PlanQuotasOverviewResponse;
}

export function PlanDetailsDrawer({
  isOpen,
  onClose,
  initialPlanId = "connect",
  onRenewPlan,
  planQuotas,
}: PlanDetailsDrawerProps) {
  const { session, addToast } = useSession();
  const [selectedPlanId, setSelectedPlanId] = useState<PlanTabId>(initialPlanId);
  const [autoRenewMap, setAutoRenewMap] = useState<Record<string, boolean>>({
    connect: true,
    insight: true,
    whatsapp: true,
  });

  const [dynamicPlanDetails, setDynamicPlanDetails] =
    useState<Record<string, PlanDetailsData>>(PLAN_DETAILS);
  const [isLoadingPlans, setIsLoadingPlans] = useState<boolean>(false);

  // Auto-renewal confirmation modal state (Must be declared before any early return)
  const [isAutoRenewModalOpen, setIsAutoRenewModalOpen] = useState(false);
  const [pendingAutoRenewMode, setPendingAutoRenewMode] = useState<"enable" | "disable">("enable");

  // Sync from planQuotas prop if provided
  useEffect(() => {
    if (!planQuotas?.active_plans && !planQuotas?.plans) return;
    const activeList = planQuotas.active_plans || planQuotas.plans || [];
    if (activeList.length === 0) return;

    setDynamicPlanDetails((prev) => {
      const next = { ...prev };
      activeList.forEach((p) => {
        const lowerName = (p.name || "").toLowerCase();
        let tabId: PlanTabId = "connect";
        let icon = ConnectPlanLogo;
        let iconBg = "bg-[#0167FF]";

        if (
          lowerName.includes("insight") ||
          p.icon?.includes("chart") ||
          p.icon?.includes("bar") ||
          p.plan_id === 2
        ) {
          tabId = "insight";
          icon = InsightPlanLogo;
          iconBg = "bg-[#06966A]";
        } else if (
          lowerName.includes("whatsapp") ||
          p.icon?.includes("message") ||
          p.plan_id === 3
        ) {
          tabId = "whatsapp";
          icon = WhatsAppPlanLogo;
          iconBg = "bg-[#10B981]";
        }

        const fallback = PLAN_DETAILS[tabId] || PLAN_DETAILS.connect;
        const totalSeats = p.total_seats ?? fallback.totalSeats;
        const assignedSeats = p.assigned_seats ?? fallback.assignedSeats;
        const availableSeats = p.available_seats ?? Math.max(0, totalSeats - assignedSeats);

        const activatedOnStr = p.plan_activated_on
          ? new Date(p.plan_activated_on).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : fallback.activatedOn;

        const nextRenewalOnStr = p.next_renewal_on
          ? new Date(p.next_renewal_on).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : fallback.nextRenewalOn;

        const featuresList =
          Array.isArray(p.features) && p.features.length > 0 ? p.features : fallback.features;

        next[tabId] = {
          id: tabId,
          name: p.name || fallback.name,
          subtitle: p.description || fallback.subtitle,
          status: p.status || p.tag || "Active",
          totalSeats,
          assignedSeats,
          availableSeats,
          iconBg,
          icon,
          features: featuresList,
          billingCycle: p.billing_cycle || fallback.billingCycle,
          activatedOn: activatedOnStr,
          nextRenewalOn: nextRenewalOnStr,
          userLimit: `${totalSeats} Users`,
        };

        if (p.auto_renewal !== undefined) {
          setAutoRenewMap((m) => ({ ...m, [tabId]: Boolean(p.auto_renewal) }));
        }
      });
      return next;
    });
  }, [planQuotas]);

  // Hit GET plans API when plan details drawer is opened
  const fetchPlans = useCallback(async () => {
    setIsLoadingPlans(true);
    const token =
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
          localStorage.getItem("token") ||
          localStorage.getItem("access_token")
        : null) ||
      (session as unknown as { token?: string })?.token ||
      (session?.user as { access_token?: string })?.access_token;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

    const pathsToTry = [
      `${apiBase}/admin/plans/quotas`,
      `${apiBase}/plans/quotas`,
      `${apiBase}/admin/plans`,
      `${apiBase}/plans`,
    ];

    let plansData: any = null;

    for (const endpoint of pathsToTry) {
      try {
        const res = await fetch(endpoint, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token || ""}`,
            accept: "application/json",
          },
        });

        if (res.ok) {
          const data = await res.json();
          if (data && (data.active_plans || data.plans || Array.isArray(data))) {
            plansData = data;
            break;
          }
        }
      } catch {
        // try next endpoint
      }
    }

    if (plansData) {
      const activePlansList: any[] =
        plansData.active_plans ||
        plansData.plans ||
        (Array.isArray(plansData) ? plansData : []);

      if (activePlansList.length > 0) {
        setDynamicPlanDetails((prev) => {
          const next = { ...prev };
          activePlansList.forEach((p) => {
            const lowerName = (p.name || "").toLowerCase();
            let tabId: PlanTabId = "connect";
            let icon = ConnectPlanLogo;
            let iconBg = "bg-[#0167FF]";

            if (
              lowerName.includes("insight") ||
              p.icon?.includes("chart") ||
              p.icon?.includes("bar") ||
              p.plan_id === 2 ||
              p.id === 2
            ) {
              tabId = "insight";
              icon = InsightPlanLogo;
              iconBg = "bg-[#06966A]";
            } else if (
              lowerName.includes("whatsapp") ||
              p.icon?.includes("message") ||
              p.plan_id === 3 ||
              p.id === 3
            ) {
              tabId = "whatsapp";
              icon = WhatsAppPlanLogo;
              iconBg = "bg-[#10B981]";
            }

            const fallback = PLAN_DETAILS[tabId] || PLAN_DETAILS.connect;
            const totalSeats = p.total_seats ?? p.seats ?? fallback.totalSeats;
            const assignedSeats = p.assigned_seats ?? fallback.assignedSeats;
            const availableSeats = p.available_seats ?? Math.max(0, totalSeats - assignedSeats);

            const activatedOnStr = p.plan_activated_on
              ? new Date(p.plan_activated_on).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : fallback.activatedOn;

            const nextRenewalOnStr = p.next_renewal_on
              ? new Date(p.next_renewal_on).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : fallback.nextRenewalOn;

            const featuresList =
              Array.isArray(p.features) && p.features.length > 0
                ? p.features
                : fallback.features;

            next[tabId] = {
              id: tabId,
              name: p.name || fallback.name,
              subtitle: p.description || fallback.subtitle,
              status: p.status || p.tag || "Active",
              totalSeats,
              assignedSeats,
              availableSeats,
              iconBg,
              icon,
              features: featuresList,
              billingCycle: p.billing_cycle || fallback.billingCycle,
              activatedOn: activatedOnStr,
              nextRenewalOn: nextRenewalOnStr,
              userLimit: `${totalSeats} Users`,
            };

            if (p.auto_renewal !== undefined) {
              setAutoRenewMap((m) => ({ ...m, [tabId]: Boolean(p.auto_renewal) }));
            }
          });
          return next;
        });
      }
    }

    setIsLoadingPlans(false);
  }, [session]);

  // Trigger GET plans API whenever plan details drawer is opened
  useEffect(() => {
    if (isOpen) {
      fetchPlans();
    }
  }, [isOpen, fetchPlans]);

  // Sync selected plan when opened
  useEffect(() => {
    if (initialPlanId) {
      setSelectedPlanId(initialPlanId);
    }
  }, [initialPlanId, isOpen]);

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

  if (!isOpen) return null;

  const currentPlan =
    dynamicPlanDetails[selectedPlanId] || PLAN_DETAILS[selectedPlanId] || PLAN_DETAILS.connect;
  const IconComponent = currentPlan.icon;
  const isAutoRenew = autoRenewMap[selectedPlanId] ?? true;

  const handleToggleAutoRenew = () => {
    // If currently true, user is clicking to turn off -> mode="disable"
    // If currently false, user is clicking to turn on -> mode="enable"
    setPendingAutoRenewMode(isAutoRenew ? "disable" : "enable");
    setIsAutoRenewModalOpen(true);
  };

  const handleConfirmAutoRenew = () => {
    const nextVal = pendingAutoRenewMode === "enable";
    setAutoRenewMap((prev) => ({ ...prev, [selectedPlanId]: nextVal }));
    addToast(
      nextVal
        ? `Auto-renewal enabled for ${currentPlan.name}.`
        : `Auto-renewal turned off for ${currentPlan.name}.`,
      nextVal ? "success" : "info"
    );
  };

  const handleRenewPlan = () => {
    if (onRenewPlan) {
      onRenewPlan(selectedPlanId);
    } else {
      addToast(`Initiating renewal for ${currentPlan.name}...`, "success");
    }
  };

  const handleChangePlan = () => {
    addToast(`Opening plan options for ${currentPlan.name}...`, "info");
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-['Plus_Jakarta_Sans'] antialiased">
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer slide-over container on the right */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10 z-50">
        <div className="w-screen max-w-md sm:max-w-lg bg-[#060B16] border-l border-slate-800/90 text-slate-100 flex flex-col shadow-2xl animate-in slide-in-from-right duration-300">
          
          {/* Drawer Header */}
          <div className="p-5 sm:p-6 border-b border-slate-800/80 flex items-start justify-between shrink-0">
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                  Plan Details
                </h3>
                {isLoadingPlans && (
                  <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                View complete details of your purchased plans, features and user limits.
              </p>
            </div>

            <div className="flex items-center space-x-2 shrink-0 ml-3">
              <button
                type="button"
                onClick={() => fetchPlans()}
                disabled={isLoadingPlans}
                title="Refresh plan details"
                className="p-1.5 rounded-xl bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingPlans ? "animate-spin text-blue-400" : ""}`} />
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="p-1.5 rounded-xl bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {/* Plan Switcher Segmented Tabs */}
            <div className="grid grid-cols-3 p-1 rounded-xl bg-[#090F1E] border border-slate-800/90 gap-1">
              {(["connect", "insight", "whatsapp"] as PlanTabId[]).map((tabId) => {
                const plan = dynamicPlanDetails[tabId] || PLAN_DETAILS[tabId];
                const isActive = selectedPlanId === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setSelectedPlanId(tabId)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold text-center transition-all cursor-pointer truncate ${
                      isActive
                        ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 font-bold"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {plan.name}
                  </button>
                );
              })}
            </div>

            {/* Plan Overview Card */}
            <div className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-4 sm:p-5 space-y-4 shadow-md">
              <div className="flex items-center space-x-3.5">
                <div
                  className={`w-11 h-11 rounded-xl ${currentPlan.iconBg} flex items-center justify-center text-white shadow-md shrink-0`}
                >
                  <IconComponent className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center space-x-2">
                    <h4 className="text-base font-bold text-white tracking-tight truncate">
                      {currentPlan.name}
                    </h4>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold shrink-0">
                      Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                    {currentPlan.subtitle}
                  </p>
                </div>
              </div>

              {/* Users Stats Grid */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800/70 text-xs">
                {/* Total Users */}
                <div>
                  <div className="flex items-center space-x-1 text-[11px] text-slate-400">
                    <Calendar className="w-3 h-3 text-slate-500" />
                    <span>Total Users</span>
                  </div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {currentPlan.totalSeats}
                  </div>
                </div>

                {/* Assigned */}
                <div>
                  <div className="flex items-center space-x-1 text-[11px] text-slate-400">
                    <User className="w-3 h-3 text-slate-500" />
                    <span>Assigned</span>
                  </div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {currentPlan.assignedSeats}
                  </div>
                </div>

                {/* Available with Mini Progress Bar */}
                <div>
                  <div className="flex items-center space-x-1 text-[11px] text-slate-400">
                    <User className="w-3 h-3 text-slate-500" />
                    <span>Available</span>
                  </div>
                  <div className="flex items-center space-x-1.5 mt-0.5">
                    <span className="text-base font-bold text-white">
                      {currentPlan.availableSeats}
                    </span>
                    <div className="w-10 sm:w-12 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{
                          width: `${Math.round(
                            (currentPlan.assignedSeats / currentPlan.totalSeats) * 100
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {currentPlan.assignedSeats}/{currentPlan.totalSeats}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Plan Features Checklist */}
            <div className="space-y-2.5">
              <h5 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Plan Features
              </h5>
              <div className="space-y-2">
                {currentPlan.features.map((feature, idx) => (
                  <div key={idx} className="flex items-center space-x-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 fill-emerald-500/20 shrink-0" />
                    <span className="leading-tight">{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Plan Metadata Details */}
            <div className="rounded-2xl bg-[#080E1C] border border-slate-800/80 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>Billing Cycle</span>
                </div>
                <span className="font-semibold text-white">{currentPlan.billingCycle}</span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>Plan Activated On</span>
                </div>
                <span className="font-semibold text-white">{currentPlan.activatedOn}</span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <div className="flex items-center space-x-2 text-slate-400">
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Next Renewal On</span>
                </div>
                <span className="font-semibold text-white">{currentPlan.nextRenewalOn}</span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <div className="flex items-center space-x-2 text-slate-400">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>User Limit</span>
                </div>
                <span className="font-semibold text-white">{currentPlan.userLimit}</span>
              </div>
            </div>

            {/* Renewal Actions Buttons */}
            <div className="space-y-2.5">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-200">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Renewal Actions</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleRenewPlan}
                  className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center space-x-2 shadow-md shadow-blue-600/30 transition-all cursor-pointer active:scale-95"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Renew Plan</span>
                </button>

                <button
                  type="button"
                  onClick={handleChangePlan}
                  className="py-2.5 px-3 rounded-xl bg-[#090F1E] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer active:scale-95"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Change Plan</span>
                </button>
              </div>
            </div>

            {/* Renewal Settings Box */}
            <div className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-4 space-y-3">
              <div className="flex items-center space-x-2 text-xs font-bold text-white">
                <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
                <span>Renewal Settings</span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-200">
                    <span>Auto-Renewal</span>
                    <Info className="w-3 h-3 text-slate-500" />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    Automatically renew this plan on {currentPlan.nextRenewalOn} using your authorized payment method; cancel anytime.
                  </p>
                </div>

                {/* Switch Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={isAutoRenew}
                  onClick={handleToggleAutoRenew}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 mt-1 ${
                    isAutoRenew ? "bg-blue-600" : "bg-slate-800"
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      isAutoRenew ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Bottom Callout Notice */}
            <div className="rounded-xl bg-[#080E1C]/80 border border-slate-800/80 p-3.5 flex items-start space-x-2.5 text-xs text-slate-400 leading-relaxed">
              <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                <Info className="w-3 h-3" />
              </div>
              <p>
                Similar details for {selectedPlanId === "connect" ? "Insight Plan and WhatsApp Plan" : selectedPlanId === "insight" ? "Connect Plan and WhatsApp Plan" : "Connect Plan and Insight Plan"} can be viewed by switching the tabs above.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Renewal Confirmation Card Modal */}
      <AutoRenewalModal
        isOpen={isAutoRenewModalOpen}
        onClose={() => setIsAutoRenewModalOpen(false)}
        mode={pendingAutoRenewMode}
        planName={currentPlan.name}
        renewalDate={currentPlan.nextRenewalOn}
        onConfirm={handleConfirmAutoRenew}
      />
    </div>
  );
}
