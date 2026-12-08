"use client";

import React, { useEffect } from "react";
import { motion } from "framer-motion";

export default function Template({ children }: { children: React.ReactNode }) {
  // Ensure page transitions start at top unless jumping to an anchor hash
  useEffect(() => {
    if (typeof window !== "undefined" && !window.location.hash) {
      if ((window as any).__lenis) {
        (window as any).__lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo(0, 0);
      }
    }
  }, []);

  return (
    <>
      {/* ── Apple / Linear Top Route Laser Glow Indicator ── */}
      <motion.div
        key="route-laser"
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{
          scaleX: [0, 0.45, 0.85, 1],
          opacity: [1, 1, 0.9, 0],
        }}
        transition={{
          duration: 0.55,
          ease: [0.16, 1, 0.3, 1],
        }}
        style={{ originX: 0 }}
        className="fixed top-0 left-0 right-0 h-[2.5px] z-[9999] pointer-events-none bg-gradient-to-r from-[#0066FF] via-[#00C2FF] to-[#38BDF8] shadow-[0_0_15px_rgba(0,194,255,0.95)]"
      />

      {/* ── Page Content Container with smooth ease entrance ── */}
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.32,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="w-full flex-1 flex flex-col"
      >
        {children}
      </motion.div>
    </>
  );
}

