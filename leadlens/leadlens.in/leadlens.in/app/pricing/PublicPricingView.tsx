"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  MessageSquare,
  Sparkles,
  Cpu,
  Check,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  MessageCircle,
} from "lucide-react";
import { Navbar } from "../components/shared/Navbar";
import Footer from "../components/Footer";
import {
  PublicPlan,
  DEFAULT_PUBLIC_PLANS,
  fetchPublicPlans,
  getPlanIconComponent,
} from "../lib/plans";

interface FAQItem {
  question: string;
  answer: string;
}

const faqs: FAQItem[] = [
  {
    question: "What is included in each plan?",
    answer:
      "Each plan comes with core calling capabilities, automated call logging, cloud synchronisation, and web dashboard access. Higher tiers unlock WhatsApp campaigns, speech analytics, and AI-driven sentiment analysis.",
  },
  {
    question: "Is there a free trial available?",
    answer:
      "Yes! You can get started with LeadLens and evaluate our Connect or Insight plans with your sales team to experience SIM-based calling and real-time tracking.",
  },
  {
    question: "Can I upgrade or downgrade later?",
    answer:
      "Absolutely. You can change your plan or add more seats anytime from your organization dashboard. Adjustments take effect immediately with clean prorated billing.",
  },
  {
    question: "How is billing done?",
    answer:
      "Billing is available on a monthly or annual basis. Annual subscriptions receive an automatic 20% discount. Invoices are generated automatically with full GST compliance.",
  },
  {
    question: "Are there any additional charges?",
    answer:
      "Platform plans have completely transparent, fixed monthly or yearly pricing. The WhatsApp engine includes usage-based delivery rates starting at ₹0.10/msg with zero hidden markups.",
  },
  {
    question: "Can I add seats for my team members?",
    answer:
      "Yes, you can scale team seats dynamically at any time. Each seat is provisioned instantly with role-based access for agents, team leads, and managers.",
  },
  {
    question: "Do you offer custom enterprise plans?",
    answer:
      "Yes, for organizations with 50+ calling agents or custom CRM integration requirements, we provide bespoke enterprise architecture, SLA guarantees, and dedicated account support.",
  },
  {
    question: "How does SIM-based call tracking work?",
    answer:
      "Our lightweight mobile app pairs directly with physical SIM cards on agent devices, recording call metadata, duration, recordings, and analytics directly to your cloud CRM.",
  },
];

