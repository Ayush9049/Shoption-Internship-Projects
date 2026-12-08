"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  ArrowRight,
  Users,
  BarChart3,
  PhoneCall,
  Layers,
  X,
  Volume2,
  VolumeX,
  Maximize2,
  Video,
  Sparkles,
} from "lucide-react";
import { Navbar } from "../components/shared/Navbar";
import Footer from "../components/Footer";

// ============================================================================
// BACKEND ROUTE DOCUMENTATION (LeadLens Discover Video Hub)
// ----------------------------------------------------------------------------
// BACKEND ROUTE NEEDED: GET /api/discover/featured
//   - Description: Retrieves the current featured video details, thumbnail,
//     streaming URL (HLS / MP4), subtitle tracks, and author metadata.
//   - Response: { id, title, category, description, duration, videoUrl, posterUrl }
//
// BACKEND ROUTE NEEDED: GET /api/discover/product-videos
//   - Description: Retrieves the list of product feature showcase videos.
//   - Query: ?category=all|leads|analytics|dialer|workforce
//   - Response: { videos: Array<{ id, title, duration, description, tag, videoUrl, posterUrl }> }
//
// BACKEND ROUTE NEEDED: GET /api/discover/customer-stories
//   - Description: Retrieves customer testimonials, case study video links,
//     company name, executive quotes, and client logos.
//   - Response: { stories: Array<{ id, quote, author, role, company, duration, videoUrl, posterUrl, companyLogoUrl }> }
//
// BACKEND ROUTE NEEDED: POST /api/discover/analytics/event
//   - Description: Tracks viewer retention and video play engagement metrics.
//   - Body: { videoId: string, event: "play" | "pause" | "progress_25" | "progress_50" | "complete", watchedSeconds: number }
// ============================================================================

export interface VideoItem {
  id: string;
  category: string;
  title: string;
  description: string;
  duration: string;
  durationSec: number;
  videoUrl?: string;
  badge?: string;
  author?: string;
  role?: string;
}

const FEATURED_VIDEO: VideoItem = {
  id: "featured-action",
  category: "PRODUCT OVERVIEW",
  title: "See LeadLens in Action",
  description:
    "A quick walkthrough of how LeadLens helps you track, analyse and grow with call intelligence.",
  duration: "03:24",
  durationSec: 204,
  videoUrl: "", // Actual video URL will be provided by user
};

const PRODUCT_VIDEOS: VideoItem[] = [
  {
    id: "lead-management",
    category: "FEATURE SHOWCASE",
    title: "Lead Management",
    description: "Capture, organise and assign leads with ease.",
    duration: "02:46",
    durationSec: 166,
    badge: "CRM & LEADS",
    videoUrl: "",
  },
  {
    id: "calling-analytics",
    category: "FEATURE SHOWCASE",
    title: "Calling Analytics",
    description: "Turn every call into actionable insights with AI.",
    duration: "03:12",
    durationSec: 192,
    badge: "AI INTELLIGENCE",
    videoUrl: "",
  },
  {
    id: "auto-dialer",
    category: "FEATURE SHOWCASE",
    title: "Auto Dialer",
    description: "Reach more leads, faster and smarter.",
    duration: "02:08",
    durationSec: 128,
    badge: "PRODUCTIVITY",
    videoUrl: "",
  },
  {
    id: "workforce-management",
    category: "FEATURE SHOWCASE",
    title: "Workforce Management",
    description: "Manage your teams, roles and performance in one place.",
    duration: "02:37",
    durationSec: 157,
    badge: "TEAM OPS",
    videoUrl: "",
  },
];

const CUSTOMER_STORY: VideoItem = {
  id: "customer-story-shoption",
  category: "CUSTOMER STORY",
  title: "Sharad R. Kale — Shoption Pvt. Ltd",
  description:
    "With LeadLens, our team’s call productivity and lead conversions have improved significantly.",
  author: "Sharad R. Kale",
  role: "Founder , Shoption Pvt.Ltd",
  duration: "04:28",
  durationSec: 268,
  videoUrl: "",
};

