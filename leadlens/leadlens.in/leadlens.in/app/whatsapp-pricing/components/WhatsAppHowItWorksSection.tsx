"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  MessageSquare,
  Link2,
  Wallet,
  Megaphone,
  BarChart3,
  ChevronRight,
  ArrowRight,
  Zap,
} from "lucide-react";

interface StepItem {
  number: string;
  title: string;
  description: string;
  renderIcon: () => React.ReactNode;
}

const steps: StepItem[] = [
  {
    number: "Step 01",
    title: "Connect WhatsApp",
    description: "Set up your WhatsApp Business number.",
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        {/* Crisp Authentic WhatsApp SVG Logo */}
        <svg
          viewBox="0 0 24 24"
          width="38"
          height="38"
          fill="currentColor"
          className="text-[#00C2FF] group-hover:text-[#25D366] transition-colors duration-300 drop-shadow-[0_0_12px_rgba(0,194,255,0.4)] group-hover:drop-shadow-[0_0_16px_rgba(37,211,102,0.65)]"
        >
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 00-3.48-8.413z" />
        </svg>
        <span className="absolute -bottom-1 -right-1.5 w-4.5 h-4.5 rounded-full bg-[#00C2FF] text-[#041226] flex items-center justify-center text-[10px] font-bold shadow-sm">
          <Link2 size={11} strokeWidth={3} />
        </span>
      </div>
    ),
  },
  {
    number: "Step 02",
    title: "Add Wallet Balance",
    description: "Recharge securely via our payment gateway.",
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        <Wallet size={36} strokeWidth={2.2} />
        <span className="absolute -bottom-1 -right-1.5 w-4.5 h-4.5 rounded-full bg-[#00C2FF] text-[#041226] flex items-center justify-center text-[12px] font-black shadow-sm leading-none">
          +
        </span>
      </div>
    ),
  },
  {
    number: "Step 03",
    title: "Create Campaign",
    description: "Build your message or use ready templates.",
    renderIcon: () => <Megaphone size={36} strokeWidth={2.2} />,
  },
  {
    number: "Step 04",
    title: "Track Performance",
    description: "View delivery, reads, clicks and campaign results.",
    renderIcon: () => <BarChart3 size={36} strokeWidth={2.2} />,
  },
];

export default function WhatsAppHowItWorksSection() {
  return (
    <section className="relative w-full min-h-screen lg:h-screen lg:max-h-screen bg-[#050811] overflow-hidden flex flex-col justify-center py-16 sm:py-20 lg:py-0">
      {/* ── Background Image & Ambient Lighting ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Authentic Full-Bleed Background Image */}
        <Image
          src="/New_changes/page3background_forwhatsapp.png"
          alt="WhatsApp How It Works Background"
          fill
          priority
          quality={100}
          className="object-cover object-center"
          sizes="100vw"
        />

        {/* Ambient top & bottom stage blend gradients */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#040713] via-[#040713]/80 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#060606] to-transparent pointer-events-none" />
      </div>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full z-10 relative">
        {/* ── Header: Eyebrow, Title & Subtitle ── */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          {/* Eyebrow Pill */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3.5 flex items-center justify-center gap-2.5"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2FF] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00C2FF]" />
            </span>
            <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
              HOW IT WORKS
            </span>
          </motion.div>

          {/* Headline with Masked Split-Line Reveal */}
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-[1.15]">
            <span className="block overflow-hidden py-0.5">
              <motion.span
                initial={{ opacity: 0, y: "100%" }}
                whileInView={{ opacity: 1, y: "0%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="block"
              >
                Get started in
              </motion.span>
            </span>
            <span className="block overflow-hidden py-0.5">
              <motion.span
                initial={{ opacity: 0, y: "100%" }}
                whileInView={{ opacity: 1, y: "0%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="block animate-text-shine bg-gradient-to-r from-[#00C2FF] via-[#7DD3FC] to-[#0066FF] bg-clip-text text-transparent"
              >
                4 simple steps
              </motion.span>
            </span>
          </h2>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-3.5 text-sm sm:text-base text-slate-400 font-normal leading-relaxed max-w-xl mx-auto"
          >
            Set up, recharge, launch and track your WhatsApp campaigns with
            ease.
          </motion.p>
        </div>

        {/* ── 4 Steps Grid with Connectors ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-4 xl:gap-5 items-stretch relative">
          {steps.map((step, idx) => (
            <React.Fragment key={step.number}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="group relative rounded-[22px] bg-[#070D1B]/90 border border-[#14233D] hover:border-[#00C2FF]/60 hover:shadow-[0_16px_36px_rgba(0,194,255,0.18)] p-6 sm:p-7 flex flex-col justify-between min-h-[260px] sm:min-h-[280px] transition-all duration-300 hover:-translate-y-2 backdrop-blur-md overflow-hidden"
              >
                {/* Subtle interior ambient hover gradient */}
                <div className="absolute inset-0 rounded-[22px] bg-gradient-to-b from-[#00C2FF]/0 via-[#00C2FF]/0 to-[#00C2FF]/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                {/* Top Icon with Glowing Squircle */}
                <div className="w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] rounded-[24px] bg-[#091E2A] border border-[#00C2FF]/40 text-[#00C2FF] flex items-center justify-center shadow-[0_0_24px_rgba(0,194,255,0.28)] mb-6 transition-all duration-300 group-hover:scale-110 group-hover:border-[#00C2FF] group-hover:shadow-[0_0_32px_rgba(0,194,255,0.48)]">
                  {step.renderIcon()}
                </div>

                {/* Step Info */}
                <div className="relative z-10">
                  <span className="inline-block bg-[#0B1525] text-slate-400 border border-slate-700/50 text-[10px] font-semibold px-2.5 py-0.5 rounded-full mb-2.5 transition-colors group-hover:border-[#00C2FF]/40 group-hover:text-slate-200">
                    {step.number}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight leading-tight group-hover:text-[#38BDF8] transition-colors">
                    {step.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed mt-1.5 group-hover:text-slate-300 transition-colors">
                    {step.description}
                  </p>
                </div>
              </motion.div>
            </React.Fragment>
          ))}
        </div>

        {/* ── Bottom Banner: Ready to get started with WhatsApp Plan? ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-10 sm:mt-14 rounded-2xl bg-[#061022]/90 border border-[#162744] p-5 sm:p-6 lg:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 backdrop-blur-md"
        >
          {/* Left: WhatsApp Squircle + Text */}
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-12 h-12 rounded-2xl bg-[#25D366] flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(37,211,102,0.4)]">
              {/* WhatsApp SVG Logo */}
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
              <h4 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Ready to get started with{" "}
                <span className="text-[#38BDF8]">WhatsApp Plan?</span>
              </h4>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
                Recharge, send campaigns and engage your customers on their most
                preferred channel.
              </p>
            </div>
          </div>

          {/* Right: Buttons */}
          <div className="flex items-center gap-3.5 shrink-0 self-start md:self-center">
            <Link
              href="/register"
              className="h-11 px-6 rounded-full bg-[#0070F3] hover:bg-[#0060DF] text-white text-xs sm:text-sm font-semibold shadow-[0_0_20px_rgba(0,112,243,0.5)] flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <span>Get Started</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

