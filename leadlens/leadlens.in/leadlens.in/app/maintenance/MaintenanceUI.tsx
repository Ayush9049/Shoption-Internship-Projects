"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Wrench, Settings, RefreshCw } from "lucide-react";
import LeadLensLogo from "../components/shared/LeadLensLogo";

export default function MaintenanceUI() {
  return (
    <div className="min-h-screen bg-[#050816] text-[#F8FAFC] flex flex-col justify-between font-sans selection:bg-[#1F8FFF]/30 selection:text-white relative overflow-hidden">
      {/* Abstract light rays/background effects */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-20"
        style={{
          background: "radial-gradient(circle at 50% 30%, rgba(31, 143, 255, 0.25) 0%, rgba(5, 8, 22, 0) 60%)"
        }}
      />

      {/* Header */}
      <header className="w-full h-20 flex items-center justify-between px-6 z-10">
        <div className="flex items-center gap-3">
          <LeadLensLogo imageClassName="h-8 w-auto object-contain" />
          <span className="hidden sm:block text-[9px] uppercase font-semibold tracking-widest text-[#1F8FFF] border-l border-white/20 pl-3">
            Developer Portal
          </span>
        </div>
      </header>

      {/* Main Illustration & Text Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 relative z-10">
        <div className="max-w-xl w-full text-center space-y-8">
          {/* Main Animated Icon Block */}
          <div className="relative inline-flex items-center justify-center mb-4">
            {/* Spinning/rotating outer ring gear */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 12, ease: "linear", repeat: Infinity }}
              className="p-8 rounded-full bg-[#1F8FFF]/5 border border-[#1F8FFF]/20 text-[#1F8FFF]/60 shadow-[0_0_50px_rgba(31,143,255,0.15)]"
            >
              <Settings size={80} />
            </motion.div>

            {/* Inner counter-rotating icon */}
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 6, ease: "linear", repeat: Infinity }}
              className="absolute p-4 rounded-full bg-[#0E1528] border border-white/10 text-[#00E6B8] shadow-lg"
            >
              <Wrench size={32} />
            </motion.div>
          </div>

          {/* Heading */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-3"
          >
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
              Under Maintenance
            </h1>
            <p className="text-sm md:text-base text-[#94A3B8] leading-relaxed max-w-md mx-auto">
              Our site is undergoing scheduled maintenance to upgrade systems and boost reliability. We will be back online shortly.
            </p>
          </motion.div>

          {/* Sub alert status panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-[#0E1528] border border-white/10 max-w-sm mx-auto shadow-inner text-left"
          >
            <RefreshCw className="text-[#1F8FFF] animate-spin shrink-0" size={18} />
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-[#F8FAFC] block">System Status Check</span>
              <span className="text-[11px] text-[#94A3B8] block">Database updates in progress...</span>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full py-8 border-t border-white/10 text-center relative z-10">
        <p className="text-xs text-[#94A3B8]">
          &copy; {new Date().getFullYear()} LeadLens Analytics Inc. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
