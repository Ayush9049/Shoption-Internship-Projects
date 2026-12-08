"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  RefreshCw,
  Sun,
  Moon,
  LogOut,
  CheckCheck,
  AlertTriangle,
  Info,
  Menu,
  ChevronDown
} from "lucide-react";
import { useSession } from "@/lib/session";
import { clearStoredToken } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";

interface HeaderProps {
  title?: string;
  subtitle?: string;
  breadcrumbs?: React.ReactNode;
  isLive: boolean;
  onToggleLive: () => void;
  onRefreshAll: () => void;
  lastUpdated: string | null;
  onMobileMenuOpen: () => void;
}

export function Header({
  title = "Dashboard",
  subtitle = "Monitor your organization's calling performance and lead engagement.",
  breadcrumbs,
  isLive,
  onToggleLive,
  onRefreshAll,
  lastUpdated,
  onMobileMenuOpen,
}: HeaderProps) {
  const { session, isInGrace, daysLeft, canManageBilling } = useSession();
  const router = useRouter();
  const { isDark, isDarkOnly, toggleTheme } = useTheme();

  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(false);

  const profileRef = useRef<HTMLDivElement>(null);

  // Handle click outside to close popovers
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    clearStoredToken();
    router.push("/login");
  };

  const userName = session?.user?.full_name || "Test Super Admin";
  const userRole = session?.user?.designation?.title || "Super Admin";
  const initials = userName.split(" ").map((n) => n[0]).join("").slice(0, 2) || "TS";

  const showExpiryBanner =
    !bannerDismissed &&
    canManageBilling &&
    (isInGrace || daysLeft <= 7);

  return (
    <header className="sticky top-0 z-30 bg-[#080E1E]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 py-3.5">
      {/* Optional Expiry Banner */}
      {showExpiryBanner && (
        <div className="mb-3 px-4 py-2 bg-amber-500/10 border border-amber-500/30 rounded-lg flex items-center justify-between text-xs text-amber-200">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {isInGrace
                ? "Subscription expired, grace period ends soon."
                : `Your subscription ends in ${daysLeft} days.`}
            </span>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => router.push("/setup")}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded text-[11px] transition-colors"
            >
              Renew
            </button>
            <button
              onClick={() => setBannerDismissed(true)}
              className="text-amber-400/70 hover:text-amber-200 text-sm font-bold"
            >
              &times;
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        {/* Left: Overline, Title & Subtitle */}
        <div className="flex items-center space-x-3">
          <button
            onClick={onMobileMenuOpen}
            className="lg:hidden p-2 rounded-lg bg-[#0E1626] border border-slate-700/60 text-slate-300"
          >
            <Menu className="w-5 h-5" />
          </button>
          {breadcrumbs ? (
            <div>{breadcrumbs}</div>
          ) : (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400 font-['Plus_Jakarta_Sans']">
                LEADLENS CONSOLE
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-100 tracking-tight">{title}</h1>
              <p className="text-xs text-slate-400 hidden sm:block mt-0.5">{subtitle}</p>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center space-x-2.5 sm:space-x-3">
          {/* Refresh button */}
          <button
            onClick={onRefreshAll}
            className="p-2 rounded-lg bg-[#0E1626] border border-slate-700/60 text-slate-300 hover:text-white hover:border-slate-600 transition-colors"
            title={lastUpdated ? `Last updated ${lastUpdated}. Click to refresh` : "Refresh all data"}
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Live Pill Toggle */}
          <button
            onClick={onToggleLive}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all ${
              isLive
                ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                : "bg-slate-800/40 border-slate-700 text-slate-400"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isLive ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
              }`}
            />
            <span>Live</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          {/* Light/Dark Toggle (only on routes where theme toggle is permitted) */}
          {!isDarkOnly && (
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-[#0E1626] border border-slate-700/60 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title={isDark ? "Switch to light theme" : "Switch to dark theme"}
            >
              {isDark ? <Moon className="w-4 h-4 text-blue-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
            </button>
          )}


          {/* Profile Menu Trigger */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center space-x-2 p-1 bg-[#0E1626] border border-slate-700/60 rounded-full hover:border-slate-500 transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                {initials}
              </div>
            </button>

            {/* Profile Dropdown Popover (Image 2 style) */}
            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-50 p-3 space-y-2">
                <div className="flex items-center space-x-3 px-2 py-2 border-b border-slate-800/80">
                  <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <div className="overflow-hidden">
                    <div className="text-xs font-bold text-slate-100 truncate">{userName}</div>
                    <div className="text-[11px] text-slate-400 truncate">{userRole}</div>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
