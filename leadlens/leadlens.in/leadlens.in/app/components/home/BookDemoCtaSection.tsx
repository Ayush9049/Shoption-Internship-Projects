"use client";

import React, { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import AppleScrollText from "../shared/AppleScrollText";

export default function BookDemoCtaSection({ className = "" }: { className?: string }) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "center center"],
  });

  const laptopScale = useTransform(scrollYProgress, [0, 1], [0.93, 1]);
  const laptopRotateX = useTransform(scrollYProgress, [0, 1], [7, 0]);
  const laptopOpacity = useTransform(scrollYProgress, [0, 1], [0.85, 1]);

  return (
    <>
      <section
        ref={sectionRef}
        className={`relative w-full min-h-[580px] lg:h-[680px] xl:h-[720px] bg-[#02050E] overflow-hidden flex items-center py-20 lg:py-0 ${className}`}
      >
        {/* ── Background: 3D Laptop & Floating Cards Scene with Apple Scroll Perspective ── */}
        <motion.div
          style={{
            scale: laptopScale,
            rotateX: laptopRotateX,
            opacity: laptopOpacity,
            transformPerspective: 1200,
          }}
          className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden origin-bottom transform-gpu"
        >
          <Image
            src="/figma_assets/pre_footer_laptop_scene.png"
            alt="LeadLens Platform Experience - Laptop and connected channels"
            fill
            priority
            quality={100}
            className="object-cover object-right lg:object-center"
            sizes="100vw"
          />

          {/* Left-edge vignette gradient to ensure perfect text contrast */}
          <div className="absolute inset-y-0 left-0 w-full lg:w-[58%] bg-gradient-to-r from-[#02050E] via-[#02050E]/85 to-transparent pointer-events-none" />

          {/* Section top & bottom blend gradients */}
          <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#030714] to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#030611] to-transparent pointer-events-none" />
        </motion.div>

        {/* ── Content Container (Left-aligned matching Figma Reference) ── */}
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full z-10 relative">
          <div className="max-w-xl">
            
            {/* 1. Eyebrow */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="mb-4 sm:mb-5 flex items-center gap-2.5"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2FF] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00C2FF]" />
              </span>
              <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
                READY TO TRANSFORM YOUR COMMUNICATION?
              </span>
            </motion.div>

            {/* 2. Headline with Masked Split-Line Reveal */}
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-[48px] xl:text-[52px] font-extrabold text-white tracking-tight leading-[1.12]">
              <span className="block overflow-hidden py-0.5">
                <motion.span
                  initial={{ opacity: 0, y: "100%" }}
                  whileInView={{ opacity: 1, y: "0%" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="block"
                >
                  Book a Demo and see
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
                  LeadLens in action.
                </motion.span>
              </span>
            </h2>

            {/* 3. Subtitle with Apple Scroll Word-by-Word Illumination */}
            <AppleScrollText className="mt-4 sm:mt-5 text-sm sm:text-base md:text-[17px] text-[#E2E8F0] font-medium leading-relaxed max-w-lg drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              Get a personalised demo and explore how LeadLens can help your business grow.
            </AppleScrollText>

            {/* 4. CTA Button: Talk to Our Expert */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 sm:mt-9 flex items-center"
            >
              <Link
                href="/contact"
                className="px-7 py-3.5 rounded-xl sm:rounded-full bg-[#0B1528]/90 hover:bg-[#0E1B33] border border-white/20 hover:border-[#00C2FF]/60 text-white text-sm sm:text-[15px] font-semibold transition-all duration-300 inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_4px_20px_rgba(0,0,0,0.4)] backdrop-blur-md hover:-translate-y-0.5 active:translate-y-0 hover:shadow-[0_0_25px_rgba(0,194,255,0.3)]"
              >
                <span>Talk to Our Expert</span>
                <ArrowRight size={16} className="text-[#00C2FF]" />
              </Link>
            </motion.div>

          </div>
        </div>
      </section>
    </>
  );
}
