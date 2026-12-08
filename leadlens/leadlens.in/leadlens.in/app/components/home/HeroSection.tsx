"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Play, X, Phone, Users, Sparkles } from "lucide-react";

export default function HeroSection() {
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);

  return (
    <>
      {/* ── Exact Full-Bleed Hero Section matching New Figma Design ── */}
      <section className="relative w-full min-h-[100dvh] lg:h-screen lg:max-h-screen bg-[#060606] overflow-hidden flex flex-col justify-between">

        {/* 1. Full-Bleed Background Environment Image */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <Image
            src="/New_changes/Hero_page_background.png"
            alt="LeadLens AI Communication Engine"
            fill
            priority
            quality={100}
            className="object-cover object-[72%_bottom] sm:object-[75%_center] lg:object-center"
            sizes="100vw"
          />

          {/* Desktop Exact Figma Gradient Overlay */}
          <div
            className="hidden lg:block absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(98.86deg, rgba(0, 0, 0, 0.8) 9.42%, rgba(11, 35, 43, 0.064) 78.5%, rgba(6, 6, 6, 0.8) 159.85%)",
            }}
          />

          {/* Mobile & Tablet Optimized Responsive Overlay:
              1. Top dark scrim protects text and buttons with 100% legibility
              2. Middle window reveals the woman working on laptop cleanly below the buttons
              3. Bottom vignette grounds the bottom feature bar cleanly */}
          <div
            className="block lg:hidden absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(180deg, #060606 0%, rgba(6, 6, 6, 0.95) 28%, rgba(6, 6, 6, 0.65) 45%, rgba(6, 6, 6, 0.15) 60%, rgba(6, 6, 6, 0.85) 88%, #060606 100%)",
            }}
          />

          {/* Mobile subtle horizontal edge vignettes to soften any cropped floating cards */}
          <div
            className="block lg:hidden absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse at 70% 65%, transparent 45%, rgba(6, 6, 6, 0.65) 100%)",
            }}
          />
        </div>

        {/* 2. Content Container: Left-Aligned 1:1 to New Design */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 xs:px-6 sm:px-8 lg:px-12 flex-1 flex flex-col justify-between pt-24 sm:pt-32 md:pt-36 pb-6 sm:pb-10">

          {/* Left Hero Content Block */}
          <div className="max-w-2xl text-left flex flex-col items-start">

            {/* Eyebrow */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="mb-3.5 sm:mb-4.5 flex items-center gap-2.5"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2FF] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00C2FF]" />
              </span>
              <span className="text-[11px] sm:text-[12px] md:text-[13px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
                FROM CONVERSATION TO CONVERSION
              </span>
            </motion.div>

            {/* Headline with Masked Split-Line Reveal & Cyan Text Shine */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[48px] xl:text-[54px] font-extrabold text-white tracking-tight leading-[1.14]">
              <span className="block overflow-hidden py-0.5">
                <motion.span
                  initial={{ opacity: 0, y: "100%" }}
                  animate={{ opacity: 1, y: "0%" }}
                  transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                  className="block"
                >
                  World’s first{" "}
                  <span className="text-[#00C2FF] bg-gradient-to-r from-[#00C2FF] via-[#7DD3FC] to-[#00C2FF] bg-clip-text text-transparent animate-text-shine">
                    SIM based
                  </span>
                </motion.span>
              </span>
              <span className="block overflow-hidden py-0.5">
                <motion.span
                  initial={{ opacity: 0, y: "100%" }}
                  animate={{ opacity: 1, y: "0%" }}
                  transition={{ duration: 0.7, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="block"
                >
                  <span className="text-[#00C2FF] bg-gradient-to-r from-[#00C2FF] via-[#7DD3FC] to-[#00C2FF] bg-clip-text text-transparent animate-text-shine">
                    AI engine
                  </span>{" "}
                  for communication
                </motion.span>
              </span>
            </h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mt-4 sm:mt-5 md:mt-6 text-sm sm:text-base md:text-[15px] lg:text-[16px] text-[#E2E8F0] max-w-xl font-medium leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
            >
              Turn every business call, WhatsApp and message into actionable insights.
              Track, analyse and scale your field communication effortlessly.
            </motion.p>

            {/* Dual Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 sm:mt-8 md:mt-9 flex flex-wrap items-center gap-3.5 sm:gap-4"
            >
              {/* Primary CTA: Get Started */}
              <Link
                href="/register"
                className="relative overflow-hidden group h-[46px] sm:h-[48px] px-6 sm:px-7 rounded-[12px] text-[14px] sm:text-[15px] font-semibold text-white bg-[#0066FF] shadow-[0_4px_20px_rgba(0,102,255,0.45),0_12px_28px_rgba(0,102,255,0.35)] hover:bg-[#0055EE] hover:shadow-[0_6px_25px_rgba(0,102,255,0.65),0_16px_36px_rgba(0,102,255,0.45)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="absolute inset-0 w-full h-full -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                <span className="relative z-10">Get Started</span>
                <ArrowRight
                  size={16}
                  className="relative z-10 transition-transform group-hover:translate-x-1 duration-200"
                />
              </Link>

              {/* Secondary CTA: Watch Video */}
              <button
                type="button"
                onClick={() => setIsVideoModalOpen(true)}
                className="h-[44px] sm:h-[48px] px-4 xs:px-5 sm:px-6 rounded-[12px] text-[13.5px] sm:text-[15px] font-medium text-[#CBD5E1] bg-[#0A1628]/75 border border-[#1E293B] hover:bg-[#0F1E38]/90 hover:border-[#38BDF8]/40 hover:text-white transition-all duration-200 flex items-center justify-center gap-2 group backdrop-blur-md cursor-pointer shadow-[0_4px_20px_rgba(0,194,255,0.12)] hover:shadow-[0_4px_25px_rgba(0,194,255,0.25)] hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
              >
                <span className="w-5.5 h-5.5 sm:w-6 sm:h-6 rounded-full bg-[#1E293B] border border-white/10 flex items-center justify-center shrink-0 group-hover:bg-[#0066FF]/30 group-hover:border-[#00C2FF]/40 transition-colors">
                  <Play
                    size={10}
                    className="fill-[#00C2FF] text-[#00C2FF] ml-0.5 transition-transform group-hover:scale-110"
                  />
                </span>
                <span>Watch Video</span>
              </button>
            </motion.div>
          </div>

          {/* 3. Bottom Feature Highlights Bar */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-10 sm:mt-16 lg:mt-auto pt-4 sm:pt-6 w-full flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2.5 text-xs sm:text-[13px] font-medium text-[#E2E8F0] select-none"
          >
            <div className="flex items-center gap-2 text-[#E2E8F0] hover:text-white transition-colors duration-200 cursor-default group drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              <Phone size={13} className="text-[#00C2FF] transition-transform duration-200 group-hover:scale-110 shrink-0" />
              <span className="text-[#E2E8F0] group-hover:text-white transition-colors leading-none">Call Tracking</span>
            </div>

            <span className="text-white/30 select-none leading-none">|</span>

            <div className="flex items-center gap-2 text-[#E2E8F0] hover:text-white transition-colors duration-200 cursor-default group drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              <Sparkles size={13} className="text-[#00C2FF] transition-transform duration-200 group-hover:scale-110 shrink-0" />
              <span className="text-[#E2E8F0] group-hover:text-white transition-colors leading-none">AI Sentiment</span>
            </div>

            <span className="text-white/30 select-none leading-none">|</span>

            <div className="flex items-center gap-2 text-[#E2E8F0] hover:text-white transition-colors duration-200 cursor-default group drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="currentColor"
                className="text-[#00C2FF] transition-transform duration-200 group-hover:scale-110 shrink-0"
              >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              <span className="text-[#E2E8F0] group-hover:text-white transition-colors leading-none">Whatsapp Campaigns</span>
            </div>

            <span className="text-white/30 select-none leading-none">|</span>

            <div className="flex items-center gap-2 text-[#E2E8F0] hover:text-white transition-colors duration-200 cursor-default group drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              <Users size={13} className="text-[#00C2FF] transition-transform duration-200 group-hover:scale-110 shrink-0" />
              <span className="text-[#E2E8F0] group-hover:text-white transition-colors leading-none">Lead Management</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Interactive Demo Video Modal ── */}
      <AnimatePresence>
        {isVideoModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsVideoModalOpen(false)}
              className="fixed inset-0 bg-black/85 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-4xl bg-[#090D1A] border border-[#1E293B] rounded-2xl overflow-hidden shadow-[0_25px_60px_rgba(0,0,0,0.8),0_0_40px_rgba(0,102,255,0.2)] z-10"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E293B] bg-[#050814]/70">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#00C2FF] animate-pulse" />
                  <h3 className="text-base font-semibold text-white">
                    LeadLens Product Tour &amp; Overview
                  </h3>
                </div>
                <button
                  onClick={() => setIsVideoModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close video"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="relative aspect-video w-full bg-black flex items-center justify-center">
                <video
                  className="w-full h-full object-contain"
                  src="/bookdemovideo/leadlens-2.0-demo.mp4"
                  controls
                  autoPlay
                  playsInline
                  preload="auto"
                >
                  Your browser does not support the video tag.
                </video>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
