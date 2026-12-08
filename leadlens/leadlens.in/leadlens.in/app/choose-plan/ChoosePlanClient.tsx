"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import LeadLensLogo from "../components/shared/LeadLensLogo";
import { Navbar } from "../components/shared/Navbar";
import PricingFaqSection from "../components/home/PricingFaqSection";
import Footer from "../components/Footer";
import { useCart, WhatsAppIcon } from "../lib/cart";
import { setRegistrationCompleted } from "../lib/user";
import {
  Phone,
  MessageSquare,
  Sparkles,
  Layers,
  Check,
  X,
  ArrowRight,
  ArrowUpRight,
  Box,
  Calendar,
  Smartphone,
  ShoppingCart,
  Info,
} from "lucide-react";

interface PlanItem {
  id: string;
  name: string;
  badge: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  icon: React.ElementType;
  iconBg: string;
  iconBorder: string;
  iconColor: string;
  description: string;
  monthlyUnitPrice: number | null;
  yearlyUnitPrice: number | null;
  popular?: boolean;
  features: string[];
}

const plans: PlanItem[] = [
  {
    id: "connect",
    name: "Connect",
    badge: "Basic",
    badgeBg: "bg-[#0E203C]",
    badgeBorder: "border-[#1D3E74]",
    badgeText: "text-[#60A5FA]",
    icon: Phone,
    iconBg: "bg-[#0D244D]",
    iconBorder: "border-[#1E4D99]",
    iconColor: "text-[#60A5FA]",
    description: "Manage calls and customer leads in one place.",
    monthlyUnitPrice: 499,
    yearlyUnitPrice: 399,
    features: ["Call Records", "Lead Management"],
  },
  {
    id: "insight",
    name: "Insight",
    badge: "Growth",
    badgeBg: "bg-[#0E2820]",
    badgeBorder: "border-[#1B563E]",
    badgeText: "text-[#34D399]",
    icon: MessageSquare,
    iconBg: "bg-[#0A261D]",
    iconBorder: "border-[#144F3A]",
    iconColor: "text-[#10B981]",
    description: "Everything in Connect, plus WhatsApp communication.",
    monthlyUnitPrice: 1999,
    yearlyUnitPrice: 1599,
    features: ["Call Records", "Lead Management", "WhatsApp Plan"],
  },
  {
    id: "intelligence",
    name: "Intelligence",
    badge: "Advanced",
    badgeBg: "bg-[#132C5E]",
    badgeBorder: "border-[#3B82F6]/40",
    badgeText: "text-[#60A5FA]",
    icon: Calendar,
    iconBg: "bg-[#0D244D]",
    iconBorder: "border-[#1E4D99]",
    iconColor: "text-[#60A5FA]",
    description: "Connect and insight, with AI-powered conversation intelligence.",
    monthlyUnitPrice: 2999,
    yearlyUnitPrice: 2399,
    popular: true,
    features: [
      "Call Records",
      "Lead Management",
      "WhatsApp Plan",
      "AI Sentiment Analysis",
    ],
  },
  {
    id: "whatsapp",
    name: "WhatsApp Plan",
    badge: "Usage Based",
    badgeBg: "bg-[#03291E]",
    badgeBorder: "border-[#00C278]/40",
    badgeText: "text-[#00E599]",
    icon: WhatsAppIcon,
    iconBg: "bg-[#25D366]",
    iconBorder: "border-[#25D366]",
    iconColor: "text-white",
    description: "Run WhatsApp campaigns at your own scale.",
    monthlyUnitPrice: 500,
    yearlyUnitPrice: 400,
    features: [
      "Easy WhatsApp Campaign Management",
      "Custom Message Templates",
      "Bulk Message Broadcasting",
      "Scheduled Message Delivery",
      "Interactive Carousel Messages",
    ],
  },
];

export interface ChoosePlanClientProps {
  useNavbar?: boolean;
  showFaqAndFooter?: boolean;
}

