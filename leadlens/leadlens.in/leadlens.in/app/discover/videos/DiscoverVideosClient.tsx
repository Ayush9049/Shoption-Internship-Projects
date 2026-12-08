"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Play,
  Pause,
  Search,
  X,
  Volume2,
  VolumeX,
  Maximize2,
  Laptop,
  BarChart3,
  Users,
  PhoneCall,
  Layers,
  PieChart,
  Sparkles,
} from "lucide-react";
import { Navbar } from "../../components/shared/Navbar";
import Footer from "../../components/Footer";

// ============================================================================
// BACKEND ROUTE DOCUMENTATION (LeadLens Discover — All Videos View)
// ----------------------------------------------------------------------------
// BACKEND ROUTE NEEDED: GET /api/discover/all-videos
//   - Description: Retrieves paginated collection of all product walkthrough
//     videos, feature demos, and customer stories with search filtering.
//   - Query: ?search=<query>&category=<category>&page=1&limit=12
//   - Response: {
//       videos: Array<{
//         id: string;
//         title: string;
//         description: string;
//         duration: string;
//         durationSec: number;
//         category: string;
//         videoUrl?: string;
//         posterUrl?: string;
//         viewsCount?: number;
//       }>,
//       total: number
//     }
//
// BACKEND ROUTE NEEDED: GET /api/discover/videos/:id
//   - Description: Fetches detailed video playback manifest, streaming CDN
//     URL (HLS/DASH/MP4), closed captions, and related videos.
//   - Response: { video: VideoItem, streamingUrl: string, relatedVideos: VideoItem[] }
//
// BACKEND ROUTE NEEDED: POST /api/discover/analytics/event
//   - Description: Logs viewer engagement metrics (play, pause, progress, complete).
//   - Body: { videoId: string, event: "play" | "pause" | "progress" | "complete", watchedSeconds: number }
// ============================================================================

export interface VideoCatalogItem {
  id: string;
  title: string;
  description: string;
  duration: string;
  durationSec: number;
  category: string;
  iconType: "laptop" | "analytics" | "leads" | "dialer" | "workforce" | "reporting";
  videoUrl?: string;
}

const ALL_VIDEOS_CATALOG: VideoCatalogItem[] = [
  {
    id: "leadlens-product-overview",
    title: "LeadLens Product Overview",
    description: "A complete walkthrough of LeadLens and its key capabilities.",
    duration: "03:24",
    durationSec: 204,
    category: "PRODUCT OVERVIEW",
    iconType: "laptop",
    videoUrl: "",
  },
  {
    id: "calling-analytics",
    title: "Calling Analytics",
    description: "Turn every call into actionable insights with AI.",
    duration: "03:12",
    durationSec: 192,
    category: "AI INTELLIGENCE",
    iconType: "analytics",
    videoUrl: "",
  },
  {
    id: "lead-management",
    title: "Lead Management",
    description: "Capture, organise and assign leads with ease.",
    duration: "02:46",
    durationSec: 166,
    category: "CRM & LEADS",
    iconType: "leads",
    videoUrl: "",
  },
  {
    id: "auto-dialer",
    title: "Auto Dialer",
    description: "Reach more leads, faster and smarter.",
    duration: "02:08",
    durationSec: 128,
    category: "PRODUCTIVITY",
    iconType: "dialer",
    videoUrl: "",
  },
  {
    id: "workforce-management",
    title: "Workforce Management",
    description: "Manage your teams, roles and performance in one place.",
    duration: "02:37",
    durationSec: 157,
    category: "TEAM OPS",
    iconType: "workforce",
    videoUrl: "",
  },
  {
    id: "reporting-insights",
    title: "Reporting & Insights",
    description: "Track performance and drive better results.",
    duration: "02:51",
    durationSec: 171,
    category: "ANALYTICS",
    iconType: "reporting",
    videoUrl: "",
  },
];

