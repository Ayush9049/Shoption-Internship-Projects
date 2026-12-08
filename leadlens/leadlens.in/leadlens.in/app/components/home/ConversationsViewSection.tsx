"use client";

import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import AppleScrollText from "../shared/AppleScrollText";

const features = [
  "SIM support",
  "Automatic call recording",
  "Call logs with contact mapping",
  "Works on Android devices",
];

export default function ConversationsViewSection() {
  return (
    <section className="relative w-full min-h-[100dvh] md:min-h-screen lg:h-screen lg:max-h-screen bg-[#060606] overflow-hidden flex items-start">
      {/* ── Background Workspace Image (New Page 2 Design) ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <Image
          src="/New_changes/Page2.png"
          alt="LeadLens Sales Team Call Operations Workspace"
          fill
          priority
          quality={100}
          className="object-cover object-[30%_bottom] sm:object-[25%_center] md:object-[30%_center] lg:object-center brightness-[0.62] sm:brightness-[0.72] md:brightness-[0.80] lg:brightness-[0.85] xl:brightness-[0.92] contrast-[1.02] saturate-[0.95] lg:saturate-[1.05]"
          sizes="100vw"
        />

        {/* Ambient Cyan/Blue Light — soft, balanced ambient illumination */}
        <div className="absolute left-[35%] sm:left-[25%] lg:left-[30%] bottom-14 sm:bottom-24 w-[360px] sm:w-[480px] h-[300px] sm:h-[380px] bg-gradient-to-tr from-[#0066FF]/14 via-[#00C2FF]/10 to-transparent rounded-full blur-[90px] pointer-events-none mix-blend-screen opacity-60 sm:opacity-100" />

        {/* Desktop Exact Figma Gradient Overlay (>= 1280px) */}
        <div
          className="hidden xl:block absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(360deg, #000000 0%, rgba(0, 0, 0, 0) 54.33%, #000000 100%)",
          }}
        />

        {/* Desktop & Tablet responsive vignette on right edge to protect text */}
        <div className="hidden md:block absolute inset-y-0 right-0 w-[70%] lg:w-[60%] xl:w-[45%] bg-gradient-to-l from-[#060606]/95 via-[#060606]/65 to-transparent pointer-events-none" />

        {/* Mobile Optimized Responsive Overlay (< 768px):
            Lower brightness dark-mode shading for text legibility and balanced ambient exposure */}
        <div
          className="block md:hidden absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, #060606 0%, rgba(6, 6, 6, 0.96) 24%, rgba(6, 6, 6, 0.82) 42%, rgba(6, 6, 6, 0.5) 58%, rgba(6, 6, 6, 0.5) 78%, rgba(6, 6, 6, 0.9) 94%, #060606 100%)",
          }}
        />
      </div>

      {/* ── Content Container (Right-aligned matching New Page 2 reference on desktop & iPad Pro, top-aligned to upper dark space) ── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 xl:pr-4 w-full z-10 pt-20 sm:pt-24 md:pt-24 lg:pt-28 xl:pt-32 pb-12 flex justify-end">
        <div className="max-w-xl md:max-w-[540px] lg:max-w-[540px] xl:max-w-[520px] w-full translate-x-0 xl:translate-x-12">

          {/* 1. Eyebrow Tag */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="mb-4 sm:mb-5 flex items-center gap-2.5"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2FF] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00C2FF]" />
            </span>
            <span className="text-[12px] sm:text-[13px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
              BUILT FOR MODERN SALES TEAMS
            </span>
          </motion.div>

          {/* 2. Headline with Masked Split-Line Reveal */}
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-[46px] xl:text-[50px] font-extrabold text-white tracking-tight leading-[1.14]">
            <span className="block overflow-hidden py-0.5">
              <motion.span
                initial={{ opacity: 0, y: "100%" }}
                whileInView={{ opacity: 1, y: "0%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="block"
              >
                Your conversations.
              </motion.span>
            </span>
            <span className="block overflow-hidden py-0.5">
              <motion.span
                initial={{ opacity: 0, y: "100%" }}
                whileInView={{ opacity: 1, y: "0%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="block animate-text-shine bg-gradient-to-r from-white via-[#00C2FF] to-white bg-clip-text text-transparent"
              >
                One clear view.
              </motion.span>
            </span>
          </h2>

          {/* 3. Subtitle with Apple Scroll Word Illumination */}
          <AppleScrollText className="mt-4 sm:mt-5 text-sm sm:text-base md:text-[16px] text-[#E2E8F0] font-medium leading-relaxed max-w-lg drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            Track calls, understand customers, and manage communication from one place.
          </AppleScrollText>

          {/* 4. Checklist Items (2 - 2 Horizontally) */}
          <motion.ul
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-5 sm:mt-8 grid grid-cols-2 gap-x-3.5 sm:gap-x-6 gap-y-5 sm:gap-y-4"
          >
            {features.map((feature, idx) => (
              <motion.li
                key={feature}
                initial={{ opacity: 0, x: 10, filter: "blur(6px)" }}
                whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: 0.35 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-start sm:items-center gap-2.5 sm:gap-3.5 group cursor-default transition-transform duration-200 hover:translate-x-1.5"
              >
                {/* Circular Glowing Checkmark Badge */}
                <div className="w-6 h-6 sm:w-5.5 sm:h-5.5 lg:w-5 lg:h-5 rounded-full bg-[#0066FF]/25 border border-[#00C2FF]/40 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-[0_0_12px_rgba(0,194,255,0.25)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#00C2FF] group-hover:shadow-[0_0_18px_rgba(0,194,255,0.45)]">
                  <Check
                    size={13}
                    strokeWidth={3}
                    className="text-[#00C2FF]"
                  />
                </div>
                <span className="text-[16px] sm:text-sm md:text-[14.5px] lg:text-[15px] font-semibold sm:font-medium text-white sm:text-[#E2E8F0] group-hover:text-white transition-colors duration-200 leading-snug">
                  {feature}
                </span>
              </motion.li>
            ))}
          </motion.ul>

        </div>
      </div>
    </section>
  );
}