export default function ChoosePlanClient({
  useNavbar = false,
  showFaqAndFooter = false,
}: ChoosePlanClientProps = {}) {
  const {
    quantities,
    isYearly,
    isWhatsAppSelected,
    selectedPlans,
    planSubtotal,
    changeQuantity,
    setQuantity,
    togglePlan,
    toggleWhatsApp,
    setIsYearly,
    switchBillingCycle,
  } = useCart();
  const [activePlanId, setActivePlanId] = useState<string>("intelligence");
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);

  // Local card counter state: allows selecting seats/plans on the card before adding to cart
  const [cardCounts, setCardCounts] = useState<Record<string, number>>({});

  const handleCardCounterChange = (planId: string, delta: number) => {
    setActivePlanId(planId);
    setCardCounts((prev) => {
      const current = prev[planId] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [planId]: next };
    });
  };

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/cart/items
  // Description: Adds selected quantity of seats/plans into user's persistent server-side cart.
  // Request payload: { planId: string, quantity: number, billingCycle: "monthly" | "yearly" }
  // Response schema: { success: boolean, cartItemCount: number, subtotal: number }
  // =========================================================================
  const handleAddToCart = (planId: string) => {
    setActivePlanId(planId);
    const countToAdd = cardCounts[planId] && cardCounts[planId] > 0 ? cardCounts[planId] : 1;
    const activeCycle = isYearly ? "yearly" : "monthly";

    changeQuantity(planId, countToAdd, activeCycle);

    // Reset the card counter back to 0 as requested
    setCardCounts((prev) => ({
      ...prev,
      [planId]: 0,
    }));
  };

  const handleTopCycleToggle = (yearly: boolean) => {
    setIsYearly(yearly);
  };

  const handleQuantityChange = (planId: string, delta: number) => {
    setActivePlanId(planId);
    const activeCycle = isYearly ? "yearly" : "monthly";
    changeQuantity(planId, delta, activeCycle);
  };

  const handleToggleCardSelection = (planId: string) => {
    setActivePlanId(planId);
    const activeCycle = isYearly ? "yearly" : "monthly";

    if (planId === "whatsapp") {
      const isWaSelected =
        Boolean(isWhatsAppSelected) ||
        (quantities.whatsapp || 0) > 0 ||
        (quantities.whatsapp_monthly || 0) > 0 ||
        (quantities.whatsapp_yearly || 0) > 0;

      if (isWaSelected) {
        setQuantity("whatsapp", 0, activeCycle);
      } else {
        setQuantity("whatsapp", 1, activeCycle);
      }
      return;
    }

    const currentQty = quantities[`${planId}_${activeCycle}`] || 0;
    if (currentQty <= 0) {
      setQuantity(planId, 1, activeCycle);
    } else {
      setQuantity(planId, 0, activeCycle);
    }
  };

  const handleCardClick = (planId: string) => {
    handleToggleCardSelection(planId);
  };

  const totalAmount = planSubtotal;

  React.useEffect(() => {
    // When on plan selection screen, ensure registration is marked active
    setRegistrationCompleted(true);
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#040814] text-white selection:bg-[#0066FF] selection:text-white w-full overflow-x-hidden">
      {/* ── Ambient Background Glows ── */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <div className="absolute left-1/2 top-24 -translate-x-1/2 w-[900px] h-[550px] bg-gradient-to-b from-[#0066FF]/14 via-[#00C2FF]/6 to-transparent rounded-full blur-[140px]" />
        <div className="absolute right-0 bottom-0 w-[500px] h-[400px] bg-[#00C2FF]/6 rounded-full blur-[120px]" />
      </div>

      {/* ── Top Header Bar ── */}
      {useNavbar ? (
        <Navbar />
      ) : (
        <header className="relative w-full h-16 sm:h-[72px] z-30 flex items-center border-b border-white/[0.06] bg-[#050813]/70 backdrop-blur-md">
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
            <LeadLensLogo imageClassName="h-7 sm:h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-105" />

            {/* Right badge: Super Admin View & Cart */}
            <div className="flex items-center gap-3">
              <Link
                href="/cart"
                aria-label="View shopping cart"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#071328]/90 border border-white/10 hover:border-[#00C2FF]/40 text-slate-200 hover:text-white transition-all cursor-pointer shadow-sm"
              >
                <ShoppingCart size={13} className="text-[#38BDF8]" />
                <span className="hidden xs:inline">Cart</span>
                <span className="w-4 h-4 rounded-full bg-[#0066FF] text-white text-[9.5px] font-bold flex items-center justify-center">
                  {selectedPlans.length}
                </span>
              </Link>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#071328]/90 border border-[#00C2FF]/30 text-white shadow-[0_0_15px_rgba(0,194,255,0.15)]">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]" />
                </span>
                <span className="text-[11px] font-bold tracking-wider text-slate-200 uppercase">
                  SUPER ADMIN VIEW
                </span>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* ── Main Content Area ── */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-36 sm:pb-40 z-10 relative ${
          useNavbar ? "pt-28 sm:pt-36 lg:pt-40" : "pt-8 sm:pt-12"
        }`}
      >
        {/* Headline & Subtitle */}
        <div className="text-center max-w-2xl mx-auto mb-7">
          <motion.h1
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-2xl sm:text-4xl lg:text-[40px] font-extrabold text-white tracking-tight leading-[1.18]"
          >
            Choose the{" "}
            <span className="text-[#00C2FF] bg-gradient-to-r from-[#00C2FF] via-[#7DD3FC] to-[#00C2FF] bg-clip-text text-transparent">
              Right Plan
            </span>{" "}
            for Your
            <br />
            Organization
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mt-3 text-xs sm:text-sm text-slate-400 font-normal leading-relaxed"
          >
            Add one or more plans, set the required quantity, and continue to your cart.
          </motion.p>

          {/* Billing Cycle Toggle */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.15 }}
            className="flex justify-center mt-6"
          >
            <div className="relative inline-flex items-center bg-[#071020]/90 border border-white/10 p-1 rounded-full shadow-[0_4px_25px_rgba(0,102,255,0.25)] backdrop-blur-md">
              <button
                type="button"
                onClick={() => handleTopCycleToggle(false)}
                className={`relative z-10 px-5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer select-none active:scale-95 ${!isYearly ? "text-white" : "text-slate-400 hover:text-white"
                  }`}
              >
                {!isYearly && (
                  <motion.div
                    layoutId="choosePlanBillingCycle"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-full bg-[#0066FF] shadow-[0_0_15px_rgba(0,102,255,0.6)]"
                  />
                )}
                <span className="relative z-10">Monthly</span>
              </button>

              <button
                type="button"
                onClick={() => handleTopCycleToggle(true)}
                className={`relative z-10 px-4 sm:px-5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 cursor-pointer select-none active:scale-95 ${isYearly ? "text-white" : "text-slate-400 hover:text-white"
                  }`}
              >
                {isYearly && (
                  <motion.div
                    layoutId="choosePlanBillingCycle"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-full bg-[#0066FF] shadow-[0_0_15px_rgba(0,102,255,0.6)]"
                  />
                )}
                <span className="relative z-10">Annually</span>
                <span className="relative z-10 text-[#10B981] text-[10.5px] font-bold">
                  Save 20%
                </span>
              </button>
            </div>
          </motion.div>
        </div>

        {/* ── 4 Plan Cards Grid (2x2 on iPad / tablets, 4 columns on desktop) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-5.5 xl:gap-5 items-stretch pt-2 max-w-6xl xl:max-w-7xl mx-auto">
          {plans.map((plan, idx) => {
            const Icon = plan.icon;
            const activeCycle = isYearly ? "yearly" : "monthly";
            const isWa = plan.id === "whatsapp";
            const waSelected =
              Boolean(isWhatsAppSelected) ||
              (quantities.whatsapp || 0) > 0 ||
              (quantities.whatsapp_monthly || 0) > 0 ||
              (quantities.whatsapp_yearly || 0) > 0;

            const quantity = isWa
              ? (quantities[`whatsapp_${activeCycle}`] || (activeCycle === "monthly" ? quantities.whatsapp || 0 : 0) || (waSelected ? 1 : 0))
              : quantities[`${plan.id}_${activeCycle}`] || 0;
            const isSelected = isWa ? waSelected : quantity > 0;
            const unitPrice =
              isYearly
                ? plan.yearlyUnitPrice
                : plan.monthlyUnitPrice;

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className="h-full relative"
              >
                {/* Most Popular Floating Pill on Intelligence Card */}
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20">
                    <span className="bg-[#0066FF] border border-[#38BDF8]/40 text-white text-[9.5px] font-bold tracking-wide uppercase px-3 py-0.5 rounded-full shadow-[0_2px_14px_rgba(0,102,255,0.7)] flex items-center gap-1 whitespace-nowrap">
                      <Sparkles size={10} className="fill-white text-[#7DD3FC]" />
                      Most Popular
                    </span>
                  </div>
                )}

                <div
                  suppressHydrationWarning
                  onClick={() => {
                    handleCardClick(plan.id);
                  }}
                  className={`relative rounded-2xl flex flex-col justify-between p-4 sm:p-5 transition-all duration-300 h-full backdrop-blur-md cursor-pointer ${isSelected
                    ? "bg-[#07132B] border-2 border-[#0066FF] shadow-[0_0_30px_rgba(0,102,255,0.25)] ring-1 ring-[#0066FF]/40"
                    : "bg-[#060D1A]/90 border border-[#14233D] hover:border-[#204068] hover:bg-[#071224]"
                    }`}
                >
                  {/* Top: Icon + Selection Indicator */}
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div
                        className={`w-9 h-9 rounded-xl ${isWa
                          ? "rounded-full bg-[#25D366] text-white shadow-[0_0_15px_rgba(37,211,102,0.4)]"
                          : `${plan.iconBg} border ${plan.iconBorder}`
                          } flex items-center justify-center shrink-0 shadow-inner`}
                      >
                        <Icon
                          className={isWa ? "text-white" : plan.iconColor}
                          size={16}
                          strokeWidth={2}
                        />
                      </div>

                      {/* Selectable Checkbox Button */}
                      <button
                        type="button"
                        suppressHydrationWarning
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleCardSelection(plan.id);
                        }}
                        aria-label={`Select ${plan.name} plan`}
                        className={`w-5 h-5 rounded-full flex items-center justify-center transition-all cursor-pointer ${isSelected
                          ? "bg-[#0066FF] text-white shadow-[0_0_10px_rgba(0,102,255,0.6)]"
                          : "border border-slate-700/80 hover:border-slate-500 bg-transparent"
                          }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </button>
                    </div>

                    {/* Plan Header */}
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <h3 className="text-base font-bold text-white tracking-tight">
                        {plan.name}
                      </h3>
                      <span
                        className={`inline-block ${plan.badgeBg} ${plan.badgeText} border ${plan.badgeBorder} text-[9.5px] font-semibold px-2 py-0.5 rounded-md`}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    {/* Description */}
                    <p className="text-[11.5px] text-slate-400 leading-snug min-h-[32px] mb-3">
                      {plan.description}
                    </p>

                    {/* Price */}
                    <div className="mb-2 flex items-baseline gap-1.5 flex-wrap min-h-[32px]">
                      <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                        ₹{unitPrice!.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-slate-400 font-normal">
                        {isWa ? "/ month" : "/ user / month"}{" "}
                        {isYearly ? "(billed annually)" : ""}
                      </span>
                    </div>

                    {/* Divider Line */}
                    <div className="border-t border-white/[0.08] my-3.5" />

                    {/* Features List with Info Icon */}
                    <ul className="space-y-2.5 mb-5">
                      {plan.features.map((feat) => {
                        return (
                          <li
                            key={feat}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Check
                                size={13}
                                strokeWidth={3}
                                className="text-[#10B981] shrink-0"
                              />
                              <span className="text-slate-300 font-medium leading-snug">
                                {feat}
                              </span>
                            </div>
                            <Info
                              size={13}
                              onClick={(e) => e.stopPropagation()}
                              className="text-slate-500 hover:text-slate-300 transition-colors cursor-pointer shrink-0"
                            />
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Bottom: Quantity Counter & Add to Cart Button */}
                  <div className="pt-3 border-t border-white/[0.06] mt-auto flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">
                        {isWa ? "Quantity (Plans)" : "Quantity (Users)"}
                      </span>

                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1.5 bg-[#091528] border border-[#182F54] rounded-lg px-2 py-1 shadow-inner cursor-default"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCardCounterChange(plan.id, -1);
                          }}
                          disabled={(cardCounts[plan.id] || 0) <= 0}
                          aria-label={`Decrease ${plan.name} count`}
                          className="w-6 h-6 rounded flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-300 text-sm font-bold transition-all cursor-pointer select-none active:scale-95"
                        >
                          –
                        </button>
                        <span className="w-7 text-center text-xs font-bold text-white tabular-nums select-none">
                          {cardCounts[plan.id] || 0}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCardCounterChange(plan.id, 1);
                          }}
                          aria-label={`Increase ${plan.name} count`}
                          className="w-6 h-6 rounded flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 text-sm font-bold transition-all cursor-pointer select-none active:scale-95"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Card Button: Always "Add to Cart", pushes chosen quantity into cart and resets count to 0 */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToCart(plan.id);
                      }}
                      className="w-full py-2.5 rounded-xl border border-[#182F54] hover:border-[#0066FF]/60 bg-[#081224] hover:bg-[#0B1E38] text-white text-xs font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer select-none active:scale-[0.98] shadow-sm hover:shadow-[0_0_15px_rgba(0,102,255,0.2)]"
                    >
                      <ShoppingCart size={13} className="text-[#38BDF8]" />
                      <span>Add to Cart</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* ── Fixed Floating Sticky Bottom Bar ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed bottom-5 sm:bottom-6 left-1/2 -translate-x-1/2 w-full max-w-6xl px-4 z-40 pointer-events-auto"
        >
          <div className="rounded-2xl bg-[#061022]/95 border border-[#182E50] p-3.5 sm:px-6 sm:py-3.5 shadow-[0_12px_45px_rgba(0,0,0,0.85)] backdrop-blur-xl flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Left: Icon + Title + Description */}
            <div className="flex items-center gap-3 shrink-0 self-start md:self-auto">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0E203E] border border-[#1D3E74] flex items-center justify-center text-[#38BDF8] shrink-0 shadow-inner">
                <ShoppingCart size={17} strokeWidth={2} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white tracking-tight">
                  Selected Plans ({selectedPlans.length})
                </h4>
                <p className="text-[11px] text-slate-400">
                  Review your selection and proceed.
                </p>
              </div>
            </div>

            {/* Middle: Selected Plan Chips */}
            <div className="flex-1 flex items-center gap-2.5 overflow-x-auto py-1 max-w-full scrollbar-none w-full md:w-auto px-1 md:px-4">
              {selectedPlans.length > 0 ? (
                selectedPlans.map((item) => {
                  const Icon = item.icon;
                  const isWa = item.planId === "whatsapp" || item.id === "whatsapp";

                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#08152B] border border-[#193560] text-xs shrink-0 shadow-sm"
                    >
                      <div
                        className={`w-5 h-5 rounded-md ${isWa ? "bg-[#25D366] text-white" : item.iconBg
                          } flex items-center justify-center shrink-0`}
                      >
                        <Icon
                          size={12}
                          className={isWa ? "text-white" : item.iconColor}
                        />
                      </div>
                      <span className="font-semibold text-slate-200 whitespace-nowrap">
                        {item.name}{" "}
                        <span
                          className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded border ml-1 ${
                            item.billingCycle === "yearly"
                              ? "bg-[#0E2820] text-[#34D399] border-[#1B563E]"
                              : "bg-[#0E203C] text-[#60A5FA] border-[#1D3E74]"
                          }`}
                        >
                          {item.billingCycle === "yearly" ? "Annual" : "Monthly"}
                        </span>{" "}
                        <span className="text-slate-400 font-normal">
                          ({item.quantity} {item.quantity === 1 ? "user" : "users"})
                        </span>
                      </span>
                      <span className="font-bold text-white whitespace-nowrap">
                        ₹{item.total.toLocaleString("en-IN")}
                      </span>
                      {isWa && (
                        <span className="px-1.5 py-0.2 rounded bg-[#03291E] border border-[#00C278]/40 text-[9px] font-semibold text-[#00E599] whitespace-nowrap">
                          +Usage
                        </span>
                      )}
                    </div>
                  );
                })
              ) : (
                <span className="text-xs text-slate-500 italic">
                  No plan selected yet. Use the counters above to set user seats.
                </span>
              )}
            </div>

            {/* Right: Est Total + View Cart Button */}
            <div className="flex items-center justify-between md:justify-end gap-5 w-full md:w-auto shrink-0 border-t md:border-t-0 border-white/[0.06] pt-3 md:pt-0">
              <div className="text-left md:text-right">
                <span className="text-[10px] text-slate-400 block font-medium">
                  Est. Total (Monthly)
                </span>
                <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  ₹{planSubtotal.toLocaleString("en-IN")}
                </span>
              </div>

              <Link
                href="/cart"
                className="px-5 py-2.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs sm:text-sm font-bold shadow-[0_0_20px_rgba(0,102,255,0.6)] hover:shadow-[0_0_25px_rgba(0,102,255,0.8)] hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <span>View Cart ({selectedPlans.length})</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </motion.div>
      </main>

      {/* ── Optional Full-Width (100vw) FAQ and Footer for Pricing Route ── */}
      {showFaqAndFooter && (
        <div className="w-full relative z-10 border-t border-white/[0.06] mt-8 sm:mt-12">
          <PricingFaqSection />
          <Footer />
        </div>
      )}

      {/* ── Cart Confirmation Modal ── */}
      <AnimatePresence>
        {isCartModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartModalOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.25 }}
              className="relative w-full max-w-md rounded-2xl bg-[#071124] border border-[#182F54] p-6 shadow-2xl z-10 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto mb-4 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                <Check size={22} strokeWidth={3} />
              </div>

              <h3 className="text-lg font-bold text-white mb-1.5">
                Plans Added to Cart!
              </h3>
              <p className="text-xs text-slate-300 mb-5 leading-relaxed">
                Your selected licenses and workspace allocation have been staged.
              </p>

              <div className="rounded-xl bg-[#0A162B] border border-[#19335A] p-3.5 mb-5 text-left text-xs space-y-2">
                {selectedPlans.map((item) => {
                  const isWa = item.planId === "whatsapp" || item.id === "whatsapp";
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between"
                    >
                      <span className="text-slate-200 font-medium">
                        {item.name}{" "}
                        <span className="text-[#38BDF8] text-[10.5px]">
                          ({item.billingCycle === "yearly" ? "Annual" : "Monthly"})
                        </span>{" "}
                        ({item.quantity} {item.quantity === 1 ? "user" : "users"})
                      </span>
                      <span className="font-bold text-white">
                        ₹{item.total.toLocaleString("en-IN")}/mo
                      </span>
                    </div>
                  );
                })}

                {isWhatsAppSelected && !selectedPlans.some((p) => p.planId === "whatsapp" || p.id === "whatsapp") && (
                  <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[11px] text-[#00E599]">
                    <span>WhatsApp Plan Add-on</span>
                    <span>Usage-based</span>
                  </div>
                )}

                <div className="pt-2 border-t border-white/10 flex items-center justify-between font-bold text-white text-sm">
                  <span>Total Amount</span>
                  <span className="text-[#38BDF8]">
                    ₹{totalAmount.toLocaleString("en-IN")}/mo
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <Link
                  href="/cart"
                  className="w-full py-3 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs font-semibold shadow-[0_4px_20px_rgba(0,102,255,0.4)] transition-all flex items-center justify-center gap-1.5"
                >
                  <ShoppingCart size={14} />
                  <span>Go to Cart & Checkout</span>
                  <ArrowRight size={13} />
                </Link>

                <button
                  type="button"
                  onClick={() => setIsCartModalOpen(false)}
                  className="w-full py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-400 hover:text-white text-xs font-medium transition-all"
                >
                  Continue Browsing Plans
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