export default function PublicPricingView() {
  const [isYearly, setIsYearly] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [plans, setPlans] = useState<PublicPlan[]>(DEFAULT_PUBLIC_PLANS);

  useEffect(() => {
    let active = true;
    fetchPublicPlans().then((data) => {
      if (active && data && data.length > 0) {
        setPlans(data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const savingsPercent = plans[0]?.yearly_savings_percent || 17;

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#030714] text-white">
      {/* ── Global Header Navigation ── */}
      <Navbar />

      {/* ── Main Content Area ── */}
      <main className="flex-1 relative overflow-hidden pt-28 sm:pt-36 pb-20">
        {/* Soft Radial Ambient Lighting (Figma node 147:375) */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <div className="absolute left-1/2 top-28 -translate-x-1/2 w-[900px] h-[550px] bg-gradient-to-b from-[#0066FF]/18 via-[#00C2FF]/8 to-transparent rounded-full blur-[160px] pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#030714] to-transparent pointer-events-none" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full z-10 relative space-y-12 sm:space-y-16">
          {/* ── Header: Eyebrow + Headline + Subtitle + Toggle (Figma node 147:377) ── */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            {/* Eyebrow Badge (Figma node 147:379) */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-block"
            >
              <span className="px-3.5 py-1 rounded-md text-[11px] sm:text-xs font-bold tracking-widest uppercase bg-[#172554]/60 border border-[#1E40AF]/50 text-[#60A5FA] shadow-[0_0_15px_rgba(37,99,235,0.25)]">
                PRICING
              </span>
            </motion.div>

            {/* Headline (Figma node 147:378) */}
            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-[1.18]"
            >
              Simple and transparent pricing
              <br />
              for high-performing{" "}
              <span className="text-[#3B82F6] bg-gradient-to-r from-[#3B82F6] via-[#60A5FA] to-[#00C2FF] bg-clip-text text-transparent">
                sales teams.
              </span>
            </motion.h1>

            {/* Subtitle (Figma node 147:381) */}
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-sm sm:text-base text-slate-300 font-normal leading-relaxed max-w-xl mx-auto"
            >
              Choose a plan that fits your team&apos;s calling operations.
              <br className="hidden sm:block" />
              Upgrade anytime as you grow.
            </motion.p>

            {/* Billing Cycle Toggle: Monthly / Annually (Save 20%) (Figma node 147:429) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.25 }}
              className="pt-2 flex justify-center"
            >
              <div className="relative inline-flex items-center bg-[#071020]/90 border border-[#1E293B] p-1.5 rounded-full shadow-[0_4px_25px_rgba(0,102,255,0.25)] backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setIsYearly(false)}
                  className={`relative z-10 px-6 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer select-none active:scale-95 ${
                    !isYearly ? "text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {!isYearly && (
                    <motion.div
                      layoutId="publicBillingPill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-full bg-[#0066FF] shadow-[0_0_20px_rgba(0,102,255,0.6)]"
                    />
                  )}
                  <span className="relative z-10">Monthly</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsYearly(true)}
                  className={`relative z-10 px-5 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-2 cursor-pointer select-none active:scale-95 ${
                    isYearly ? "text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {isYearly && (
                    <motion.div
                      layoutId="publicBillingPill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-full bg-[#0066FF] shadow-[0_0_20px_rgba(0,102,255,0.6)]"
                    />
                  )}
                  <span className="relative z-10">Annually</span>
                  <span className="relative z-10 text-[#34D399] text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#34D399]/15 border border-[#34D399]/30">
                    Save {savingsPercent}%
                  </span>
                </button>
              </div>
            </motion.div>
          </div>

          {/* ── Dynamic Plan Cards Grid ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch pt-2">
            {plans.map((plan, idx) => {
              const isPopular =
                plan.tag?.toLowerCase().includes("popular") ||
                plan.name.toLowerCase() === "intelligence";
              const isWhatsApp =
                plan.name.toLowerCase().includes("whatsapp") ||
                plan.icon === "whatsapp";

              const IconComponent = getPlanIconComponent(plan.icon);

              const monthlyPrice =
                typeof plan.monthly_price === "number"
                  ? plan.monthly_price
                  : plan.pricing?.monthly ?? 499;
              const yearlyPrice =
                typeof plan.yearly_price === "number"
                  ? plan.yearly_price
                  : plan.pricing?.yearly ?? monthlyPrice * 10;

              const displayUnitPrice = isYearly
                ? Math.round(yearlyPrice / 12)
                : monthlyPrice;

              const featuresList =
                plan.feature_details && plan.feature_details.length > 0
                  ? plan.feature_details.map((fd) => fd.description)
                  : plan.features.map((f) =>
                      f.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                    );

              const badgeText =
                plan.tag ||
                (isPopular ? "Most Popular" : idx === 0 ? "Basic" : "Growth");

              if (isWhatsApp) {
                return (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -6 }}
                    transition={{
                      duration: 0.4,
                      delay: 0.08 * (idx + 1),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="bg-[#051021] border border-[#162131] hover:border-[#10B981]/60 rounded-2xl p-6 flex flex-col justify-between transition-colors duration-300 shadow-xl hover:shadow-[0_12px_35px_rgba(16,185,129,0.2)] relative group"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="w-11 h-11 rounded-full bg-[#1BD741] flex items-center justify-center text-white shadow-[0_4px_15px_rgba(22,163,74,0.3)] shrink-0">
                          <MessageCircle size={22} className="fill-white" />
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xl font-bold text-white tracking-tight leading-tight">
                          {plan.name}
                        </h3>
                        <span className="inline-block bg-[#0C241E] border border-[#14533C] text-[#22C55E] text-[11px] font-semibold px-2 py-0.5 rounded-full mt-1">
                          {badgeText}
                        </span>
                      </div>

                      <p className="text-xs text-slate-400 min-h-[34px] leading-relaxed">
                        {plan.short_description ||
                          "Run WhatsApp campaigns at your own scale."}
                      </p>

                      <div className="border-b border-white/[0.08] pb-4 pt-1 flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold text-white tracking-tight">
                          ₹ {displayUnitPrice.toLocaleString("en-IN")}
                        </span>
                        <span className="text-xs text-slate-400 font-normal">
                          / month {isYearly ? "(billed annually)" : ""}
                        </span>
                      </div>

                      <ul className="space-y-3 pt-2">
                        {featuresList.map((feat, fIdx) => (
                          <li
                            key={fIdx}
                            className="flex items-center gap-2.5 text-xs text-slate-200"
                          >
                            <div className="w-4 h-4 rounded-full bg-[#10B981]/20 flex items-center justify-center text-[#10B981] shrink-0">
                              <Check size={11} strokeWidth={3} />
                            </div>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-6 mt-6 border-t border-white/[0.06]">
                      <Link
                        href="/whatsapp-pricing"
                        className="w-full py-3 px-4 rounded-xl bg-[#022C22]/80 hover:bg-[#033E30] border border-[#10B981]/50 text-[#34D399] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <span>Explore WhatsApp Plan</span>
                        <ArrowRight
                          size={14}
                          className="text-[#34D399] group-hover:translate-x-1 transition-transform"
                        />
                      </Link>
                    </div>
                  </motion.div>
                );
              }

              if (isPopular) {
                return (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -8 }}
                    transition={{
                      duration: 0.4,
                      delay: 0.08 * (idx + 1),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="bg-gradient-to-b from-[#091933] to-[#061021] border-2 border-[#2563EB] hover:border-[#60A5FA] rounded-2xl p-6 flex flex-col justify-between transition-colors duration-300 shadow-[0_0_35px_rgba(37,99,235,0.35)] hover:shadow-[0_0_50px_rgba(37,99,235,0.55)] relative group z-10"
                  >
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                      <span className="bg-[#2563EB] border border-[#60A5FA]/40 text-white text-[10.5px] font-bold tracking-wide uppercase px-3 py-1 rounded-full shadow-[0_4px_14px_rgba(37,99,235,0.5)] flex items-center gap-1.5 whitespace-nowrap">
                        <Sparkles size={11} className="fill-white text-[#93C5FD]" />
                        <span>Most Popular</span>
                      </span>
                    </div>

                    <div className="space-y-4 pt-1">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#3B82F6]/30 border border-[#60A5FA]/40 flex items-center justify-center text-[#93C5FD] shrink-0">
                          <IconComponent size={20} />
                        </div>
                        <div>
                          <h3 className="text-xl font-bold text-white tracking-tight leading-tight">
                            {plan.name}
                          </h3>
                          <span className="inline-block bg-[#172554]/80 border border-[#1D4ED8]/60 text-[#93C5FD] text-[11px] font-medium px-2 py-0.5 rounded-full mt-1">
                            {badgeText}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 min-h-[34px] leading-relaxed">
                        {plan.short_description ||
                          "AI-powered conversation intelligence & analytics."}
                      </p>

                      <div className="border-b border-blue-900/60 pb-5 pt-1 flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold text-white tracking-tight">
                          ₹ {displayUnitPrice.toLocaleString("en-IN")}
                        </span>
                        <span className="text-xs text-slate-400 font-normal">
                          / month
                        </span>
                      </div>

                      <ul className="space-y-3 pt-2">
                        {featuresList.map((feat, fIdx) => (
                          <li
                            key={fIdx}
                            className="flex items-center gap-2.5 text-xs text-slate-200"
                          >
                            <div className="w-4 h-4 rounded-full bg-[#10B981]/20 flex items-center justify-center text-[#10B981] shrink-0">
                              <Check size={11} strokeWidth={3} />
                            </div>
                            <span
                              className={
                                fIdx === featuresList.length - 1
                                  ? "font-semibold text-white"
                                  : ""
                              }
                            >
                              {feat}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-6 mt-6 border-t border-blue-900/40">
                      <Link
                        href={`/register?plan=${encodeURIComponent(plan.name)}`}
                        className="w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_15px_-3px_rgba(37,99,235,0.4)]"
                      >
                        <span>Choose {plan.name}</span>
                        <ArrowRight
                          size={14}
                          className="text-white group-hover:translate-x-1 transition-transform"
                        />
                      </Link>
                    </div>
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -6 }}
                  transition={{
                    duration: 0.4,
                    delay: 0.08 * (idx + 1),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="bg-gradient-to-b from-[#0E182B]/85 to-[#09101D]/95 border border-white/[0.08] hover:border-[#3B82F6]/50 rounded-2xl p-6 flex flex-col justify-between transition-colors duration-300 shadow-xl hover:shadow-[0_12px_35px_rgba(0,102,255,0.25)] relative group"
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#2563EB]/20 border border-[#3B82F6]/30 flex items-center justify-center text-[#3B82F6] shrink-0">
                        <IconComponent size={20} />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white tracking-tight leading-tight">
                          {plan.name}
                        </h3>
                        <span className="inline-block bg-[#1E293B] border border-slate-700/60 text-slate-300 text-[11px] font-medium px-2 py-0.5 rounded-full mt-1">
                          {badgeText}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 min-h-[34px] leading-relaxed">
                      {plan.short_description ||
                        "Manage calls and customer leads in one place."}
                    </p>

                    <div className="border-b border-white/[0.08] pb-5 pt-1 flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold text-white tracking-tight">
                        ₹ {displayUnitPrice.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-slate-400 font-normal">
                        / month
                      </span>
                    </div>

                    <ul className="space-y-3 pt-2">
                      {featuresList.map((feat, fIdx) => (
                        <li
                          key={fIdx}
                          className="flex items-center gap-2.5 text-xs text-slate-200"
                        >
                          <div className="w-4 h-4 rounded-full bg-[#10B981]/20 flex items-center justify-center text-[#10B981] shrink-0">
                            <Check size={11} strokeWidth={3} />
                          </div>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-6 mt-6 border-t border-white/[0.06]">
                    <Link
                      href={`/register?plan=${encodeURIComponent(plan.name)}`}
                      className="w-full py-3 px-4 rounded-xl bg-[#0F172A]/70 hover:bg-[#1E293B] border border-slate-700/80 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer group-hover:border-slate-500"
                    >
                      <span>Choose {plan.name}</span>
                      <ArrowRight
                        size={14}
                        className="text-slate-400 group-hover:translate-x-1 transition-transform"
                      />
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* ── Custom Plan Solution Section (1:1 with Figma node 147:438) ── */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="rounded-2xl border border-slate-800/90 bg-gradient-to-r from-[#0D162E]/50 via-[#091124]/50 to-[#0A142D]/50 p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 shadow-xl"
          >
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight">
                Need any help?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Get solution for your team&apos;s unique needs with custom seats, integrations, and calling volume.
              </p>
            </div>

            <Link
              href="/contact"
              className="px-6 py-2.5 rounded-full bg-[#0B1328] hover:bg-[#121E3E] border border-slate-700 hover:border-slate-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
            >
              <span>Talk to Our Team</span>
              <ArrowRight size={14} className="text-slate-400" />
            </Link>
          </motion.div>

          {/* ── FAQs Section: 2-Column Accordion (1:1 with Figma node 147:382) ── */}
          <div className="space-y-6 pt-4">
            {/* Header (Figma node 147:383) */}
            <div className="space-y-2">
              <span className="text-xs font-bold tracking-widest text-[#60A5FA] uppercase">
                PRICING FAQS
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Common questions about our plans.
              </h2>
            </div>

            {/* Accordion Grid (Figma node 147:387) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;

                return (
                  <div
                    key={faq.question}
                    className="backdrop-blur-md bg-[#0B132B]/60 border border-white/[0.06] hover:border-white/[0.12] rounded-2xl transition-all duration-200 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleFaq(idx)}
                      className="w-full p-5 sm:p-5.5 text-left flex items-center justify-between gap-3 cursor-pointer select-none"
                    >
                      <span className="text-sm sm:text-base font-medium text-[#E2E8F0]">
                        {faq.question}
                      </span>
                      <span className="text-[#60A5FA] text-lg font-light shrink-0">
                        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="px-5 pb-5 pt-0 text-xs sm:text-sm text-slate-400 leading-relaxed border-t border-white/[0.04]"
                        >
                          <p className="pt-2">{faq.answer}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {/* ── Global Footer ── */}
      <Footer />
    </div>
  );
}
