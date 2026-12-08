"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Phone,
  Mail,
  MessageSquare,
  Clock,
  ArrowRight,
  Check,
  Copy,
  ShieldCheck,
  Sparkles,
  Headphones,
  Building2,
} from "lucide-react";
import { Navbar } from "../components/shared/Navbar";
import Footer from "../components/Footer";

export default function ContactPage() {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const officialEmail = "LeadLens.in@gmail.com";
  const officialPhone = "7249666338";
  const formattedPhone = "+91 7249666338";

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(officialEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(officialPhone);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2500);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#060606] text-white">
      {/* ── Modern Navigation ── */}
      <Navbar />

      {/* ── Main Content Container ── */}
      <main className="flex-1 relative overflow-hidden pt-28 sm:pt-36 pb-20">
        {/* Ambient Lighting & Glow Orbs */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <div className="absolute left-1/2 -translate-x-1/2 top-10 w-[700px] h-[350px] bg-gradient-to-b from-[#0066FF]/20 via-[#00C2FF]/10 to-transparent rounded-full blur-[140px]" />
          <div className="absolute right-[-10%] top-1/3 w-[500px] h-[500px] bg-gradient-to-tr from-[#10B981]/10 via-[#00C2FF]/5 to-transparent rounded-full blur-[150px]" />
        </div>

        <div className="max-w-6xl mx-auto px-4.5 xs:px-6 sm:px-8 relative z-10 space-y-12 sm:space-y-16">
          {/* Header Banner */}
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0066FF]/10 border border-[#0066FF]/30 text-[#00C2FF] text-xs font-semibold shadow-[0_0_20px_rgba(0,102,255,0.2)]"
            >
              <Sparkles size={13} className="text-[#00C2FF]" />
              <span>Direct Support & Enterprise Sales</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight"
            >
              Talk to Our Team
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-sm sm:text-base text-slate-300 font-normal leading-relaxed"
            >
              Need a platform walkthrough, custom enterprise integrations, or quick technical help? Reach our team directly via phone, WhatsApp, or email.
            </motion.p>
          </div>

          {/* Primary Contact Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            {/* 1. Direct Phone & WhatsApp Call Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="rounded-3xl bg-[#090D1A]/90 border border-white/10 p-6 sm:p-8 flex flex-col justify-between hover:border-[#00C2FF]/50 transition-all duration-300 shadow-2xl relative overflow-hidden group"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#0066FF]/15 border border-[#0066FF]/30 flex items-center justify-center text-[#00C2FF]">
                    <Phone size={22} />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                    Direct Line
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                    Phone & WhatsApp Number
                  </h3>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5 font-mono tracking-tight">
                    {formattedPhone}
                  </div>
                  <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                    <Clock size={13} className="text-slate-500" />
                    <span>Mon – Sat, 9:30 AM – 7:30 PM IST</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 mt-6 border-t border-white/10 flex flex-wrap items-center gap-3">
                <a
                  href={`tel:${officialPhone}`}
                  className="flex-1 min-w-[130px] py-3 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-[0_4px_16px_rgba(0,102,255,0.4)] cursor-pointer"
                >
                  <Phone size={15} />
                  <span>Call Directly</span>
                </a>

                <a
                  href={`https://wa.me/91${officialPhone}?text=${encodeURIComponent(
                    "Hi LeadLens Team, I would like to know more about your calling analytics and solutions."
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[130px] py-3 px-4 rounded-xl bg-[#03231B] hover:bg-[#063327] border border-[#00C278]/40 text-[#00E599] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <MessageSquare size={15} />
                  <span>WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="py-3 px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  title="Copy Phone Number"
                >
                  {copiedPhone ? (
                    <>
                      <Check size={14} className="text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>

            {/* 2. Official Email Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="rounded-3xl bg-[#090D1A]/90 border border-white/10 p-6 sm:p-8 flex flex-col justify-between hover:border-[#38BDF8]/50 transition-all duration-300 shadow-2xl relative overflow-hidden group"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#00C2FF]/15 border border-[#00C2FF]/30 flex items-center justify-center text-[#00C2FF]">
                    <Mail size={22} />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
                    Support & Sales
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                    Official Email Address
                  </h3>
                  <div className="text-xl sm:text-2xl font-extrabold text-white mt-1.5 break-all tracking-tight">
                    {officialEmail}
                  </div>
                  <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-slate-500" />
                    <span>Typical reply within 2 business hours</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 mt-6 border-t border-white/10 flex flex-wrap items-center gap-3">
                <a
                  href={`mailto:${officialEmail}?subject=Inquiry%20from%20Website`}
                  className="flex-1 min-w-[130px] py-3 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Mail size={15} />
                  <span>Open Mail App</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="flex-1 min-w-[130px] py-3 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-[0_4px_16px_rgba(0,102,255,0.4)] cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check size={15} className="text-white" />
                      <span>Email Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={15} />
                      <span>Copy Email Address</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>

          {/* Helpful Quick Links & FAQ Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Ready to Register card */}
            <div className="rounded-3xl bg-[#090D1A]/80 border border-white/10 p-6 sm:p-8 space-y-4 flex flex-col justify-between hover:border-white/20 transition-all duration-200">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-[#0066FF]/15 border border-[#0066FF]/30 text-[#00C2FF] flex items-center justify-center">
                  <Building2 size={22} />
                </div>
                <h4 className="text-lg font-bold text-white tracking-tight">
                  Ready to Set Up Your Workspace?
                </h4>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  You can register your organization directly online and configure your team hierarchy in minutes.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#00C2FF] hover:text-[#38BDF8] pt-1 group"
                >
                  <span>Register Organization Workspace</span>
                  <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>

            {/* View Pricing Plans Card */}
            <div className="rounded-3xl bg-[#090D1A]/80 border border-white/10 p-6 sm:p-8 space-y-4 flex flex-col justify-between hover:border-white/20 transition-all duration-200">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/30 text-emerald-400 flex items-center justify-center">
                  <Headphones size={22} />
                </div>
                <h4 className="text-lg font-bold text-white tracking-tight">
                  Looking for Package Pricing?
                </h4>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Review our transparent tiers for SIM-based tracking, WhatsApp campaigns, and voice AI intelligence.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-400 hover:text-emerald-300 pt-1 group"
                >
                  <span>Explore Pricing & Add-ons</span>
                  <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── Footer ── */}
      <Footer />
    </div>
  );
}
