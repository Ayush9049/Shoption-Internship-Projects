"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  CreditCard,
  Megaphone,
  LayoutTemplate,
  BarChart3,
  Settings,
  MessageSquare,
  ImageIcon,
  Layers,
  Info,
} from "lucide-react";

export default function WhatsAppFeaturesAndUsageSection() {
  return (
    <section className="relative w-full min-h-screen lg:h-screen lg:max-h-screen bg-[#040713] overflow-hidden flex flex-col justify-center py-16 sm:py-20 lg:py-0">
      {/* ── Ambient Background Lighting ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Soft center-blue/emerald ambient glow */}
        <div className="absolute left-1/3 top-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-gradient-to-b from-[#00C278]/8 via-[#0066FF]/6 to-transparent rounded-full blur-[150px] pointer-events-none" />

        {/* Ambient top & bottom stage blend gradients */}
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#050811] to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#060606] to-transparent pointer-events-none" />
      </div>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full z-10 relative">
        {/* ── Top Half: Everything you need for WhatsApp communication ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start mb-8 sm:mb-10 lg:mb-12">
          {/* Left: Heading & Subtitle */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-5"
          >
            <h2 className="text-2xl sm:text-3xl lg:text-[40px] font-extrabold text-white tracking-tight leading-[1.15]">
              Everything you need for
              <br />
              WhatsApp communication
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 font-normal leading-relaxed mt-4 max-w-sm">
              A complete, easy-to-manage solution to engage your customers on
              WhatsApp.
            </p>
          </motion.div>

          {/* Right: 5 Feature Cards (2x2 Grid + 1 Full Width) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-7 flex flex-col gap-3 sm:gap-4"
          >
            {/* 2x2 Grid */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              {/* 1. Messaging Wallet */}
              <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-3.5 sm:p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#041D17] border border-[#00C278]/25 text-[#00E599] flex items-center justify-center shrink-0 shadow-inner mb-2.5 sm:mb-3">
                  <CreditCard size={16} strokeWidth={2} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Messaging Wallet
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-1 leading-relaxed">
                  Add balance, view usage and transaction history.
                </p>
              </div>

              {/* 2. Campaigns */}
              <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-3.5 sm:p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#041D17] border border-[#00C278]/25 text-[#00E599] flex items-center justify-center shrink-0 shadow-inner mb-2.5 sm:mb-3">
                  <Megaphone size={16} strokeWidth={2} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Campaigns
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-1 leading-relaxed">
                  Create and send promotional, transactional or update campaigns.
                </p>
              </div>

              {/* 3. Templates & Pamphlets */}
              <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-3.5 sm:p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#041D17] border border-[#00C278]/25 text-[#00E599] flex items-center justify-center shrink-0 shadow-inner mb-2.5 sm:mb-3">
                  <LayoutTemplate size={16} strokeWidth={2} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Templates & Pamphlets
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-1 leading-relaxed">
                  Design rich message templates including images, PDFs and carousel messages.
                </p>
              </div>

              {/* 4. Campaign Analytics */}
              <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-3.5 sm:p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#041D17] border border-[#00C278]/25 text-[#00E599] flex items-center justify-center shrink-0 shadow-inner mb-2.5 sm:mb-3">
                  <BarChart3 size={16} strokeWidth={2} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Campaign Analytics
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-1 leading-relaxed">
                  Track sent, delivered, read and click performance for every campaign.
                </p>
              </div>
            </div>

            {/* 5. Full-Width WhatsApp Configuration Card */}
            <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md flex items-start sm:items-center gap-4">
              <div className="w-9 h-9 rounded-xl bg-[#041D17] border border-[#00C278]/25 text-[#00E599] flex items-center justify-center shrink-0 shadow-inner">
                <Settings size={18} strokeWidth={2} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">
                  WhatsApp Configuration
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Set up and manage your WhatsApp business number, templates and
                  messaging preferences.
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* ── Bottom Half: Usage-based pricing ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-6 sm:pt-8 border-t border-white/[0.08]">
          {/* Left: Heading & Subtitle */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-5"
          >
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug">
              Usage-based pricing
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 font-normal leading-relaxed mt-2.5 max-w-sm">
              A simple and transparent model. Recharge your wallet and pay
              based on the type of message you send.
            </p>
          </motion.div>

          {/* Right: 3 Message Type Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
          >
            {/* Card 1: Text Message */}
            <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md">
              <div className="w-9 h-9 rounded-xl bg-[#041D17] border border-[#00C278]/25 text-[#00E599] flex items-center justify-center shrink-0 shadow-inner mb-3">
                <MessageSquare size={18} strokeWidth={2} />
              </div>
              <span className="text-xs text-slate-300 font-semibold block">
                Text Message
              </span>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  ₹0.10
                </span>
                <span className="text-xs text-slate-400 font-normal">
                  / message
                </span>
              </div>
            </div>

            {/* Card 2: Media Message */}
            <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md">
              <div className="w-9 h-9 rounded-xl bg-[#041D17] border border-[#00C278]/25 text-[#00E599] flex items-center justify-center shrink-0 shadow-inner mb-3">
                <ImageIcon size={18} strokeWidth={2} />
              </div>
              <span className="text-xs text-slate-300 font-semibold block">
                Media Message
              </span>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  ₹0.25
                </span>
                <span className="text-xs text-slate-400 font-normal">
                  / message
                </span>
              </div>
            </div>

            {/* Card 3: Carousel Message */}
            <div className="rounded-2xl bg-[#070D1B]/90 border border-[#14233D] hover:border-[#1E3A5F] p-5 transition-all duration-300 hover:-translate-y-1 backdrop-blur-md">
              <div className="w-9 h-9 rounded-xl bg-[#131B38] border border-[#202E5C] text-[#818CF8] flex items-center justify-center shrink-0 shadow-inner mb-3">
                <Layers size={18} strokeWidth={2} />
              </div>
              <span className="text-xs text-slate-300 font-semibold block">
                Carousel Message
              </span>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  ₹0.50
                </span>
                <span className="text-xs text-slate-400 font-normal">
                  / message
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Disclaimer Note at the very bottom */}
        <div className="mt-6 sm:mt-8 flex items-center gap-2 text-[11px] sm:text-xs text-slate-500">
          <Info size={13} className="shrink-0 text-slate-500" />
          <span>
            Indicative rates. Final pricing may vary based on WhatsApp policy
            and message category.
          </span>
        </div>
      </div>
    </section>
  );
}

