"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Zap,
  CreditCard,
  BarChart3,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "../components/shared/Navbar";
import Footer from "../components/Footer";
import WhatsAppFeaturesAndUsageSection from "./components/WhatsAppFeaturesAndUsageSection";
import WhatsAppHowItWorksSection from "./components/WhatsAppHowItWorksSection";

export default function WhatsAppPricingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-[#050811] text-white">
      {/* ── Modern Navigation ── */}
      <Navbar />

      {/* ── Main Hero & Phone Showcase ── */}
      <main className="flex-1 relative overflow-hidden pt-28 sm:pt-32 lg:pt-36 pb-16 sm:pb-20 flex flex-col justify-between">
        {/* Ambient Background Glows & Contour Rings */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          {/* Concentric circular rings behind the phone */}
          <div className="absolute right-[-10%] top-1/2 -translate-y-1/2 w-[700px] h-[700px] pointer-events-none select-none opacity-30 hidden lg:block">
            <div className="absolute inset-0 rounded-full border border-white/[0.04]" />
            <div className="absolute inset-16 rounded-full border border-white/[0.05]" />
            <div className="absolute inset-32 rounded-full border border-white/[0.06]" />
            <div className="absolute inset-48 rounded-full border border-[#00C2FF]/10" />
          </div>

          {/* Soft emerald glow behind WhatsApp phone */}
          <div className="absolute right-0 lg:right-24 top-1/3 -translate-y-1/4 w-[500px] h-[500px] bg-gradient-to-tr from-[#25D366]/15 via-[#00C2FF]/10 to-transparent rounded-full blur-[130px] pointer-events-none" />

          {/* Ambient soft blue spotlight on the left */}
          <div className="absolute left-10 top-1/4 w-[450px] h-[400px] bg-gradient-to-b from-[#0066FF]/10 via-[#00C2FF]/5 to-transparent rounded-full blur-[140px] pointer-events-none" />

          {/* Top edge fade */}
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#060606] to-transparent pointer-events-none" />
        </div>

        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full z-10 relative flex-1 flex flex-col justify-between">
          {/* Top Section: Left Text + Right Phone Mockup */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center flex-1 my-auto">
            {/* Left Content Column */}
            <div className="lg:col-span-7">
              {/* Eyebrow Pill */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#03231B] border border-[#00C278]/40 text-[#00E599] text-xs font-semibold mb-6 shadow-[0_0_15px_rgba(0,194,120,0.2)]"
              >
                <span className="w-2 h-2 rounded-full bg-[#00E599] animate-pulse" />
                <span>WhatsApp Plan • Usage Based</span>
              </motion.div>

              {/* Headline with Masked Split-Line Reveal */}
              <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold text-white tracking-tight leading-[1.12]">
                <span className="block overflow-hidden py-0.5">
                  <motion.span
                    initial={{ opacity: 0, y: "100%" }}
                    animate={{ opacity: 1, y: "0%" }}
                    transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="block"
                  >
                    Grow your sales
                  </motion.span>
                </span>
                <span className="block overflow-hidden py-0.5">
                  <motion.span
                    initial={{ opacity: 0, y: "100%" }}
                    animate={{ opacity: 1, y: "0%" }}
                    transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="block"
                  >
                    with{" "}
                    <span className="animate-text-shine bg-gradient-to-r from-[#25D366] via-[#86EFAC] to-[#00C2FF] bg-clip-text text-transparent">
                      WhatsApp
                    </span>
                  </motion.span>
                </span>
              </h1>

              {/* Subtitle */}
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15 }}
                className="text-sm sm:text-base text-slate-400 font-normal leading-relaxed max-w-xl mt-5 mb-8"
              >
                Run WhatsApp campaigns, create engaging message templates,
                manage your messaging wallet and track performance — pay only for
                what you use.
              </motion.p>

              {/* Action Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.22 }}
                className="flex flex-wrap items-center gap-4"
              >
                <Link
                  href="/register"
                  className="h-12 px-7 rounded-full bg-[#0070F3] hover:bg-[#0060DF] text-white text-sm font-semibold shadow-[0_0_25px_rgba(0,112,243,0.5)] hover:shadow-[0_0_35px_rgba(0,112,243,0.7)] flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <span>Get Started</span>
                  <ArrowRight size={15} />
                </Link>
              </motion.div>
            </div>

            {/* Right Phone Mockup Column */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <motion.div
                initial={{ opacity: 0, y: 30, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
                className="relative w-full max-w-[320px] sm:max-w-[360px] lg:max-w-[400px] select-none"
              >
                <Image
                  src="/New_changes/Phone.png"
                  alt="LeadLens Business WhatsApp Experience"
                  width={858}
                  height={1072}
                  priority
                  quality={100}
                  className="w-full h-auto object-contain drop-shadow-[0_25px_60px_rgba(0,0,0,0.85)] pointer-events-none"
                />
              </motion.div>
            </div>
          </div>

          {/* Bottom Row: 4 Feature Highlight Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 xs:gap-3 sm:gap-4 mt-8 sm:mt-14"
          >
            {/* Card 1: No fixed monthly fee */}
            <div className="rounded-xl bg-[#070D1B]/80 border border-[#14233D] hover:border-[#1E3A5F] p-3 xs:p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 transition-all backdrop-blur-md">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shrink-0">
                <Zap size={15} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-[11.5px] xs:text-xs sm:text-sm font-bold text-white tracking-tight leading-tight truncate">
                  No fixed fee
                </h4>
                <p className="text-[10px] xs:text-[11px] text-slate-400 mt-0.5 truncate">
                  Pay as you use
                </p>
              </div>
            </div>

            {/* Card 2: Recharge & send */}
            <div className="rounded-xl bg-[#070D1B]/80 border border-[#14233D] hover:border-[#1E3A5F] p-3 xs:p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 transition-all backdrop-blur-md">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shrink-0">
                <CreditCard size={15} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-[11.5px] xs:text-xs sm:text-sm font-bold text-white tracking-tight leading-tight truncate">
                  Recharge & send
                </h4>
                <p className="text-[10px] xs:text-[11px] text-slate-400 mt-0.5 truncate">
                  Instant balance
                </p>
              </div>
            </div>

            {/* Card 3: Track performance */}
            <div className="rounded-xl bg-[#070D1B]/80 border border-[#14233D] hover:border-[#1E3A5F] p-3 xs:p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 transition-all backdrop-blur-md">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shrink-0">
                <BarChart3 size={15} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-[11.5px] xs:text-xs sm:text-sm font-bold text-white tracking-tight leading-tight truncate">
                  Live reports
                </h4>
                <p className="text-[10px] xs:text-[11px] text-slate-400 mt-0.5 truncate">
                  Real-time stats
                </p>
              </div>
            </div>

            {/* Card 4: Business-ready */}
            <div className="rounded-xl bg-[#070D1B]/80 border border-[#14233D] hover:border-[#1E3A5F] p-3 xs:p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 transition-all backdrop-blur-md">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#041D17] border border-[#00C278]/25 flex items-center justify-center text-[#00E599] shrink-0">
                <ShieldCheck size={15} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="text-[11.5px] xs:text-xs sm:text-sm font-bold text-white tracking-tight leading-tight truncate">
                  Meta verified
                </h4>
                <p className="text-[10px] xs:text-[11px] text-slate-400 mt-0.5 truncate">
                  Secure & scalable
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* ── Page 2: Everything you need for WhatsApp communication & Usage-based pricing ── */}
      <WhatsAppFeaturesAndUsageSection />

      {/* ── Page 3: Get started in 4 simple steps & CTA Banner ── */}
      <WhatsAppHowItWorksSection />

      {/* ── Footer ── */}
      <Footer />
    </div>
  );
}

