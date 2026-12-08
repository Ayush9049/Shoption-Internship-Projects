"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, ArrowRight } from "lucide-react";

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const faqsCol1: FAQItem[] = [
  {
    id: "q1",
    question: "What is included in each plan?",
    answer:
      "Each plan includes core lead management, calling campaign tracking, and auto-dialer capabilities. Higher tiers add AI sentiment analysis, multi-SIM management, team performance tracking, and advanced reporting.",
  },
  {
    id: "q2",
    question: "Can I upgrade or downgrade later?",
    answer:
      "Absolutely. You can seamlessly upgrade or downgrade your plan at any time directly from your dashboard. Any prorated differences will be automatically adjusted.",
  },
  {
    id: "q3",
    question: "Are there any additional charges?",
    answer:
      "No hidden fees. All software features listed under your plan are fully included. Standard carrier SIM call/SMS charges or official WhatsApp API rates apply as per your service provider.",
  },
  {
    id: "q4",
    question: "Do you offer a custom plan for large teams?",
    answer:
      "Yes! For enterprise teams with high calling volumes, custom security requirements, or dedicated CRM integrations, our team offers tailored enterprise packages.",
  },
];

const faqsCol2: FAQItem[] = [
  {
    id: "q5",
    question: "Is there a free trial available?",
    answer:
      "Yes, we offer a risk-free trial so your sales team can experience SIM-based calling analytics, WhatsApp broadcasts, and AI call summaries first-hand.",
  },
  {
    id: "q6",
    question: "How is billing done?",
    answer:
      "Billing is available monthly or annually with a 20% discount on yearly plans. We support all major payment methods including credit/debit cards, UPI, and corporate net banking.",
  },
  {
    id: "q7",
    question: "Can I change my plan anytime?",
    answer:
      "Yes, you have full flexibility to change plans, add more sales seats, or scale your subscription as your business expands.",
  },
  {
    id: "q8",
    question: "How can I get started?",
    answer:
      "Getting started takes under 5 minutes. Sign up, install the LeadLens mobile companion app on your team's Android devices, and your calls will automatically map to your dashboard.",
  },
];

export default function PricingFaqSection() {
  const [openId, setOpenId] = useState<string | null>(null);

  const toggleFaq = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const renderFaqItem = (faq: FAQItem) => {
    const isOpen = openId === faq.id;

    return (
      <div
        key={faq.id}
        className={`rounded-[14px] transition-all duration-300 overflow-hidden ${
          isOpen
            ? "bg-[#081226] border border-[#2563EB]/70 shadow-[0_4px_25px_rgba(37,99,235,0.22)] -translate-y-0.5"
            : "bg-[#060D1D] border border-[#122038] hover:border-[#1E355C] hover:bg-[#081124]"
        }`}
      >
        <button
          type="button"
          onClick={() => toggleFaq(faq.id)}
          className="w-full px-5 py-4 sm:px-6 sm:py-4.5 flex items-center justify-between text-left gap-4 select-none group cursor-pointer"
        >
          <span
            className={`text-sm sm:text-[15px] font-normal transition-colors duration-200 ${
              isOpen ? "text-white font-medium" : "text-[#D1D9E6] group-hover:text-white"
            }`}
          >
            {faq.question}
          </span>
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
              isOpen ? "rotate-45 bg-[#2563EB]/25 text-[#60A5FA]" : "text-[#3B82F6] group-hover:text-white group-hover:scale-110"
            }`}
          >
            <Plus size={16} strokeWidth={2.4} />
          </div>
        </button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="px-5 pb-5 sm:px-6 sm:pb-5 pt-0 text-xs sm:text-sm text-[#8F9CAE] leading-relaxed border-t border-white/5 mt-1">
                {faq.answer}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <section className="relative w-full bg-[#030714] overflow-hidden py-16 sm:py-20 lg:py-24">
      {/* ── Ambient Background Lighting ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Soft cyan & blue ambient lighting */}
        <div className="absolute -left-20 top-1/3 w-[550px] h-[400px] bg-[#0070F3]/8 rounded-full blur-[130px] pointer-events-none" />
        <div className="absolute -right-20 bottom-1/4 w-[500px] h-[380px] bg-[#00C2FF]/6 rounded-full blur-[140px] pointer-events-none" />

        {/* Section edge blend gradients */}
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#030714] to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#02050E] to-transparent pointer-events-none" />
      </div>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full z-10 relative">
        
        {/* ── Section Header ── */}
        <div className="text-left mb-8 sm:mb-10">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mb-2 sm:mb-2.5"
          >
            <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.2em] text-[#3B82F6] uppercase select-none">
              PRICING FAQS
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-extrabold text-white tracking-tight leading-[1.15]"
          >
            Common questions about our plans.
          </motion.h2>
        </div>

        {/* ── 2-Column FAQ Grid (4 items per column) ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 items-start">
          {/* Column 1 */}
          <div className="space-y-3.5 sm:space-y-4">
            {faqsCol1.map(renderFaqItem)}
          </div>

          {/* Column 2 */}
          <div className="space-y-3.5 sm:space-y-4">
            {faqsCol2.map(renderFaqItem)}
          </div>
        </div>

        {/* ── Bottom "Need any help?" Banner Card (with provided visual background) ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="relative rounded-[22px] bg-[#050C1A] border border-[#14233F] overflow-hidden p-6 sm:px-8 sm:py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mt-12 sm:mt-16 shadow-[0_10px_35px_rgba(0,0,0,0.5)]"
        >
          {/* Background Image positioned on the right behind button with smooth fade */}
          <div className="absolute right-0 top-0 bottom-0 w-full sm:w-[60%] lg:w-[55%] pointer-events-none select-none overflow-hidden">
            <Image
              src="/figma_assets/pricing_help_banner_bg.png"
              alt="Need Help visual background"
              fill
              quality={95}
              className="object-cover object-right"
              sizes="(max-width: 768px) 100vw, 650px"
            />
            {/* Smooth gradient blend from dark card surface */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#050C1A] via-[#050C1A]/70 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050C1A]/40 via-transparent to-[#050C1A]/40" />
          </div>

          {/* Left Text */}
          <div className="relative z-10 max-w-md">
            <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Need any help?
            </h3>
            <p className="text-xs sm:text-sm text-[#8F9CAE] font-normal mt-1">
              Get solution for your team&apos;s unique needs.
            </p>
          </div>

          {/* Right Button */}
          <Link
            href="/contact"
            className="relative z-10 px-6 py-2.5 sm:px-7 sm:py-3 rounded-full border border-white/20 bg-[#081022]/80 hover:bg-[#0E1A34] hover:border-[#3B82F6]/60 text-white text-xs sm:text-sm font-semibold transition-all duration-300 flex items-center gap-2 group whitespace-nowrap shrink-0 shadow-[0_4px_20px_rgba(0,0,0,0.4)] hover:shadow-[0_4px_25px_rgba(0,102,255,0.35)] hover:-translate-y-0.5 active:scale-95 backdrop-blur-sm cursor-pointer overflow-hidden"
          >
            <span className="absolute inset-0 w-full h-full -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <span className="relative z-10">Talk to Our Experts</span>
            <ArrowRight
              size={15}
              className="relative z-10 transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        </motion.div>

      </div>
    </section>
  );
}
