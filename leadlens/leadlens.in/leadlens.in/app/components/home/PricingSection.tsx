"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import AppleSpotlightCard from "../shared/AppleSpotlightCard";
import {
  Check,
  ArrowRight,
  Phone,
  MessageSquare,
  Calendar,
  Layers,
  Info,
  Sparkles,
  Sliders,
  Wallet,
  LayoutTemplate,
  BarChart3,
  Settings,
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
  monthlyBasePrice: number | null;
  yearlyBasePrice: number | null;
  hasWhatsAppAddon?: boolean;
  popular?: boolean;
  features: string[];
  ctaText: string;
  ctaPrimary?: boolean;
}

const pricingPlans: PlanItem[] = [
  {
    id: "connect",
    name: "Connect",
    badge: "Basic",
    badgeBg: "bg-[#0F1E36]",
    badgeBorder: "border-slate-700/50",
    badgeText: "text-slate-400",
    icon: Phone,
    iconBg: "bg-[#0B1A30]",
    iconBorder: "border-[#163056]",
    iconColor: "text-[#38BDF8]",
    description: "Manage calls and customer leads in one place.",
    monthlyBasePrice: 499,
    yearlyBasePrice: 399,
    features: ["Call Records", "Lead Management"],
    ctaText: "Choose Connect",
  },
  {
    id: "insight",
    name: "Insight",
    badge: "Growth",
    badgeBg: "bg-[#092820]",
    badgeBorder: "border-[#10B981]/30",
    badgeText: "text-[#10B981]",
    icon: MessageSquare,
    iconBg: "bg-[#06241D]",
    iconBorder: "border-[#0A4535]",
    iconColor: "text-[#10B981]",
    description: "Everything in Connect, plus WhatsApp communication.",
    monthlyBasePrice: 1999,
    yearlyBasePrice: 1599,
    hasWhatsAppAddon: true,
    features: ["Call Records", "Lead Management", "WhatsApp Plan"],
    ctaText: "Choose Insight",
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
    monthlyBasePrice: 2999,
    yearlyBasePrice: 2399,
    hasWhatsAppAddon: true,
    popular: true,
    features: [
      "Call Records",
      "Lead Management",
      "WhatsApp Plan",
      "AI Sentiment Analysis",
    ],
    ctaText: "Choose Intelligence",
    ctaPrimary: true,
  },
  {
    id: "autopilot",
    name: "Autopilot",
    badge: "Enterprise",
    badgeBg: "bg-[#281646]",
    badgeBorder: "border-[#A855F7]/40",
    badgeText: "text-[#C084FC]",
    icon: Layers,
    iconBg: "bg-[#1F1135]",
    iconBorder: "border-[#3E1F6B]",
    iconColor: "text-[#A855F7]",
    description: "Tailored communication solutions for larger organisations.",
    monthlyBasePrice: null,
    yearlyBasePrice: null,
    features: [
      "All Intelligence features",
      "Higher usage & team support",
      "Custom integrations",
    ],
    ctaText: "Talk to Sales",
  },
];

