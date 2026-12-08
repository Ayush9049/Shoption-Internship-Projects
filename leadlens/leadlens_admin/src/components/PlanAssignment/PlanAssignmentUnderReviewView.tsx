"use client";

import React, { useState, useMemo } from "react";
import {
  Phone,
  FileText,
  Search,
  Check,
  Clock,
  User,
  Mail,
  Copy,
  CheckCircle2,
  Calendar,
  Layers,
  Lock,
  ChevronDown,
  Info,
  RefreshCw,
  Sun,
  Moon,
  Bell,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { OrganizationDetailsResponse } from "@/types/auth";
import { PlanDetailsDrawer, PlanTabId } from "./PlanDetailsDrawer";
import { RenewPlanModal } from "./RenewPlanModal";

export function ConnectPlanLogo({ className = "w-5 h-5 text-white" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.46.57 3.58a1 1 0 01-.24 1.01l-2.21 2.2z" />
    </svg>
  );
}

export function InsightPlanLogo({ className = "w-5 h-5 text-white" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      {/* 3 vertical pill bars: Left (short), Center (tallest), Right (medium) */}
      <rect x="4.25" y="13" width="3.5" height="7" rx="1.75" />
      <rect x="10.25" y="4" width="3.5" height="16" rx="1.75" />
      <rect x="16.25" y="9" width="3.5" height="11" rx="1.75" />
    </svg>
  );
}

export function WhatsAppPlanLogo({ className = "w-5 h-5 text-white" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.32a8.19 8.19 0 01-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 012.41 5.83c.02 4.54-3.68 8.24-8.22 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.09-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43s-.56-1.34-.76-1.84c-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.84-.86 2.05s.88 2.38 1 2.55c.12.17 1.74 2.66 4.21 3.73.59.25 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.3z" />
    </svg>
  );
}

interface PlanItem {
  id: string;
  name: string;
  type: "connect" | "insight" | "whatsapp";
  description: string;
  users: string;
  billingCycle: string;
  cycleIconType: "calendar" | "layers";
  statusText: string;
  iconBg: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SUBSCRIBED_PLANS: PlanItem[] = [
  {
    id: "connect",
    name: "Connect",
    type: "connect",
    description: "Manage outbound & inbound calls with a powerful dialer.",
    users: "10 Users",
    billingCycle: "Monthly",
    cycleIconType: "calendar",
    statusText: "Awaiting activation",
    iconBg: "bg-[#0167FF]",
    icon: ConnectPlanLogo,
  },
  {
    id: "insight",
    name: "Insight",
    type: "insight",
    description: "Get call analytics, reporting and team performance insights.",
    users: "5 Users",
    billingCycle: "Monthly",
    cycleIconType: "calendar",
    statusText: "Awaiting activation",
    iconBg: "bg-[#06966A]",
    icon: InsightPlanLogo,
  },
  {
    id: "whatsapp",
    name: "WhatsApp Plan",
    type: "whatsapp",
    description: "Engage leads and customers on WhatsApp at scale.",
    users: "10 Users",
    billingCycle: "Usage Based",
    cycleIconType: "layers",
    statusText: "Awaiting activation",
    iconBg: "bg-[#10B981]",
    icon: WhatsAppPlanLogo,
  },
];

interface PlanAssignmentUnderReviewViewProps {
  showHeaderBar?: boolean;
  accountDetails?: OrganizationDetailsResponse;
}

export function PlanAssignmentUnderReviewView({
  showHeaderBar = true,
  accountDetails,
}: PlanAssignmentUnderReviewViewProps) {
  const { session, addToast } = useSession();
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Derive plans from accountDetails if available, fallback to mock SUBSCRIBED_PLANS
  const effectivePlans: PlanItem[] = useMemo(() => {
    if (accountDetails?.subscribed_products && accountDetails.subscribed_products.length > 0) {
      return accountDetails.subscribed_products.map((p, index) => {
        const lowerName = (p.name || "").toLowerCase();
        let type: "connect" | "insight" | "whatsapp" = "connect";
        let icon = ConnectPlanLogo;
        let iconBg = "bg-[#0167FF]";

        if (lowerName.includes("insight") || p.icon?.includes("chart") || p.icon?.includes("bar")) {
          type = "insight";
          icon = InsightPlanLogo;
          iconBg = "bg-[#06966A]";
        } else if (lowerName.includes("whatsapp") || p.icon?.includes("message")) {
          type = "whatsapp";
          icon = WhatsAppPlanLogo;
          iconBg = "bg-[#10B981]";
        }

        const uniqueId = p.plan_id ? `plan-${p.plan_id}` : `${type}-${index}`;
        const isLayers = (p.billing_cycle || "").toLowerCase().includes("usage");

        return {
          id: uniqueId,
          name: p.name,
          type,
          description: p.description,
          users: `${p.seats} Users`,
          billingCycle: p.billing_cycle,
          cycleIconType: isLayers ? ("layers" as const) : ("calendar" as const),
          statusText: p.status_message || "Awaiting activation",
          iconBg,
          icon,
        };
      });
    }
    return SUBSCRIBED_PLANS;
  }, [accountDetails?.subscribed_products]);

  // Plan Details Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerPlanId, setDrawerPlanId] = useState<PlanTabId>("connect");

  // Renew Plan Modal state
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [renewPlanId, setRenewPlanId] = useState<PlanTabId>("connect");

  const handleOpenPlanDetails = (planId: PlanTabId) => {
    setDrawerPlanId(planId);
    setIsDrawerOpen(true);
  };

  const handleOpenRenewModal = (planId: PlanTabId) => {
    setIsDrawerOpen(false); // Closes drawer
    setRenewPlanId(planId);
    setIsRenewModalOpen(true); // Opens card popup
  };

  const handleCopy = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    addToast(`${label} copied to clipboard!`, "success");
    setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  const filteredPlans = selectedFilter === "all"
    ? effectivePlans
    : effectivePlans.filter((p) => p.id === selectedFilter);

  const reviewTitle = accountDetails?.review_status?.title || "Your account is under review";
  const reviewMessage = accountDetails?.review_status?.message || "We're verifying your organization details and purchased plans. Your plans will be activated after approval.";
  const reviewBadge = accountDetails?.review_status?.badge || "Under Review";

  const userInitial = session?.user?.full_name
    ? session.user.full_name.charAt(0).toUpperCase()
    : "A";

  return (
    <div className={`w-full ${showHeaderBar ? "min-h-screen bg-[#030712]" : ""} text-slate-100 flex flex-col font-['Plus_Jakarta_Sans'] antialiased`}>
      {/* Top Header Bar */}
      {showHeaderBar && (
        <header className="w-full border-b border-slate-800/80 bg-[#060B16] px-4 sm:px-8 py-3 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center space-x-1.5 mb-0.5">
              <span className="w-1 h-3 bg-blue-500 rounded-sm inline-block" />
              <span className="text-[10px] font-mono font-bold tracking-wider text-blue-400 uppercase">
                LEADLENS CONSOLE
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Plan Assignment
            </h1>
          </div>

          <div className="flex items-center space-x-2.5 sm:space-x-3">
            {/* Sync / Refresh */}
            <button
              type="button"
              onClick={() => addToast("Refreshed account status", "info")}
              title="Refresh"
              className="p-2 rounded-xl bg-[#090F1E] border border-slate-800/90 hover:bg-[#101A33] text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            {/* Live Indicator Pill */}
            <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold cursor-pointer select-none">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live</span>
              <ChevronDown className="w-3 h-3 text-emerald-400/80 ml-0.5" />
            </div>

            {/* Theme Toggle Button */}
            <div className="hidden sm:flex items-center p-1 rounded-full bg-[#090F1E] border border-slate-800 text-xs">
              <span className="p-1 text-slate-400">
                <Sun className="w-3.5 h-3.5" />
              </span>
              <span className="p-1 rounded-full bg-blue-600 text-white shadow-sm">
                <Moon className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* Notification Bell */}
            <div className="relative p-2 rounded-xl bg-[#090F1E] border border-slate-800/90 text-slate-300 cursor-pointer">
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-red-500 ring-2 ring-[#090F1E]" />
            </div>

            {/* Profile Avatar Pill */}
            <div className="flex items-center space-x-1.5 p-1 rounded-full bg-[#0E1626] border border-slate-800 cursor-pointer">
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-inner">
                {userInitial}
              </div>
              <ChevronDown className="w-3 h-3 text-slate-400 mr-1" />
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area */}
      <main className={`flex-1 w-full max-w-7xl mx-auto ${showHeaderBar ? "px-4 sm:px-8 py-6 sm:py-8" : "px-0 py-2"} space-y-6`}>
        {/* Title & Description */}
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Plan Assignment
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Assign your purchased plans to users in your organization.
          </p>
        </div>

        {/* Subscribed Products Section Header with Dropdown */}
        <div className="flex items-center justify-between pt-2">
          <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Your Subscribed Products
          </h3>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-[#090F1E] hover:bg-[#0E172C] border border-slate-800 text-xs font-semibold text-slate-200 transition-colors cursor-pointer shadow-sm"
            >
              <span>{selectedFilter === "all" ? "All Plans" : effectivePlans.find(p => p.id === selectedFilter)?.name || "Filter"}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 mt-2 w-44 rounded-xl bg-[#090F1E] border border-slate-800 shadow-2xl py-1 z-30 animate-in fade-in zoom-in-95 duration-150">
                <button
                  type="button"
                  onClick={() => { setSelectedFilter("all"); setIsFilterOpen(false); }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-slate-800/60 ${selectedFilter === "all" ? "text-blue-400 bg-blue-500/10" : "text-slate-300"}`}
                >
                  <span>All Plans</span>
                  {selectedFilter === "all" && <Check className="w-3.5 h-3.5 text-blue-400" />}
                </button>
                {effectivePlans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => { setSelectedFilter(plan.id); setIsFilterOpen(false); }}
                    className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-slate-800/60 ${selectedFilter === plan.id ? "text-blue-400 bg-blue-500/10" : "text-slate-300"}`}
                  >
                    <span>{plan.name}</span>
                    {selectedFilter === plan.id && <Check className="w-3.5 h-3.5 text-blue-400" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ACCOUNT UNDER REVIEW BANNER CARD */}
        <section className="rounded-2xl bg-[#080E1C] border border-slate-800/90 shadow-2xl p-5 sm:p-7 relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Left 2 Columns: Notice & Process Timeline */}
            <div className="lg:col-span-2 space-y-6">
              {/* Alert Notice Header */}
              <div className="flex items-start space-x-3.5">
                <div className="w-7 h-7 rounded-full bg-amber-500 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20 mt-0.5 select-none">
                  <svg viewBox="0 0 20 20" className="w-4 h-4 fill-slate-950" aria-hidden="true">
                    {/* Centered straight dot */}
                    <circle cx="10" cy="5.2" r="1.3" />
                    {/* Centered straight vertical stem */}
                    <rect x="8.7" y="8" width="2.6" height="6.6" rx="1.3" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-bold text-amber-500 tracking-tight">
                    {reviewTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                    {reviewMessage}
                  </p>
                </div>
              </div>

              {/* Subtle Horizontal Divider */}
              <div className="border-t border-slate-800/80 pt-5">
                <span className="text-xs font-semibold text-slate-200 block mb-5">
                  Review Process
                </span>

                {/* Stepper Timeline */}
                <div className="flex items-center justify-between max-w-xl">
                  {/* Step 1: Details Submitted (Completed) */}
                  <div className="flex flex-col items-center text-center space-y-2 shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#101C36] border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-sm">
                      <FileText className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-200">Details Submitted</p>
                      <p className="text-[11px] text-slate-400 font-medium">Completed</p>
                    </div>
                  </div>

                  {/* Connector Line 1 */}
                  <div className="flex-1 h-0.5 bg-slate-700/80 mx-2 -mt-5" />

                  {/* Step 2: Under Review (InProgress) */}
                  <div className="flex flex-col items-center text-center space-y-2 shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#142952] border-2 border-[#2F80ED] flex items-center justify-center text-[#2F80ED] shadow-lg shadow-blue-500/25">
                      <Search className="w-4 h-4 text-[#2F80ED]" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">Under Review</p>
                      <p className="text-[11px] text-blue-400 font-semibold">InProgress</p>
                    </div>
                  </div>

                  {/* Connector Line 2 */}
                  <div className="flex-1 h-0.5 bg-slate-800 mx-2 -mt-5" />

                  {/* Step 3: Plan Activation (Awaiting) */}
                  <div className="flex flex-col items-center text-center space-y-2 shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#0D1527] border border-slate-800 flex items-center justify-center text-slate-600">
                      <Check className="w-4 h-4 text-slate-600" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-400">Plan Activation</p>
                      <p className="text-[11px] text-slate-500">After approval</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Support & Assistance Card */}
            <div className="lg:col-span-1 rounded-xl bg-[#060B16] border border-slate-800/80 p-4 sm:p-5 flex flex-col justify-between space-y-3 shadow-lg">
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">Need assistance?</h4>
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-400 text-[11px] font-semibold">
                    <Clock className="w-3 h-3 text-amber-400" />
                    <span>{reviewBadge}</span>
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                  Reach out to our support team for any updates on your account review or plan activation.
                </p>
              </div>

              {/* Contact Information List */}
              <div className="p-3.5 rounded-xl bg-[#090F1E] border border-slate-800/70 space-y-3">
                {/* Support Contact */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2 text-slate-400">
                    <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="text-[11px]">Support Contact</span>
                  </div>
                  <span className="font-semibold text-white text-[11px]">LeadLens Support Team</span>
                </div>

                {/* Official Email */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2 text-slate-400">
                    <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="text-[11px]">Official Email</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("support@leadlens.ai", "email", "Email")}
                    className="inline-flex items-center space-x-1 text-blue-400 hover:text-blue-300 font-semibold text-[11px] cursor-pointer"
                    title="Click to copy email"
                  >
                    <span>support@leadlens.ai</span>
                    {copiedKey === "email" ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 ml-0.5" />
                    ) : (
                      <Copy className="w-3 h-3 text-blue-400/80 ml-0.5" />
                    )}
                  </button>
                </div>

                {/* Contact Number */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2 text-slate-400">
                    <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="text-[11px]">Contact Number</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("+919876543210", "phone", "Phone number")}
                    className="inline-flex items-center space-x-1 text-blue-400 hover:text-blue-300 font-semibold text-[11px] cursor-pointer"
                    title="Click to copy phone number"
                  >
                    <span>+91 9876543210</span>
                    {copiedKey === "phone" ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 ml-0.5" />
                    ) : (
                      <Copy className="w-3 h-3 text-blue-400/80 ml-0.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SUBSCRIBED PRODUCT CARDS GRID */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-1">
          {filteredPlans.map((plan, index) => {
            const IconComponent = plan.icon;
            return (
              <div
                key={plan.id || `plan-${index}`}
                onClick={() => handleOpenPlanDetails(plan.type as PlanTabId)}
                className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-5 flex flex-col justify-between space-y-4 shadow-xl hover:border-blue-500/50 hover:shadow-2xl transition-all cursor-pointer group"
              >
                {/* Card Top: Icon, Title & Badge */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      <div className={`w-10 h-10 rounded-xl ${plan.iconBg} flex items-center justify-center text-white shadow-md shadow-black/30 shrink-0`}>
                        <IconComponent className="w-5 h-5 text-white" />
                      </div>
                      <h4 className="text-base font-bold text-white tracking-tight">
                        {plan.name}
                      </h4>
                    </div>

                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400 text-[10px] font-semibold shrink-0">
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span>Pending Activation</span>
                    </span>
                  </div>

                  {/* Plan Description */}
                  <p className="text-xs text-slate-400 leading-relaxed min-h-[36px]">
                    {plan.description}
                  </p>
                </div>

                {/* Plan Metadata & Awaiting Status */}
                <div className="pt-2 border-t border-slate-800/60 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                    <div className="flex items-center space-x-1.5">
                      <User className="w-3.5 h-3.5 text-slate-500" />
                      <span>{plan.users}</span>
                    </div>

                    <div className="flex items-center space-x-1.5">
                      {plan.cycleIconType === "calendar" ? (
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span>{plan.billingCycle}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5 text-xs text-slate-400">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>{plan.statusText}</span>
                  </div>
                </div>

                {/* Disabled / Awaiting Action Button */}
                <button
                  type="button"
                  disabled
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0D1527] border border-slate-800 text-slate-400 text-xs font-semibold flex items-center justify-center space-x-2 cursor-not-allowed select-none shadow-inner"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Activate Soon</span>
                </button>
              </div>
            );
          })}
        </section>
      </main>

      {/* Plan Details Right Drawer */}
      <PlanDetailsDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        initialPlanId={drawerPlanId}
        onRenewPlan={handleOpenRenewModal}
      />

      {/* Renew Plan Card Popup Modal */}
      <RenewPlanModal
        isOpen={isRenewModalOpen}
        onClose={() => setIsRenewModalOpen(false)}
        planId={renewPlanId}
        numericPlanId={renewPlanId === "connect" ? 4 : renewPlanId === "insight" ? 2 : 3}
      />
    </div>
  );
}
