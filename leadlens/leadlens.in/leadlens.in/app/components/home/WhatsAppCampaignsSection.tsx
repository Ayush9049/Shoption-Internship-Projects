"use client";

import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check } from "lucide-react";

const campaignFeaturesCol1 = [
  "Bulk WhatsApp messaging",
  "Pre-defined templates",
];

const campaignFeaturesCol2 = [
  "Delivery and read reports",
  "Link tracking & engagement",
];

export default function WhatsAppCampaignsSection({ className = "" }: { className?: string }) {
  return (
    <section className={`relative w-full h-full min-h-0 bg-[#060606] overflow-hidden flex flex-col justify-between pt-6 sm:pt-8 md:pt-10 lg:pt-12 pb-0 ${className}`}>
      {/* ── Ambient Background Lighting & Official Figma Backdrop ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Authentic Figma designer background glow image */}
        <Image
          src="/figma_assets/section5_background.png"
          alt="WhatsApp Campaigns Lighting"
          fill
          priority
          quality={100}
          className="object-cover object-bottom"
          sizes="100vw"
        />

        {/* Soft centered cyan ambient spotlight behind headline — zero blur overhead */}
        <div
          className="absolute left-1/2 top-20 sm:top-24 md:top-28 -translate-x-1/2 w-[680px] h-[340px] rounded-full pointer-events-none transform-gpu"
          style={{
            background: "radial-gradient(ellipse at center, rgba(0, 194, 255, 0.14) 0%, rgba(0, 102, 255, 0.06) 50%, transparent 75%)",
          }}
        />

        {/* Ambient emerald & cyan glow behind WhatsApp floating elements and laptop */}
        <div
          className="absolute left-1/3 bottom-12 w-[550px] h-[350px] rounded-full pointer-events-none transform-gpu"
          style={{
            background: "radial-gradient(ellipse at center, rgba(37, 211, 102, 0.14) 0%, rgba(0, 194, 255, 0.08) 50%, transparent 75%)",
          }}
        />
        <div
          className="absolute right-1/4 bottom-10 w-[500px] h-[320px] rounded-full pointer-events-none transform-gpu"
          style={{
            background: "radial-gradient(ellipse at center, rgba(0, 194, 255, 0.13) 0%, rgba(0, 85, 255, 0.06) 50%, transparent 75%)",
          }}
        />

        {/* Seamless edge blend gradients — deeper top fade to smoothly integrate into black */}
        <div className="absolute inset-x-0 top-0 h-28 sm:h-36 bg-gradient-to-b from-[#060606] via-[#060606]/80 to-transparent pointer-events-none z-10" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#060606] to-transparent pointer-events-none" />
      </div>

      {/* ── Content: Eyebrow, Headline, Subtitle & 2-Col Checklist ── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full z-10 text-center shrink-0">

        {/* 1. Eyebrow Tag */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mb-2 sm:mb-2.5 flex items-center justify-center gap-2.5"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#25D366]" />
          </span>
          <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
            WHATSAPP CAMPAIGNS
          </span>
        </motion.div>

        {/* 2. Headline with Masked Split-Line Reveal */}
        <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] xl:text-[46px] font-extrabold text-white tracking-tight leading-[1.15]">
          <span className="block overflow-hidden py-0.5">
            <motion.span
              initial={{ opacity: 0, y: "100%" }}
              whileInView={{ opacity: 1, y: "0%" }}
              viewport={{ once: true }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="block"
            >
              Send targeted WhatsApp
            </motion.span>
          </span>
          <span className="block overflow-hidden py-0.5">
            <motion.span
              initial={{ opacity: 0, y: "100%" }}
              whileInView={{ opacity: 1, y: "0%" }}
              viewport={{ once: true }}
              transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="block animate-text-shine bg-gradient-to-r from-[#25D366] via-[#86EFAC] to-[#00C2FF] bg-clip-text text-transparent"
            >
              campaigns
            </motion.span>
          </span>
        </h2>

        {/* 3. Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.14 }}
          className="mt-2.5 sm:mt-3 text-xs sm:text-sm md:text-[15px] lg:text-[16px] text-[#E2E8F0] font-medium leading-relaxed max-w-2xl mx-auto drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
        >
          Reach your leads and customers with personalised messages.
          <br className="hidden sm:block" />
          Track delivery, responses and conversions.
        </motion.p>

        {/* 4. Checklist Items (Vertical Stack on Mobile, 2-Column Grid on Desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-5 sm:mt-5 w-fit sm:w-auto max-w-xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-y-4 sm:gap-y-3 gap-x-0 sm:gap-x-8 lg:gap-x-12 text-left"
        >
          {/* Column 1 */}
          <div className="space-y-4 sm:space-y-3">
            {campaignFeaturesCol1.map((item, idx) => (
              <motion.div
                key={item}
                initial={{ opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: 0.24 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-start sm:items-center gap-3 sm:gap-3 group cursor-default transition-transform duration-200 hover:translate-x-1"
              >
                <div className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-[#0066FF]/25 border border-[#00C2FF]/40 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-[0_0_12px_rgba(0,194,255,0.25)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#25D366] group-hover:shadow-[0_0_16px_rgba(37,211,102,0.45)]">
                  <Check
                    size={13}
                    strokeWidth={3}
                    className="text-[#00C2FF] group-hover:text-[#25D366] transition-colors"
                  />
                </div>
                <span className="text-[16px] sm:text-sm md:text-[15px] font-semibold sm:font-medium text-white sm:text-[#E2E8F0] group-hover:text-white transition-colors duration-200 leading-snug">
                  {item}
                </span>
              </motion.div>
            ))}
          </div>

          {/* Column 2 */}
          <div className="space-y-4 sm:space-y-3">
            {campaignFeaturesCol2.map((item, idx) => (
              <motion.div
                key={item}
                initial={{ opacity: 0, x: 10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: 0.24 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-start sm:items-center gap-3 sm:gap-3 group cursor-default transition-transform duration-200 hover:translate-x-1"
              >
                <div className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-[#0066FF]/25 border border-[#00C2FF]/40 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-[0_0_12px_rgba(0,194,255,0.25)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#25D366] group-hover:shadow-[0_0_16px_rgba(37,211,102,0.45)]">
                  <Check
                    size={13}
                    strokeWidth={3}
                    className="text-[#00C2FF] group-hover:text-[#25D366] transition-colors"
                  />
                </div>
                <span className="text-[16px] sm:text-sm md:text-[15px] font-semibold sm:font-medium text-white sm:text-[#E2E8F0] group-hover:text-white transition-colors duration-200 leading-snug">
                  {item}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>

      </div>

      {/* ── Visual Graphic: WhatsApp Campaigns Dashboard, Phone & 3D Floating Cards ── */}
      <div className="relative w-full z-10 flex-1 flex items-end justify-center px-4 sm:px-6 min-h-0 overflow-visible">
        <motion.div
          initial={{ opacity: 0, y: 35, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl xl:max-w-[880px] h-full max-h-[52vh] sm:max-h-[55vh] md:max-h-[58vh] flex items-end justify-center"
        >
          {/* Subtle glow aura directly behind the WhatsApp laptop & phone — moved down to prevent top line clipping */}
          <div className="absolute top-8 sm:top-12 left-1/2 -translate-x-1/2 w-4/5 h-2/3 bg-gradient-to-b from-[#00C2FF]/14 via-[#25D366]/8 to-transparent blur-3xl pointer-events-none" />

          {/* Floating Levitation Container */}
          <motion.div
            animate={{ y: [-3, 3, -3] }}
            transition={{
              duration: 7,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="relative h-full flex items-end justify-center select-none"
          >
            <Image
              src="/figma_assets/section5_whatsapp_campaigns.png"
              alt="LeadLens WhatsApp Campaigns - Personalized message broadcasts, campaign scheduling, and conversion tracking"
              width={880}
              height={462}
              priority
              quality={100}
              className="w-auto h-full max-h-[52vh] sm:max-h-[55vh] md:max-h-[58vh] object-contain object-bottom drop-shadow-[0_25px_50px_rgba(0,15,35,0.85)] pointer-events-none"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 880px"
            />
          </motion.div>
        </motion.div>
      </div>

    </section>
  );
}