export default function DiscoverClient() {
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Playback timer simulation for video placeholder when no native video URL is provided yet
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (activeVideo && isPlaying && !activeVideo.videoUrl) {
      interval = setInterval(() => {
        setCurrentTimeSec((prev) => {
          if (prev >= activeVideo.durationSec) {
            setIsPlaying(false);
            return activeVideo.durationSec;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeVideo, isPlaying]);

  const handleOpenVideo = (video: VideoItem) => {
    // BACKEND ROUTE NEEDED: POST /api/discover/analytics/event { videoId: video.id, event: "play", watchedSeconds: 0 }
    setActiveVideo(video);
    setCurrentTimeSec(0);
    setIsPlaying(true);
  };

  const handleCloseVideo = () => {
    // BACKEND ROUTE NEEDED: POST /api/discover/analytics/event { videoId: activeVideo?.id, event: "pause", watchedSeconds: currentTimeSec }
    setActiveVideo(null);
    setIsPlaying(false);
    setCurrentTimeSec(0);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  };

  const progressPercentage = activeVideo
    ? Math.min(100, (currentTimeSec / activeVideo.durationSec) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-[#030714] text-white selection:bg-[#0066FF] selection:text-white relative overflow-x-hidden flex flex-col justify-between">
      {/* ── Fixed Navigation Bar ── */}
      <Navbar />

      {/* ── Ambient Radial Glows (Figma node 666:162) ── */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[1440px] h-[1000px] -z-10 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 50% 20%, rgba(37,99,235,0.20) 0%, rgba(0,102,255,0.08) 45%, rgba(3,7,20,0) 80%)",
        }}
      />
      <div
        className="pointer-events-none absolute top-[550px] left-1/3 -translate-x-1/2 w-[900px] h-[750px] -z-10 opacity-40 blur-[130px]"
        style={{
          background:
            "radial-gradient(circle, rgba(14,165,233,0.18) 0%, rgba(37,99,235,0.06) 50%, transparent 80%)",
        }}
      />

      {/* ── Main Content Container (Figma node 666:501) ── */}
      <main className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-36 pb-24 flex-1 flex flex-col gap-14 sm:gap-16">
        {/* ── 1. Hero Section (Figma node 666:502) ── */}
        <section className="relative flex flex-col items-start pt-4 sm:pt-6 pb-2">
          {/* Video Hub Pill Badge (Figma node 666:553) */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#12243d]/80 border border-[#3b82f6]/30 backdrop-blur-md mb-5 shadow-[0_2px_12px_rgba(59,130,246,0.15)]">
            <div className="size-3.5 text-[#4fa0ff] flex items-center justify-center">
              <Video size={13} className="text-[#4fa0ff]" />
            </div>
            <span className="text-xs font-semibold text-[#4fa0ff] tracking-wide select-none">
              Video Hub
            </span>
          </div>

          {/* Heading 1 (Figma node 666:557) */}
          <h1 className="text-4xl sm:text-5xl md:text-[54px] font-extrabold text-white tracking-[-1.35px] leading-[1.08] max-w-2xl mb-4">
            Discover What <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-[#38bdf8]">
              LeadLens Can Do
            </span>
          </h1>

          {/* Subtitle / Description (Figma node 666:559) */}
          <p className="text-base sm:text-lg text-[#94a3b8] max-w-[530px] leading-relaxed font-normal">
            Watch product videos, explore key features and hear from our
            customers on how LeadLens transforms their business conversations.
          </p>
        </section>

        {/* ── 2. Featured Video Section (Figma node 666:561) ── */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white tracking-[-0.6px]">
              Featured Video
            </h2>
          </div>

          {/* Main Horizontal Featured Card (Figma node 666:564) */}
          <div className="relative group rounded-2xl bg-[#0d1420] border border-[rgba(30,41,59,0.9)] p-5 sm:p-7 shadow-[0_20px_40px_rgba(0,0,0,0.6)] hover:border-[#2563eb]/50 transition-all duration-300 overflow-hidden">
            {/* Subtle card glow overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#2563eb]/[0.04] via-transparent to-transparent pointer-events-none" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-center relative z-10">
              {/* Left Video Thumbnail (Laptop Overview Mockup - Figma node 666:567) */}
              <div
                onClick={() => handleOpenVideo(FEATURED_VIDEO)}
                className="lg:col-span-5 relative w-full h-[240px] sm:h-[300px] rounded-xl bg-[#0b1322] border border-[#1e293b] overflow-hidden cursor-pointer group/thumb select-none shadow-inner"
              >
                {/* Simulated Laptop / Software Workspace Preview */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#122036] via-[#09101d] to-[#040812] p-5 flex flex-col justify-between">
                  {/* Top Bar of Simulated Interface */}
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <div className="flex items-center gap-2">
                      <div className="size-2.5 rounded-full bg-rose-500/80" />
                      <div className="size-2.5 rounded-full bg-amber-500/80" />
                      <div className="size-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <div className="h-3 w-28 rounded-md bg-white/[0.08]" />
                  </div>

                  {/* Centered Graphic Abstract Preview */}
                  <div className="grid grid-cols-3 gap-2 opacity-50 px-2">
                    <div className="h-14 rounded-lg bg-[#2563eb]/20 border border-[#2563eb]/40" />
                    <div className="h-14 rounded-lg bg-[#38bdf8]/15 border border-[#38bdf8]/30" />
                    <div className="h-14 rounded-lg bg-[#a855f7]/15 border border-[#a855f7]/30" />
                  </div>

                  {/* Foreground Graphic Branding Overlay (Figma node 666:573) */}
                  <div className="flex flex-col gap-1.5 z-10">
                    <div className="flex items-center gap-2">
                      <div className="size-6 rounded-md bg-[#2f80ed] flex items-center justify-center text-white text-[11px] font-extrabold shadow-sm">
                        L
                      </div>
                      <span className="text-white text-xs font-semibold tracking-wide">
                        LeadLens
                      </span>
                    </div>
                    <p className="text-white text-base font-bold leading-tight drop-shadow-sm">
                      LeadLens
                    </p>
                    <p className="text-[#cbd5e1] text-xs font-medium">
                      Product Overview
                    </p>
                  </div>
                </div>

                {/* Central Play Button (Figma node 666:568) */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="size-16 rounded-full bg-[#0f172a]/75 backdrop-blur-md border border-white/40 flex items-center justify-center pl-1 text-white shadow-[0_10px_25px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover/thumb:scale-110 group-hover/thumb:bg-[#2563eb] group-hover/thumb:border-transparent">
                    <Play size={26} className="fill-white translate-x-0.5" />
                  </div>
                </div>

                {/* Duration Badge (Figma node 666:599) */}
                <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded bg-black/80 border border-white/10 text-[11px] font-medium text-[#cbd5e1]">
                  03:24
                </div>
              </div>

              {/* Right Card Content (Figma node 666:601) */}
              <div className="lg:col-span-7 flex flex-col items-start gap-4">
                {/* Category Tag (Figma node 666:602) */}
                <span className="inline-flex items-center px-3 py-1 rounded-md bg-[#132238] border border-[rgba(30,58,138,0.5)] text-[#cbd5e1] text-[11px] font-bold tracking-[0.55px] uppercase select-none">
                  PRODUCT OVERVIEW
                </span>

                {/* Content Title (Figma node 666:604) */}
                <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-[-0.75px] leading-snug">
                  See LeadLens in Action
                </h3>

                {/* Content Subtext (Figma node 666:606) */}
                <p className="text-sm sm:text-base text-[#94a3b8] leading-relaxed max-w-xl">
                  A quick walkthrough of how LeadLens helps you track, analyse
                  and grow with call intelligence.
                </p>

                {/* CTA Button (Figma node 666:608) */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleOpenVideo(FEATURED_VIDEO)}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#2f80ed] hover:bg-[#2563eb] text-white font-semibold text-sm shadow-[0_4px_14px_rgba(47,128,237,0.35)] transition-all duration-200 active:scale-95 cursor-pointer"
                  >
                    <Play size={15} className="fill-white" />
                    <span>Watch Now</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. Product Videos Grid Section (Figma node 666:614) ── */}
        <section className="flex flex-col gap-6">
          {/* Section Title & Navigation Link (Figma node 666:615) */}
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white tracking-[-0.6px]">
              Product Videos
            </h2>

            <Link
              href="/discover/videos"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2f80ed] hover:text-[#60a5fa] transition-colors cursor-pointer group"
            >
              <span>View All Videos</span>
              <ArrowRight
                size={15}
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </div>

          {/* 4 Column Video Cards Grid (Figma node 666:623) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Card 1: Lead Management (Figma node 666:624) */}
            <div
              onClick={() => handleOpenVideo(PRODUCT_VIDEOS[0])}
              className="group flex flex-col rounded-2xl bg-[#09101c] border border-[rgba(30,41,59,0.8)] p-3 hover:border-[#2563eb]/60 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-2xl hover:-translate-y-0.5"
            >
              {/* Thumbnail Container (Figma node 666:625) */}
              <div className="aspect-[16/10] bg-[#0f1726] border border-[rgba(30,41,59,0.8)] rounded-xl relative overflow-hidden flex flex-col justify-between p-3 select-none">
                {/* Simulated Dashboard UI Preview */}
                <div className="flex items-center justify-between">
                  <div className="h-1.5 w-12 rounded bg-blue-500/70" />
                  <div className="flex items-center gap-1">
                    <div className="size-1.5 rounded-full bg-slate-600" />
                    <div className="size-1.5 rounded-full bg-slate-600" />
                  </div>
                </div>

                {/* Wireframe bars */}
                <div className="flex flex-col gap-1.5 opacity-60">
                  <div className="h-3 w-full rounded bg-slate-800" />
                  <div className="h-3 w-full rounded bg-slate-800" />
                  <div className="h-3 w-3/4 rounded bg-slate-800" />
                </div>

                {/* Central Play Button (Figma node 666:636) */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="size-11 rounded-full bg-black/60 backdrop-blur-sm border border-white/40 flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb]">
                    <Play size={18} className="fill-white translate-x-0.5" />
                  </div>
                </div>

                {/* Timestamp Badge (Figma node 666:640) */}
                <div className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/10 text-[10px] font-semibold text-[#cbd5e1]">
                  02:46
                </div>
              </div>

              {/* Video Details (Figma node 666:643) */}
              <div className="pt-3.5 px-1 pb-1 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded flex items-center justify-center text-[#38bdf8]">
                    <Users size={16} />
                  </div>
                  <h3 className="text-[15px] font-bold text-white tracking-tight">
                    Lead Management
                  </h3>
                </div>
                <p className="text-xs text-[#94a3b8] pl-7 leading-relaxed font-normal">
                  Capture, organise and assign leads with ease.
                </p>
              </div>
            </div>

            {/* Card 2: Calling Analytics (Figma node 666:652) */}
            <div
              onClick={() => handleOpenVideo(PRODUCT_VIDEOS[1])}
              className="group flex flex-col rounded-2xl bg-[#09101c] border border-[rgba(30,41,59,0.8)] p-3 hover:border-[#2563eb]/60 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-2xl hover:-translate-y-0.5"
            >
              {/* Thumbnail Container (Figma node 666:653) */}
              <div className="aspect-[16/10] bg-[#0f1726] border border-[rgba(30,41,59,0.8)] rounded-xl relative overflow-hidden flex items-center justify-center p-3 select-none">
                {/* Simulated Audio Waveform Bars (Figma node 666:654) */}
                <div className="flex items-center gap-1 opacity-75">
                  <div className="w-1 h-3 rounded-full bg-[#3b82f6]" />
                  <div className="w-1 h-6 rounded-full bg-[#60a5fa]" />
                  <div className="w-1 h-9 rounded-full bg-[#a855f7]" />
                  <div className="w-1 h-12 rounded-full bg-[#60a5fa]" />
                  <div className="w-1 h-14 rounded-full bg-[#22d3ee]" />
                  <div className="w-1 h-10 rounded-full bg-[#3b82f6]" />
                  <div className="w-1 h-16 rounded-full bg-[#c084fc]" />
                  <div className="w-1 h-11 rounded-full bg-[#22d3ee]" />
                  <div className="w-1 h-7 rounded-full bg-[#60a5fa]" />
                  <div className="w-1 h-4 rounded-full bg-[#2563eb]" />
                </div>

                {/* Central Play Button */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="size-11 rounded-full bg-black/60 backdrop-blur-sm border border-white/40 flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb]">
                    <Play size={18} className="fill-white translate-x-0.5" />
                  </div>
                </div>

                {/* Timestamp Badge */}
                <div className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/10 text-[10px] font-semibold text-[#cbd5e1]">
                  03:12
                </div>
              </div>

              {/* Video Details */}
              <div className="pt-3.5 px-1 pb-1 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded flex items-center justify-center text-[#a855f7]">
                    <BarChart3 size={16} />
                  </div>
                  <h3 className="text-[15px] font-bold text-white tracking-tight">
                    Calling Analytics
                  </h3>
                </div>
                <p className="text-xs text-[#94a3b8] pl-7 leading-relaxed font-normal">
                  Turn every call into actionable insights with AI.
                </p>
              </div>
            </div>

            {/* Card 3: Auto Dialer (Figma node 666:682) */}
            <div
              onClick={() => handleOpenVideo(PRODUCT_VIDEOS[2])}
              className="group flex flex-col rounded-2xl bg-[#09101c] border border-[rgba(30,41,59,0.8)] p-3 hover:border-[#2563eb]/60 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-2xl hover:-translate-y-0.5"
            >
              {/* Thumbnail Container (Figma node 666:683) */}
              <div className="aspect-[16/10] bg-[#0f1726] border border-[rgba(30,41,59,0.8)] rounded-xl relative overflow-hidden flex flex-col items-center justify-between p-3 select-none">
                <div className="w-16 h-1 rounded bg-slate-700/60" />

                {/* Green Call Action Icon */}
                <div className="size-8 rounded-full bg-emerald-500/90 flex items-center justify-center text-white shadow-[0_0_12px_rgba(16,185,129,0.4)]">
                  <PhoneCall size={14} />
                </div>

                <div className="w-20 h-1 rounded bg-slate-800" />

                {/* Central Play Button */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="size-11 rounded-full bg-black/60 backdrop-blur-sm border border-white/40 flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb]">
                    <Play size={18} className="fill-white translate-x-0.5" />
                  </div>
                </div>

                {/* Timestamp Badge */}
                <div className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/10 text-[10px] font-semibold text-[#cbd5e1]">
                  02:08
                </div>
              </div>

              {/* Video Details */}
              <div className="pt-3.5 px-1 pb-1 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded flex items-center justify-center text-[#10b981]">
                    <PhoneCall size={16} />
                  </div>
                  <h3 className="text-[15px] font-bold text-white tracking-tight">
                    Auto Dialer
                  </h3>
                </div>
                <p className="text-xs text-[#94a3b8] pl-7 leading-relaxed font-normal">
                  Reach more leads, faster and smarter.
                </p>
              </div>
            </div>

            {/* Card 4: Workforce Management (Figma node 666:708) */}
            <div
              onClick={() => handleOpenVideo(PRODUCT_VIDEOS[3])}
              className="group flex flex-col rounded-2xl bg-[#09101c] border border-[rgba(30,41,59,0.8)] p-3 hover:border-[#2563eb]/60 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-2xl hover:-translate-y-0.5"
            >
              {/* Thumbnail Container (Figma node 666:709) */}
              <div className="aspect-[16/10] bg-[#0f1726] border border-[rgba(30,41,59,0.8)] rounded-xl relative overflow-hidden flex flex-col justify-center gap-2 p-3 select-none">
                {/* Simulated Team Cards */}
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded-full bg-slate-700" />
                  <div className="h-2 w-16 rounded bg-slate-700" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded-full bg-slate-700" />
                  <div className="h-2 w-12 rounded bg-slate-700" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded-full bg-slate-700" />
                  <div className="h-2 w-14 rounded bg-slate-700" />
                </div>

                {/* Central Play Button */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="size-11 rounded-full bg-black/60 backdrop-blur-sm border border-white/40 flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb]">
                    <Play size={18} className="fill-white translate-x-0.5" />
                  </div>
                </div>

                {/* Timestamp Badge */}
                <div className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/10 text-[10px] font-semibold text-[#cbd5e1]">
                  02:37
                </div>
              </div>

              {/* Video Details */}
              <div className="pt-3.5 px-1 pb-1 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded flex items-center justify-center text-[#f59e0b]">
                    <Layers size={16} />
                  </div>
                  <h3 className="text-[15px] font-bold text-white tracking-tight">
                    Workforce Management
                  </h3>
                </div>
                <p className="text-xs text-[#94a3b8] pl-7 leading-relaxed font-normal">
                  Manage your teams, roles and performance in one place.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Customer Stories Section (Figma node 666:736) ── */}
        <section className="flex flex-col gap-5 pt-2">
          {/* Section Title & Link (Figma node 666:737) */}
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white tracking-[-0.6px]">
              Customer Stories
            </h2>

            <Link
              href="/discover/videos?type=stories"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2f80ed] hover:text-[#60a5fa] transition-colors cursor-pointer group"
            >
              <span>View All Stories</span>
              <ArrowRight
                size={15}
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </div>

          {/* Testimonial Feature Card (Figma node 666:745) */}
          <div className="rounded-2xl bg-[#0d1420] border border-[rgba(30,41,59,0.9)] p-5 sm:p-7 relative shadow-[0_20px_40px_rgba(0,0,0,0.5)] overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-center">
              {/* Left Video Thumbnail (Customer Executive Interview - Figma node 666:748) */}
              <div
                onClick={() => handleOpenVideo(CUSTOMER_STORY)}
                className="lg:col-span-6 aspect-[16/10] bg-[#1a2333] border border-[#1e293b] rounded-xl relative overflow-hidden group/cust cursor-pointer select-none shadow-md"
              >
                {/* Simulated Executive Interview Backdrop */}
                <div className="absolute inset-0 bg-gradient-to-tr from-[#0a121e] via-[#14233a] to-[#0f1d33] flex items-center justify-center p-6">
                  {/* Subtle office background atmosphere */}
                  <div className="w-full h-full rounded-lg border border-white/[0.05] bg-white/[0.02] flex flex-col justify-end p-4">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[11px] font-semibold text-slate-300">
                        Interview Session
                      </span>
                    </div>
                  </div>
                </div>

                {/* Central Play Button (Figma node 666:758) */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="size-14 rounded-full bg-black/60 backdrop-blur-md border border-white/40 flex items-center justify-center pl-1 text-white shadow-[0_15px_30px_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover/cust:scale-110 group-hover/cust:bg-[#2563eb] group-hover/cust:border-transparent">
                    <Play size={22} className="fill-white translate-x-0.5" />
                  </div>
                </div>

                {/* Duration Badge (Figma node 666:763) */}
                <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded bg-black/85 border border-white/10 text-[11px] font-semibold text-[#cbd5e1]">
                  04:28
                </div>
              </div>

              {/* Right Customer Quote & Attribution (Figma node 666:765) */}
              <div className="lg:col-span-6 flex flex-col items-start gap-5">
                {/* Category Tag (Figma node 666:766) */}
                <span className="inline-flex items-center px-3 py-1 rounded-md bg-[#132238] border border-[rgba(30,58,138,0.5)] text-[#cbd5e1] text-[11px] font-bold tracking-[0.55px] uppercase select-none">
                  CUSTOMER STORY
                </span>

                {/* Blockquote - Quote Text (Figma node 666:768) */}
                <blockquote className="text-xl sm:text-2xl font-medium italic text-white leading-relaxed tracking-tight">
                  “With LeadLens, our team’s call productivity and lead
                  conversions have improved significantly.”
                </blockquote>

                {/* Author & Company Bio Card (Figma node 666:770) */}
                <div className="flex items-center gap-4 pt-2">
                  {/* Emblem / Company Logo */}
                  <div className="size-12 rounded-xl bg-white flex items-center justify-center p-2 shadow-md shrink-0">
                    <div className="size-8 rounded-lg bg-gradient-to-br from-[#0066FF] to-[#00C2FF] flex items-center justify-center text-white font-black text-lg select-none">
                      S
                    </div>
                  </div>

                  {/* Names (Figma node 666:776) */}
                  <div className="flex flex-col">
                    <p className="text-base font-bold text-white leading-tight">
                      Sharad R. Kale
                    </p>
                    <p className="text-sm text-[#94a3b8] leading-normal">
                      Founder , Shoption Pvt.Ltd
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Interactive Video Player Modal ── */}
      <AnimatePresence>
        {activeVideo && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 md:p-10">
            {/* Backdrop Blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleCloseVideo}
              className="absolute inset-0 bg-black/85 backdrop-blur-md"
            />

            {/* Modal Dialog Content */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-4xl bg-[#09101c] border border-white/15 rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col z-10"
            >
              {/* Modal Top Bar */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#0c1626]">
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#2563eb]/20 text-[#38bdf8] border border-[#2563eb]/30">
                    {activeVideo.category}
                  </span>
                  <h4 className="text-sm sm:text-base font-bold text-white truncate max-w-md">
                    {activeVideo.title}
                  </h4>
                </div>

                <button
                  type="button"
                  onClick={handleCloseVideo}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close video player"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Video Player Stage */}
              <div className="relative aspect-video w-full bg-black flex flex-col justify-between overflow-hidden group">
                {activeVideo.videoUrl ? (
                  // Native video tag when user provides the video file / stream
                  <video
                    src={activeVideo.videoUrl}
                    controls
                    autoPlay
                    className="w-full h-full object-contain"
                  />
                ) : (
                  // Sleek video player placeholder waiting for user's video uploads
                  <div className="absolute inset-0 flex flex-col justify-between p-6 bg-gradient-to-b from-[#0b1424] via-[#050912] to-black">
                    {/* Top Developer & User Badge Notice */}
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs text-blue-300">
                        <Sparkles size={13} className="text-[#38bdf8]" />
                        <span>Interactive Video Player Preview</span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono">
                        {formatTime(currentTimeSec)} / {activeVideo.duration}
                      </span>
                    </div>

                    {/* Center Animated Visual Indicator */}
                    <div className="flex flex-col items-center justify-center gap-3 text-center my-auto">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((prev) => !prev)}
                        className="size-16 sm:size-20 rounded-full bg-[#2f80ed] hover:bg-[#2563eb] text-white flex items-center justify-center shadow-[0_0_30px_rgba(47,128,237,0.5)] transition-all active:scale-95 cursor-pointer"
                      >
                        {isPlaying ? (
                          <Pause size={28} className="fill-white" />
                        ) : (
                          <Play size={28} className="fill-white translate-x-0.5" />
                        )}
                      </button>

                      <div className="space-y-1">
                        <p className="text-base sm:text-lg font-bold text-white">
                          {activeVideo.title}
                        </p>
                        <p className="text-xs text-slate-400 max-w-md px-4">
                          {activeVideo.description}
                        </p>
                        <p className="text-[11px] text-[#38bdf8] pt-1">
                          (Ready to embed video stream — paste URL or asset file
                          anytime)
                        </p>
                      </div>
                    </div>

                    {/* Custom Player Controls Bar */}
                    <div className="w-full flex flex-col gap-2 pt-4 bg-gradient-to-t from-black/80 to-transparent">
                      {/* Timeline Scrubber */}
                      <div
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const clickPos = (e.clientX - rect.left) / rect.width;
                          setCurrentTimeSec(
                            Math.floor(clickPos * activeVideo.durationSec)
                          );
                        }}
                        className="w-full h-1.5 hover:h-2.5 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer relative transition-all"
                      >
                        <div
                          className="h-full bg-[#0066FF] rounded-full relative"
                          style={{ width: `${progressPercentage}%` }}
                        >
                          <div className="size-3 rounded-full bg-white absolute right-0 top-1/2 -translate-y-1/2 shadow" />
                        </div>
                      </div>

                      {/* Control Buttons Row */}
                      <div className="flex items-center justify-between text-xs text-slate-300">
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => setIsPlaying((prev) => !prev)}
                            className="hover:text-white transition-colors cursor-pointer"
                          >
                            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                          </button>
                          <span className="font-mono">
                            {formatTime(currentTimeSec)} / {activeVideo.duration}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setIsMuted((prev) => !prev)}
                            className="hover:text-white transition-colors cursor-pointer"
                          >
                            {isMuted ? (
                              <VolumeX size={16} />
                            ) : (
                              <Volume2 size={16} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              // Optional fullscreen trigger
                            }}
                            className="hover:text-white transition-colors cursor-pointer"
                          >
                            <Maximize2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Official Footer ── */}
      <Footer />
    </div>
  );
}
