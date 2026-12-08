"use client";

import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import AppleScrollText from "../shared/AppleScrollText";

const sentimentFeatures = [
  "AI generated call summary",
  "Positive / Neutral / Negative sentiment",
  "Key topics & action items",
  "Multi-language support",
];

export default function AiSentimentSection() {
  return (
    <section className="relative w-full min-h-[100dvh] lg:h-screen lg:max-h-screen bg-[#060606] overflow-hidden flex flex-col justify-between pt-20 sm:pt-20 lg:pt-16 pb-0">
      {/* ── Background Artwork (Page 3 Design) ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <Image
          src="/New_changes/page3.png"
          alt="LeadLens AI Sentiment Analysis Environment"
          fill
          priority
          quality={100}
          className="object-cover object-bottom"
          sizes="100vw"
        />

        {/* Exact Figma Gradient Overlay */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(360deg, rgba(0, 0, 0, 0) 33.65%, #000000 100%)",
          }}
        />

        {/* Soft atmospheric gradient to protect text legibility across all viewports */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#060606]/90 via-[#060606]/50 to-transparent pointer-events-none" />
      </div>

      {/* ── Main Section Container: Header on Top Left & Checklist on Top Right ── */}
      <div className="max-w-7xl mx-auto px-5 xs:px-6 sm:px-8 lg:px-12 w-full z-10">
        <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-10 xl:gap-12 items-start justify-between">
          
          {/* Left Column: Eyebrow, Headline & Subtitle */}
          <div className="lg:col-span-7 xl:col-span-7 max-w-xl">
            {/* 1. Eyebrow Tag */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="mb-3.5 sm:mb-4 flex items-center gap-2.5"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2FF] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00C2FF]" />
              </span>
              <span className="text-[11px] sm:text-[12px] md:text-[13px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
                AI SENTIMENT ANALYSIS
              </span>
            </motion.div>

            {/* 2. Headline with Masked Split-Line Reveal */}
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-[44px] xl:text-[48px] font-extrabold text-white tracking-tight leading-[1.15]">
              <span className="block overflow-hidden py-0.5">
                <motion.span
                  initial={{ opacity: 0, y: "100%" }}
                  whileInView={{ opacity: 1, y: "0%" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="block"
                >
                  Understand customer intent
                </motion.span>
              </span>
              <span className="block overflow-hidden py-0.5">
                <motion.span
                  initial={{ opacity: 0, y: "100%" }}
                  whileInView={{ opacity: 1, y: "0%" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="block"
                >
                  with{" "}
                  <span className="text-[#00C2FF] bg-gradient-to-r from-[#00C2FF] via-[#7DD3FC] to-[#00C2FF] bg-clip-text text-transparent animate-text-shine">
                    AI
                  </span>
                </motion.span>
              </span>
            </h2>

            {/* 3. Subtitle with Apple Scroll Word Illumination */}
            <AppleScrollText className="mt-3.5 sm:mt-4 md:mt-5 text-sm sm:text-base md:text-[16px] text-[#E2E8F0] font-medium leading-relaxed max-w-lg drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              Get AI generated call summaries, sentiment analysis and key highlights from every conversation.
            </AppleScrollText>
          </div>

          {/* Right Column: 4-Item Feature Checklist (2x2 on Mobile, Vertical Stack on Desktop) */}
          <div className="lg:col-span-5 xl:col-span-5 flex justify-start lg:justify-end lg:pt-8 xl:pt-10">
            <motion.ul
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="w-full grid grid-cols-2 gap-x-3.5 xs:gap-x-4 sm:gap-x-6 gap-y-2.5 sm:gap-y-3 lg:flex lg:flex-col lg:space-y-3.5 lg:gap-0 lg:w-auto"
            >
              {sentimentFeatures.map((feature, idx) => (
                <motion.li
                  key={feature}
                  initial={{ opacity: 0, x: 10, filter: "blur(6px)" }}
                  whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: 0.3 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-center gap-3.5 group cursor-default transition-transform duration-200 hover:translate-x-1.5"
                >
                  {/* Circular Glowing Checkmark Badge */}
                  <div className="w-5 h-5 rounded-full bg-[#0066FF]/25 border border-[#00C2FF]/40 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(0,194,255,0.25)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#00C2FF] group-hover:shadow-[0_0_18px_rgba(0,194,255,0.45)]">
                    <Check
                      size={11}
                      strokeWidth={3}
                      className="text-[#00C2FF]"
                    />
                  </div>
                  <span className="text-[12.5px] xs:text-[13px] sm:text-[14px] lg:text-[16px] font-medium text-slate-200 sm:text-[#E2E8F0] group-hover:text-white transition-colors duration-200 leading-snug lg:whitespace-nowrap">
                    {feature}
                  </span>
                </motion.li>
              ))}
            </motion.ul>
          </div>

        </div>
      </div>

      {/* Spacer to give bottom artwork breathing room */}
      <div className="w-full flex-1 min-h-0 pointer-events-none" />
    </section>
  );
}