export default function PricingSection() {
  const [isYearly, setIsYearly] = useState(false);
  const [isWhatsAppSelected, setIsWhatsAppSelected] = useState(false);

  // WhatsApp add-on value
  const whatsAppMonthlyFee = 500;
  const whatsAppYearlyFee = 400;
  const activeWhatsAppFee = isYearly ? whatsAppYearlyFee : whatsAppMonthlyFee;

  return (
    <section
      id="pricing"
      style={{
        background:
          "radial-gradient(69.92% 155.79% at 60% 20%, rgba(37, 99, 235, 0.18) 0%, rgba(37, 99, 235, 0) 65%), #060A16",
      }}
      className="relative w-full overflow-hidden pt-28 sm:pt-32 lg:pt-36 pb-20 sm:pb-24 scroll-mt-0"
    >
      {/* ── Ambient Background Lighting ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Soft center-blue glow behind popular card */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[550px] bg-gradient-to-b from-[#0066FF]/12 via-[#00C2FF]/8 to-transparent rounded-full blur-[140px] pointer-events-none" />

        {/* Ambient top & bottom stage blend gradients */}
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#060606] to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#060606] to-transparent pointer-events-none" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full z-10 relative">
        {/* ── Header: Eyebrow, Headline, Subtitle, Monthly/Annually Toggle ── */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
          {/* Eyebrow Pill */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="inline-block mb-3.5"
          >
            <span className="px-3.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold tracking-wider uppercase bg-[#0B1E3F]/90 border border-[#1D3A6F] text-[#3B82F6]">
              PRICING
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: -14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-[1.15]"
          >
            Simple and transparent pricing
            <br />
            for high-performing{" "}
            <span className="bg-gradient-to-r from-[#3B82F6] via-[#60A5FA] to-[#00C2FF] bg-clip-text text-transparent">
              sales teams.
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-3.5 text-sm sm:text-base text-slate-400 font-normal leading-relaxed max-w-xl mx-auto"
          >
            Choose a plan that fits your team&apos;s calling operations.
            <br className="hidden sm:block" />
            Upgrade anytime as you grow.
          </motion.p>

          {/* Billing Cycle Toggle */}
          <div className="flex justify-center mt-7">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="relative inline-flex items-center bg-[#071020]/90 border border-white/10 p-1 rounded-full shadow-[0_4px_25px_rgba(0,102,255,0.25)] backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => setIsYearly(false)}
                className={`relative z-10 px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer select-none active:scale-95 ${
                  !isYearly ? "text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {!isYearly && (
                  <motion.div
                    layoutId="billingCyclePill"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-full bg-[#0066FF] shadow-[0_0_20px_rgba(0,102,255,0.6)]"
                  />
                )}
                <span className="relative z-10">Monthly</span>
              </button>

              <button
                type="button"
                onClick={() => setIsYearly(true)}
                className={`relative z-10 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-1.5 cursor-pointer select-none active:scale-95 ${
                  isYearly ? "text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {isYearly && (
                  <motion.div
                    layoutId="billingCyclePill"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-full bg-[#0066FF] shadow-[0_0_20px_rgba(0,102,255,0.6)]"
                  />
                )}
                <span className="relative z-10">Annually</span>
                <span className="relative z-10 text-[#10B981] text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-[#10B981]/15 border border-[#10B981]/30">
                  Save 20%
                </span>
              </button>
            </motion.div>
          </div>
        </div>

        {/* ── 4 Plan Cards Grid (2-2 on Mobile & iPad, 4 in a row on Desktop) ── */}
        <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-2.5 xs:gap-3.5 sm:gap-4 lg:gap-4.5 xl:gap-5 items-stretch pt-3 sm:pt-4">
          {pricingPlans.map((plan, idx) => {
            const Icon = plan.icon;

            // Compute price with WhatsApp add-on if applicable
            let displayPrice = "Custom pricing";
            let hasPriceNumber = false;
            if (plan.monthlyBasePrice !== null) {
              const basePrice = isYearly
                ? plan.yearlyBasePrice!
                : plan.monthlyBasePrice;
              const addOn =
                plan.hasWhatsAppAddon && isWhatsAppSelected
                  ? activeWhatsAppFee
                  : 0;
              const total = basePrice + addOn;
              displayPrice = `₹ ${total.toLocaleString("en-IN")}`;
              hasPriceNumber = true;
            }

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="h-full"
              >
                <AppleSpotlightCard
                  spotlightColor={plan.popular ? "rgba(0, 102, 255, 0.22)" : "rgba(0, 194, 255, 0.12)"}
                  className={`group relative rounded-2xl flex flex-col justify-between p-3.5 xs:p-4 sm:p-6 transition-all duration-300 hover:-translate-y-2 cursor-pointer backdrop-blur-md h-full ${
                    plan.popular
                      ? "bg-[#07132B] border-2 border-[#0066FF] shadow-[0_0_35px_rgba(0,102,255,0.35)] ring-1 ring-[#0066FF]/40 hover:shadow-[0_0_45px_rgba(0,102,255,0.55)]"
                      : "bg-[#060D1A]/90 border border-[#14233D] hover:border-[#1E3A5F] hover:shadow-[0_8px_30px_rgba(0,102,255,0.15)] shadow-lg"
                  }`}
                >
                {/* Most Popular Floating Pill on Intelligence Card */}
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20">
                    <span className="bg-[#0066FF] border border-[#38BDF8]/40 text-white text-[9.5px] sm:text-[10.5px] font-bold tracking-wide uppercase px-3 py-0.5 sm:py-1 rounded-full shadow-[0_2px_14px_rgba(0,102,255,0.7)] flex items-center gap-1.5 whitespace-nowrap transition-transform duration-300 group-hover:scale-105">
                      <Sparkles size={10} className="fill-white text-[#7DD3FC] animate-pulse" />
                      Most Popular
                    </span>
                  </div>
                )}

                {/* Card Body */}
                <div>
                  {/* Icon & Title Row */}
                  <div className="flex items-center gap-2.5 sm:gap-3.5 mb-2.5 sm:mb-3.5">
                    <div
                      className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl ${plan.iconBg} border ${plan.iconBorder} flex items-center justify-center shrink-0 shadow-inner transition-transform duration-300 group-hover:scale-110`}
                    >
                      <Icon className={plan.iconColor} size={15} strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-lg font-bold text-white tracking-tight leading-tight truncate sm:overflow-visible group-hover:text-white transition-colors">
                        {plan.name}
                      </h3>
                      <span
                        className={`inline-block ${plan.badgeBg} ${plan.badgeText} border ${plan.badgeBorder} text-[9px] sm:text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-md mt-0.5`}
                      >
                        {plan.badge}
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-[11px] sm:text-xs text-slate-400 leading-snug sm:leading-relaxed min-h-[30px] sm:min-h-[34px] mb-3 sm:mb-4 line-clamp-2 sm:line-clamp-none">
                    {plan.description}
                  </p>

                  {/* Price */}
                  <div className="mb-3 sm:mb-4 flex items-baseline gap-1 flex-wrap min-h-[30px] sm:min-h-[38px]">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={displayPrice}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="text-lg xs:text-xl sm:text-[28px] font-extrabold text-white tracking-tight inline-block"
                      >
                        {displayPrice}
                      </motion.span>
                    </AnimatePresence>
                    {hasPriceNumber && (
                      <span className="text-[10px] sm:text-xs text-slate-400 font-normal">
                        / month
                      </span>
                    )}
                  </div>

                  {/* Divider Line */}
                  <div className="border-t border-white/[0.08] my-2.5 sm:my-4" />

                  {/* Checklist Items with Info Icon */}
                  <ul className="space-y-1.5 sm:space-y-2.5 mb-4 sm:mb-6">
                    {plan.features.map((feat) => {
                      const isWhatsAppFeature = feat === "WhatsApp Plan";
                      const isFeatureActive =
                        !isWhatsAppFeature || isWhatsAppSelected;

                      return (
                        <li
                          key={feat}
                          className="flex items-center justify-between gap-1.5 sm:gap-2 group/item"
                        >
                          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                            <Check
                              size={12}
                              strokeWidth={3}
                              className={`shrink-0 ${
                                isFeatureActive
                                  ? "text-[#10B981]"
                                  : "text-slate-600"
                              }`}
                            />
                            <span
                              className={`text-[10.5px] xs:text-[11px] sm:text-xs font-medium truncate ${
                                isFeatureActive
                                  ? "text-slate-300"
                                  : "text-slate-500 line-through"
                              }`}
                            >
                              {feat}
                            </span>
                          </div>

                          {/* Info Tooltip Icon */}
                          <span
                            title={`Details about ${feat}`}
                            className="text-slate-500 hover:text-slate-300 transition-colors shrink-0 cursor-pointer hidden xs:inline"
                          >
                            <Info size={11} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* CTA Button */}
                <Link
                  href={
                    plan.id === "autopilot"
                      ? "/contact?plan=Autopilot"
                      : `/register?plan=${encodeURIComponent(plan.name)}`
                  }
                  className={`relative overflow-hidden w-full py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-all duration-200 active:scale-[0.98] group/btn ${
                    plan.ctaPrimary
                      ? "bg-[#0066FF] hover:bg-[#0055EE] text-white shadow-[0_0_20px_rgba(0,102,255,0.45)] hover:shadow-[0_0_28px_rgba(0,102,255,0.7)] hover:-translate-y-0.5"
                      : "bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-[#38BDF8]/40 hover:bg-[#0066FF]/10 text-slate-300 hover:text-white hover:-translate-y-0.5"
                  }`}
                >
                  {plan.ctaPrimary && (
                    <span className="absolute inset-0 w-full h-full -translate-x-full group-hover/btn:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                  )}
                  <span className="truncate relative z-10">{plan.ctaText}</span>
                  <ArrowRight
                    size={12}
                    className="transition-transform duration-200 group-hover/btn:translate-x-1 shrink-0 relative z-10"
                  />
                </Link>
                </AppleSpotlightCard>
              </motion.div>
            );
          })}
        </div>

        {/* ── Live Plan Adjuster Bar ── */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-6 sm:mt-7 rounded-2xl bg-[#061022]/90 border border-[#162744] p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 backdrop-blur-md"
        >
          {/* Left: Icon + Title + Badge + Subtitle */}
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-8 h-8 rounded-lg bg-[#0F2244] border border-[#1F3D73] flex items-center justify-center text-[#38BDF8] shrink-0 mt-0.5 sm:mt-0">
              <Sliders size={16} strokeWidth={2} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h4 className="text-sm font-bold text-white tracking-tight">
                  Live Plan Adjuster
                </h4>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors ${
                    isWhatsAppSelected
                      ? "bg-[#042A1E] text-[#10B981] border-[#10B981]/30"
                      : "bg-[#1E293B]/60 text-slate-400 border-slate-700/50"
                  }`}
                >
                  {isWhatsAppSelected
                    ? "WhatsApp Suite Enabled"
                    : "WhatsApp Suite Disabled"}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 leading-normal">
                Toggling the WhatsApp Plan addon recalculates live billing across
                Connect, Insight and Intelligence tiers instantly.
              </p>
            </div>
          </div>

          {/* Right: Add-on fee & Insight plan total */}
          <div className="flex items-center gap-5 sm:gap-6 shrink-0 self-end md:self-center border-t md:border-t-0 border-white/[0.08] pt-3 md:pt-0 w-full md:w-auto justify-end">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                WHATSAPP ADDON FEE
              </span>
              <div className="text-sm font-bold text-[#10B981]">
                {isWhatsAppSelected ? `+₹${activeWhatsAppFee}` : "₹0"}{" "}
                <span className="text-[10px] font-normal text-slate-400">
                  /mo value
                </span>
              </div>
            </div>

            <div className="h-8 w-px bg-white/10 hidden sm:block" />

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                INSIGHT PLAN TOTAL
              </span>
              <div className="text-base sm:text-lg font-bold text-white tracking-tight flex items-baseline gap-1">
                <span>₹</span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={`${isYearly}-${isWhatsAppSelected}`}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="inline-block"
                  >
                    {(
                      (isYearly ? 1199 : 1499) +
                      (isWhatsAppSelected ? activeWhatsAppFee : 0)
                    ).toLocaleString("en-IN")}
                  </motion.span>
                </AnimatePresence>
                <span className="text-[10px] font-normal text-slate-400">
                  /mo
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── WhatsApp Plan Add-On Card (1:1 with Ref Screenshot & Selectable Checkbox) ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="mt-6 sm:mt-7 relative"
        >
          {/* Selectable Checkbox Style Pill directly above card top-left */}
          <div className="mb-2.5 flex items-center">
            <button
              type="button"
              role="checkbox"
              aria-checked={isWhatsAppSelected}
              onClick={() => setIsWhatsAppSelected(!isWhatsAppSelected)}
              className={`group inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer select-none transition-all duration-200 ${
                isWhatsAppSelected
                  ? "bg-[#002B1D] border border-[#00C278] text-[#00E599] shadow-[0_0_15px_rgba(0,194,120,0.3)]"
                  : "bg-[#071326] border border-white/20 text-slate-400 hover:text-white hover:border-[#00C278]/50"
              }`}
            >
              {isWhatsAppSelected ? (
                <>
                  <Check size={13} strokeWidth={3} className="text-[#00E599]" />
                  <span>Selected</span>
                </>
              ) : (
                <>
                  <div className="w-3.5 h-3.5 rounded-full border border-current flex items-center justify-center transition-colors" />
                  <span>Select Plan</span>
                </>
              )}
            </button>
          </div>

          {/* Main WhatsApp Plan Card */}
          <div
            onClick={() => setIsWhatsAppSelected(!isWhatsAppSelected)}
            className={`group/wacard relative rounded-2xl p-5 sm:p-6 lg:p-7 transition-all duration-300 cursor-pointer backdrop-blur-md active:scale-[0.995] ${
              isWhatsAppSelected
                ? "bg-[#060F1E]/95 border-2 border-[#00C278]/60 shadow-[0_0_35px_rgba(0,194,120,0.18)] ring-1 ring-[#00C278]/30 hover:shadow-[0_0_45px_rgba(0,194,120,0.28)]"
                : "bg-[#060D1A]/90 border border-[#16243E] hover:border-[#22395E] shadow-xl hover:shadow-2xl"
            }`}
          >
            {/* Ambient soft glow when selected */}
            {isWhatsAppSelected && (
              <div className="absolute inset-0 bg-gradient-to-r from-[#00C278]/8 via-transparent to-[#00C2FF]/6 rounded-2xl pointer-events-none" />
            )}

            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              {/* Left: WhatsApp Squircle Icon + Title + Badge + Subtitle */}
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-tr from-[#128C7E] to-[#25D366] flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(37,211,102,0.4)] transition-transform duration-300 group-hover/wacard:scale-105">
                  {/* Crisp Vector WhatsApp Icon */}
                  <svg
                    viewBox="0 0 24 24"
                    width="26"
                    height="26"
                    fill="currentColor"
                    className="text-white"
                  >
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 00-3.48-8.413z" />
                  </svg>
                </div>

                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h4 className="text-lg font-bold text-white tracking-tight">
                      WhatsApp Plan
                    </h4>
                    <span className="bg-[#03291E] border border-[#00C278]/40 text-[#00E599] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                      Usage Based
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed mt-1 max-w-sm">
                    Run WhatsApp campaigns at your own scale.
                    <br className="hidden sm:inline" /> A pay-as-you-use plan with
                    a messaging wallet campaign
                  </p>
                </div>
              </div>

              {/* Vertical Divider */}
              <div className="hidden xl:block w-px h-12 bg-white/10 shrink-0 self-center" />

              {/* Middle: 4 Features with Icons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 shrink-0 w-full lg:w-auto">
                {/* 1. Messaging Wallet */}
                <div className="flex flex-col items-center text-center group/tile hover:-translate-y-1 transition-transform duration-200">
                  <div className="w-10 h-10 rounded-xl bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shadow-inner mb-1.5 transition-all duration-200 group-hover/tile:scale-110 group-hover/tile:border-[#00E599]/50 group-hover/tile:shadow-[0_0_14px_rgba(0,229,153,0.3)]">
                    <Wallet size={18} strokeWidth={2} />
                  </div>
                  <span className="text-xs text-slate-300 font-medium leading-snug">
                    Messaging
                    <br />
                    Wallet
                  </span>
                </div>

                {/* 2. Template Creation */}
                <div className="flex flex-col items-center text-center group/tile hover:-translate-y-1 transition-transform duration-200">
                  <div className="w-10 h-10 rounded-xl bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shadow-inner mb-1.5 transition-all duration-200 group-hover/tile:scale-110 group-hover/tile:border-[#00E599]/50 group-hover/tile:shadow-[0_0_14px_rgba(0,229,153,0.3)]">
                    <LayoutTemplate size={18} strokeWidth={2} />
                  </div>
                  <span className="text-xs text-slate-300 font-medium leading-snug">
                    Template
                    <br />
                    Creation
                  </span>
                </div>

                {/* 3. Campaign Analytics */}
                <div className="flex flex-col items-center text-center group/tile hover:-translate-y-1 transition-transform duration-200">
                  <div className="w-10 h-10 rounded-xl bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shadow-inner mb-1.5 transition-all duration-200 group-hover/tile:scale-110 group-hover/tile:border-[#00E599]/50 group-hover/tile:shadow-[0_0_14px_rgba(0,229,153,0.3)]">
                    <BarChart3 size={18} strokeWidth={2} />
                  </div>
                  <span className="text-xs text-slate-300 font-medium leading-snug">
                    Campaign
                    <br />
                    Analytics
                  </span>
                </div>

                {/* 4. WhatsApp Settings */}
                <div className="flex flex-col items-center text-center group/tile hover:-translate-y-1 transition-transform duration-200">
                  <div className="w-10 h-10 rounded-xl bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shadow-inner mb-1.5 transition-all duration-200 group-hover/tile:scale-110 group-hover/tile:border-[#00E599]/50 group-hover/tile:shadow-[0_0_14px_rgba(0,229,153,0.3)]">
                    <Settings size={18} strokeWidth={2} />
                  </div>
                  <span className="text-xs text-slate-300 font-medium leading-snug">
                    WhatsApp
                    <br />
                    Settings
                  </span>
                </div>
              </div>

              {/* Right: CTA Button */}
              <div className="w-full lg:w-auto shrink-0 self-center">
                <Link
                  href="/whatsapp-pricing"
                  onClick={(e) => e.stopPropagation()}
                  className="relative overflow-hidden w-full lg:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#022B1E]/80 hover:bg-[#033A29] text-[#00E599] border border-[#00C278]/50 hover:border-[#00E599] text-xs sm:text-sm font-semibold transition-all duration-300 shadow-[0_0_20px_rgba(0,229,153,0.18)] hover:shadow-[0_0_25px_rgba(0,229,153,0.35)] hover:-translate-y-0.5 active:scale-95 group/wabtn whitespace-nowrap"
                >
                  <span className="absolute inset-0 w-full h-full -translate-x-full group-hover/wabtn:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
                  <span className="relative z-10">Explore WhatsApp Plan</span>
                  <ArrowRight
                    size={14}
                    className="relative z-10 transition-transform duration-200 group-hover/wabtn:translate-x-1"
                  />
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
