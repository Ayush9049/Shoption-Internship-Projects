"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { motion, AnimatePresence, useInView } from "framer-motion";
import { Check } from "lucide-react";
import AppleScrollText from "../shared/AppleScrollText";

const interactionFeaturesCol1 = [
  "Unified customer timeline",
  "Never miss a customer update",
];

const interactionFeaturesCol2 = [
  "Calls, WhatsApp, notes & follow-ups",
  "Faster and more contextual conversations",
];

export default function CustomerInteractionsSection({ className = "" }: { className?: string }) {
  const [isVideoEnded, setIsVideoEnded] = useState(false);
  const [capturedLastFrame, setCapturedLastFrame] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { once: true, amount: 0.25 });

  const handleVideoEnded = () => {
    if (videoRef.current) {
      try {
        const v = videoRef.current;
        const canvas = document.createElement("canvas");
        canvas.width = v.videoWidth || 2944;
        canvas.height = v.videoHeight || 1248;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/png");
          setCapturedLastFrame(dataUrl);

          // Persist the exact captured frame to disk
          fetch("/api/save-last-frame", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image: dataUrl }),
          }).catch(() => {});
        }
      } catch (err) {
        console.warn("Could not capture frame from video:", err);
      }
    }
    setIsVideoEnded(true);
  };

  // Auto-play the video when the section scrolls into viewport
  useEffect(() => {
    if (isInView && videoRef.current && !isVideoEnded) {
      videoRef.current.currentTime = 0;
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn("Autoplay was prevented or video couldn't play:", err);
          setIsVideoEnded(true);
        });
      }
    }
  }, [isInView, isVideoEnded]);

  return (
    <section className={`relative w-full min-h-[100dvh] lg:h-screen lg:max-h-screen bg-[#060606] overflow-hidden flex flex-col justify-between pt-16 sm:pt-11 md:pt-13 lg:pt-15 pb-0 ${className}`}>
      {/* ── Ambient Background Lighting ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Soft centered cyan spotlight behind headline — zero blur overhead */}
        <div
          className="absolute left-1/2 top-20 sm:top-24 md:top-28 -translate-x-1/2 w-[700px] h-[340px] rounded-full pointer-events-none transform-gpu"
          style={{
            background: "radial-gradient(ellipse at center, rgba(0, 194, 255, 0.14) 0%, rgba(0, 102, 255, 0.06) 50%, transparent 75%)",
          }}
        />

        {/* Seamless edge blend gradients — deeper top fade to smoothly integrate into black */}
        <div className="absolute inset-x-0 top-0 h-28 sm:h-36 bg-gradient-to-b from-[#060606] via-[#060606]/80 to-transparent pointer-events-none z-10" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#060606] to-transparent pointer-events-none" />
      </div>

      {/* ── Content: Headline, Subtitle & 2-Col Checklist ── */}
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
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00C2FF] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00C2FF]" />
          </span>
          <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
            UNIFIED TIMELINE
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
              All customer interactions in
            </motion.span>
          </span>
          <span className="block overflow-hidden py-0.5">
            <motion.span
              initial={{ opacity: 0, y: "100%" }}
              whileInView={{ opacity: 1, y: "0%" }}
              viewport={{ once: true }}
              transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="block animate-text-shine bg-gradient-to-r from-[#00C2FF] via-[#7DD3FC] to-[#00C2FF] bg-clip-text text-transparent"
            >
              one place
            </motion.span>
          </span>
        </h2>

        {/* 2. Subtitle with Apple Scroll Word Illumination */}
        <AppleScrollText className="mt-2.5 sm:mt-3.5 text-xs sm:text-sm md:text-[15px] lg:text-[16px] text-[#E2E8F0] font-medium leading-relaxed max-w-2xl mx-auto drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
          Get a complete view of every customer interaction — calls, WhatsApp messages, notes and follow-ups, all in one timeline.
        </AppleScrollText>

        {/* 3. Checklist Items (2-Column Balanced Grid - Single Line) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-4 sm:mt-5 max-w-3xl lg:max-w-4xl mx-auto grid grid-cols-2 gap-x-3.5 sm:flex sm:flex-row items-start sm:items-center justify-center gap-y-3 sm:gap-x-10 lg:gap-x-14 text-left"
        >
          {/* Column 1 */}
          <div className="space-y-5 sm:space-y-3">
            {interactionFeaturesCol1.map((item, idx) => (
              <motion.div
                key={item}
                initial={{ opacity: 0, x: -10, filter: "blur(6px)" }}
                whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: 0.24 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-start sm:items-center gap-2.5 sm:gap-3 group cursor-default transition-transform duration-200 hover:translate-x-1"
              >
                <div className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-[#0066FF]/25 border border-[#00C2FF]/40 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-[0_0_12px_rgba(0,194,255,0.25)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#00C2FF] group-hover:shadow-[0_0_16px_rgba(0,194,255,0.45)]">
                  <Check
                    size={13}
                    strokeWidth={3}
                    className="text-[#00C2FF]"
                  />
                </div>
                <span className="text-[16px] sm:text-sm md:text-[15px] font-semibold sm:font-medium text-white sm:text-[#E2E8F0] group-hover:text-white transition-colors duration-200 sm:whitespace-nowrap leading-snug">
                  {item}
                </span>
              </motion.div>
            ))}
          </div>

          {/* Column 2 */}
          <div className="space-y-5 sm:space-y-3">
            {interactionFeaturesCol2.map((item, idx) => (
              <motion.div
                key={item}
                initial={{ opacity: 0, x: 10, filter: "blur(6px)" }}
                whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: 0.24 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-start sm:items-center gap-2.5 sm:gap-3 group cursor-default transition-transform duration-200 hover:translate-x-1"
              >
                <div className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-[#0066FF]/25 border border-[#00C2FF]/40 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-[0_0_12px_rgba(0,194,255,0.25)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#00C2FF] group-hover:shadow-[0_0_16px_rgba(0,194,255,0.45)]">
                  <Check
                    size={13}
                    strokeWidth={3}
                    className="text-[#00C2FF]"
                  />
                </div>
                <span className="text-[16px] sm:text-sm md:text-[15px] font-semibold sm:font-medium text-white sm:text-[#E2E8F0] group-hover:text-white transition-colors duration-200 sm:whitespace-nowrap leading-snug">
                  {item}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>

      </div>

      {/* ── Visual Graphic: Customer Interactions Hub (Anchored Center / Bottom) ── */}
      <div
        ref={containerRef}
        className="relative w-full z-10 flex-1 flex items-center sm:items-end justify-center px-4 sm:px-6 min-h-0 overflow-hidden pb-4 sm:pb-8 lg:pb-10"
      >
        <motion.div
          initial={{ opacity: 0, y: 35, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl xl:max-w-[920px] h-full max-h-[46vh] sm:max-h-[50vh] md:max-h-[54vh] flex items-center sm:items-end justify-center group"
        >
          {/* Floating Levitation Container */}
          <motion.div
            animate={{ y: [-3, 3, -3] }}
            transition={{
              duration: 7,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="relative h-full flex items-center sm:items-end justify-center select-none"
          >
            {/* Layer 1: Animated Video Playback (Scaled to match static image content size) */}
            <motion.div
              animate={{ opacity: isVideoEnded && capturedLastFrame ? 0 : 1 }}
              transition={{ duration: 0.3 }}
              className="relative h-full flex items-center justify-center"
            >
              <video
                ref={videoRef}
                src="/video/magnific_video-background-removal_2944x1248_24fps_39448.webm"
                muted
                playsInline
                preload="auto"
                onEnded={handleVideoEnded}
                onError={() => setIsVideoEnded(true)}
                style={{ transform: "scale(1.26)" }}
                className="w-auto h-full max-h-[46vh] sm:max-h-[50vh] md:max-h-[54vh] object-contain pointer-events-none origin-center transform-gpu"
              />
            </motion.div>

            {/* Layer 2: Static Image (Exact Last Frame of Video) */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isVideoEnded ? 1 : 0 }}
              transition={{ duration: 0.3 }}
              style={{ transform: "scale(1.26)" }}
              className="absolute inset-0 flex items-center justify-center select-none pointer-events-none origin-center transform-gpu"
            >
              {capturedLastFrame ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={capturedLastFrame}
                  alt="LeadLens All Customer Interactions Timeline"
                  className="w-auto h-full max-h-[46vh] sm:max-h-[50vh] md:max-h-[54vh] object-contain drop-shadow-[0_20px_45px_rgba(0,12,30,0.85)] pointer-events-none"
                />
              ) : (
                <Image
                  src="/figma_assets/section6_interactions_timeline.png"
                  alt="LeadLens All Customer Interactions - Calls, WhatsApp, Notes, and Follow-ups mapped to Rohit Patil"
                  width={2944}
                  height={1248}
                  priority
                  quality={100}
                  className="w-auto h-full max-h-[46vh] sm:max-h-[50vh] md:max-h-[54vh] object-contain drop-shadow-[0_20px_45px_rgba(0,12,30,0.85)] pointer-events-none"
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 920px"
                />
              )}
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

    </section>
  );
}