export default function DiscoverVideosClient() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") || "";

  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [activeVideo, setActiveVideo] = useState<VideoCatalogItem | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Filter videos dynamically based on search query
  const filteredVideos = useMemo(() => {
    if (!searchQuery.trim()) return ALL_VIDEOS_CATALOG;
    const query = searchQuery.toLowerCase().trim();
    return ALL_VIDEOS_CATALOG.filter(
      (video) =>
        video.title.toLowerCase().includes(query) ||
        video.description.toLowerCase().includes(query) ||
        video.category.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  // Video timer simulation for interactive placeholder player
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

  const handleOpenVideo = (video: VideoCatalogItem) => {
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

  const renderIcon = (type: VideoCatalogItem["iconType"]) => {
    switch (type) {
      case "laptop":
        return <Laptop size={16} className="text-[#38bdf8]" />;
      case "analytics":
        return <BarChart3 size={16} className="text-[#60a5fa]" />;
      case "leads":
        return <Users size={16} className="text-[#a855f7]" />;
      case "dialer":
        return <PhoneCall size={16} className="text-[#10b981]" />;
      case "workforce":
        return <Layers size={16} className="text-[#f59e0b]" />;
      case "reporting":
        return <PieChart size={16} className="text-[#22d3ee]" />;
      default:
        return <Laptop size={16} className="text-[#38bdf8]" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#030714] text-white selection:bg-[#0066FF] selection:text-white relative overflow-x-hidden flex flex-col justify-between">
      {/* ── Fixed Navigation Bar ── */}
      <Navbar />

      {/* ── Ambient Radial Glow (Figma 1:1 backdrop) ── */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[1440px] h-[950px] -z-10 opacity-60"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 50% 18%, rgba(37,99,235,0.22) 0%, rgba(0,102,255,0.07) 48%, rgba(3,7,20,0) 80%)",
        }}
      />

      {/* ── Main Content Container ── */}
      <main className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-36 pb-24 flex-1 flex flex-col gap-8 sm:gap-10">
        {/* Top Back Navigation Link */}
        <div>
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-white transition-colors duration-200 group py-1"
          >
            <ArrowLeft
              size={15}
              className="transition-transform duration-200 group-hover:-translate-x-1 text-[#38bdf8]"
            />
            <span>Discover</span>
          </Link>
        </div>

        {/* Header Row: Title & Subtitle + Search Input */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2">
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl md:text-[44px] font-extrabold text-white tracking-[-1.1px] leading-tight">
              All Videos
            </h1>
            <p className="text-sm sm:text-base text-[#94a3b8] max-w-xl font-normal">
              Explore our complete collection of product videos, feature
              walk-throughs.
            </p>
          </div>

          {/* Search Box on Right (Figma 1:1) */}
          <div className="relative w-full md:w-72 sm:w-80">
            <div className="relative flex items-center">
              <Search
                size={16}
                className="absolute left-3.5 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search videos..."
                className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#09101d] border border-white/10 hover:border-white/20 focus:border-[#2f80ed] focus:bg-[#0c1626] text-sm text-white placeholder-slate-500 outline-none transition-all duration-200 shadow-inner"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 text-slate-400 hover:text-white transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── 3 Column Video Cards Grid (Figma 1:1) ── */}
        {filteredVideos.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center gap-3 bg-[#0d1420]/50 rounded-2xl border border-white/5">
            <Search size={32} className="text-slate-600" />
            <p className="text-base font-semibold text-slate-300">
              No videos matching &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-xs font-semibold text-[#38bdf8] hover:underline"
            >
              Clear search filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => (
              <div
                key={video.id}
                onClick={() => handleOpenVideo(video)}
                className="group flex flex-col rounded-2xl bg-[#0d1420] border border-[rgba(30,41,59,0.85)] p-3.5 hover:border-[#2563eb]/60 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-[0_16px_36px_rgba(0,0,0,0.6)] hover:-translate-y-1 select-none"
              >
                {/* ── Thumbnail Container ── */}
                <div className="aspect-[16/10] w-full rounded-xl bg-[#09101c] border border-[rgba(30,41,59,0.8)] relative overflow-hidden flex flex-col justify-between p-3.5">
                  {/* Specialized Simulated Mockups based on card identity */}
                  {video.iconType === "laptop" && (
                    <div className="absolute inset-0 bg-gradient-to-br from-[#101b2d] via-[#09101c] to-[#040812] p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                        <div className="flex items-center gap-1.5">
                          <div className="size-2 rounded-full bg-rose-500/80" />
                          <div className="size-2 rounded-full bg-amber-500/80" />
                          <div className="size-2 rounded-full bg-emerald-500/80" />
                        </div>
                        <div className="h-2 w-20 rounded bg-white/[0.08]" />
                      </div>
                      <div className="space-y-1.5 opacity-50 px-1">
                        <div className="h-2.5 w-full rounded bg-slate-800" />
                        <div className="h-2.5 w-4/5 rounded bg-slate-800" />
                      </div>
                      <div className="h-6 w-32 rounded bg-[#2563eb]/20 border border-[#2563eb]/40" />
                    </div>
                  )}

                  {video.iconType === "analytics" && (
                    <div className="absolute inset-0 bg-gradient-to-b from-[#101b2d] to-[#070c17] flex flex-col justify-between p-4">
                      {/* Audio visualizer waveform */}
                      <div className="my-auto flex items-center justify-center gap-1.5 opacity-80">
                        <div className="w-1 h-3 rounded-full bg-[#3b82f6]" />
                        <div className="w-1 h-7 rounded-full bg-[#60a5fa]" />
                        <div className="w-1 h-11 rounded-full bg-[#a855f7]" />
                        <div className="w-1 h-16 rounded-full bg-[#22d3ee]" />
                        <div className="w-1 h-20 rounded-full bg-[#3b82f6]" />
                        <div className="w-1 h-14 rounded-full bg-[#c084fc]" />
                        <div className="w-1 h-9 rounded-full bg-[#22d3ee]" />
                        <div className="w-1 h-5 rounded-full bg-[#2563eb]" />
                      </div>
                      <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#38bdf8] uppercase tracking-wider">
                        <span className="size-1.5 rounded-full bg-[#38bdf8] animate-pulse" />
                        <span>LIVE AUDIO ANALYSIS</span>
                      </div>
                    </div>
                  )}

                  {video.iconType === "leads" && (
                    <div className="absolute inset-0 bg-gradient-to-b from-[#101b2d] to-[#070c17] p-4 flex flex-col justify-between">
                      <div className="text-[10px] font-semibold text-slate-300">
                        Lead & Contacts
                      </div>
                      <div className="space-y-2 opacity-80">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-purple-400" />
                          <div className="h-2 w-32 rounded bg-slate-700" />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-emerald-400" />
                          <div className="h-2 w-24 rounded bg-slate-700" />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-amber-400" />
                          <div className="h-2 w-28 rounded bg-slate-700" />
                        </div>
                      </div>
                      <div className="h-1.5 w-16 rounded bg-blue-500/60" />
                    </div>
                  )}

                  {video.iconType === "dialer" && (
                    <div className="absolute inset-0 bg-gradient-to-b from-[#101b2d] to-[#070c17] p-4 flex flex-col items-center justify-between">
                      <div className="w-16 h-1 rounded bg-slate-700/60" />
                      <div className="flex flex-col items-center gap-1.5">
                        <div className="size-8 rounded-full bg-[#1e2a3f] border border-white/10 flex items-center justify-center text-[10px] font-bold text-slate-300">
                          JM
                        </div>
                        <div className="size-7 rounded-full bg-emerald-500/90 flex items-center justify-center text-white shadow-[0_0_12px_rgba(16,185,129,0.4)]">
                          <PhoneCall size={12} />
                        </div>
                      </div>
                      <div className="w-20 h-1 rounded bg-slate-800" />
                    </div>
                  )}

                  {video.iconType === "workforce" && (
                    <div className="absolute inset-0 bg-gradient-to-b from-[#101b2d] to-[#070c17] p-4 flex flex-col justify-between">
                      <div className="text-[10px] font-semibold text-slate-300">
                        LeadLens Teams
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between p-1 rounded bg-white/[0.03]">
                          <div className="flex items-center gap-2">
                            <span className="size-2.5 rounded-full bg-purple-500" />
                            <div className="h-2 w-20 rounded bg-slate-700" />
                          </div>
                          <span className="size-2 rounded-full bg-emerald-400" />
                        </div>
                        <div className="flex items-center justify-between p-1 rounded bg-white/[0.03]">
                          <div className="flex items-center gap-2">
                            <span className="size-2.5 rounded-full bg-cyan-400" />
                            <div className="h-2 w-16 rounded bg-slate-700" />
                          </div>
                          <span className="size-2 rounded-full bg-emerald-400" />
                        </div>
                      </div>
                      <div className="h-1.5 w-14 rounded bg-slate-700" />
                    </div>
                  )}

                  {video.iconType === "reporting" && (
                    <div className="absolute inset-0 bg-gradient-to-b from-[#101b2d] to-[#070c17] p-4 flex flex-col justify-between">
                      <div className="text-[10px] font-semibold text-slate-300">
                        LeadLens Insights
                      </div>
                      <div className="flex items-center justify-center gap-5 my-auto">
                        <div className="size-11 rounded-full border-2 border-cyan-400 border-t-transparent flex items-center justify-center text-[10px] font-bold text-cyan-300">
                          86%
                        </div>
                        <div className="flex items-end gap-1.5 h-10">
                          <div className="w-1.5 h-5 rounded bg-blue-500/70" />
                          <div className="w-1.5 h-8 rounded bg-cyan-400" />
                          <div className="w-1.5 h-6 rounded bg-purple-400" />
                          <div className="w-1.5 h-10 rounded bg-blue-400" />
                        </div>
                      </div>
                      <div className="h-1.5 w-16 rounded bg-slate-800" />
                    </div>
                  )}

                  {/* Central Play Button */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="size-12 rounded-full bg-black/60 backdrop-blur-sm border border-white/40 flex items-center justify-center text-white shadow-lg transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#2563eb] group-hover:border-transparent">
                      <Play size={20} className="fill-white translate-x-0.5" />
                    </div>
                  </div>

                  {/* Timestamp Badge */}
                  <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-black/85 border border-white/10 text-[10px] font-semibold text-[#cbd5e1] font-mono">
                    {video.duration}
                  </div>
                </div>

                {/* ── Video Title & Description Below ── */}
                <div className="pt-4 px-1 pb-1 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <div className="shrink-0">{renderIcon(video.iconType)}</div>
                    <h3 className="text-base font-bold text-white tracking-tight leading-snug">
                      {video.title}
                    </h3>
                  </div>
                  <p className="text-xs text-[#94a3b8] pl-6 leading-relaxed font-normal">
                    {video.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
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
                  <video
                    src={activeVideo.videoUrl}
                    controls
                    autoPlay
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col justify-between p-6 bg-gradient-to-b from-[#0b1424] via-[#050912] to-black">
                    {/* Top Status */}
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs text-blue-300">
                        <Sparkles size={13} className="text-[#38bdf8]" />
                        <span>Interactive Video Player Preview</span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono">
                        {formatTime(currentTimeSec)} / {activeVideo.duration}
                      </span>
                    </div>

                    {/* Center Animated Indicator */}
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
                            onClick={() => {}}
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
