"use client";

import React, { useState } from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { useSession } from "@/lib/session";
import { AlertCircle, CheckCircle, Info, X } from "lucide-react";
import { Toaster } from "react-hot-toast";

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  breadcrumbs?: React.ReactNode;
  isLive?: boolean;
  onToggleLive?: () => void;
  onRefreshAll?: () => void;
  lastUpdated?: string | null;
  hideFooter?: boolean;
  fullHeight?: boolean;
}

export function AppShell({
  children,
  title = "Dashboard",
  subtitle = "Monitor your organization's calling performance and lead engagement.",
  breadcrumbs,
  isLive = true,
  onToggleLive = () => {},
  onRefreshAll = () => {},
  lastUpdated = null,
  hideFooter = false,
  fullHeight = false,
}: AppShellProps) {
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);
  const { toasts, dismissToast } = useSession();

  return (
    <div
      className={`bg-[#030712] text-slate-100 flex flex-col font-['Plus_Jakarta_Sans'] ${
        fullHeight ? "h-screen overflow-hidden" : "min-h-screen"
      }`}
    >
      {/* Sidebar Navigation */}
      <Sidebar isMobileOpen={isMobileOpen} onMobileClose={() => setIsMobileOpen(false)} />

      {/* Main Content Area */}
      <div
        className={`lg:pl-64 flex-1 flex flex-col transition-all duration-300 ${
          fullHeight ? "h-full overflow-hidden" : ""
        }`}
      >
        <Header
          title={title}
          subtitle={subtitle}
          breadcrumbs={breadcrumbs}
          isLive={isLive}
          onToggleLive={onToggleLive}
          onRefreshAll={onRefreshAll}
          lastUpdated={lastUpdated}
          onMobileMenuOpen={() => setIsMobileOpen(true)}
        />

        <main
          className={`flex-1 p-4 sm:p-5 max-w-[1600px] w-full mx-auto ${
            fullHeight ? "overflow-hidden flex flex-col" : ""
          }`}
        >
          {children}
        </main>

        {!hideFooter && (
          <footer className="py-4 px-6 border-t border-slate-800/40 text-center text-xs text-slate-500 shrink-0">
            &copy; 2026 LeadLens ERP Analytics. Encrypted Tier-1 Audio Processing.
          </footer>
        )}
      </div>

      {/* Global Toast Notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#0B132B',
            color: '#F8FAFC',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.6)',
            fontSize: '12px',
            borderRadius: '14px',
            padding: '12px 16px',
          },
          success: {
            iconTheme: {
              primary: '#06B6D4',
              secondary: '#030712',
            },
          },
          error: {
            iconTheme: {
              primary: '#F43F5E',
              secondary: '#030712',
            },
          },
        }}
      />

      <div className="fixed bottom-5 right-5 z-50 space-y-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto p-4 rounded-xl border shadow-2xl flex items-start space-x-3 transition-all duration-300 animate-in slide-in-from-bottom-5 ${
              t.type === "error"
                ? "bg-red-950/90 border-red-500/50 text-red-200"
                : t.type === "warning"
                ? "bg-amber-950/90 border-amber-500/50 text-amber-200"
                : t.type === "success"
                ? "bg-emerald-950/90 border-emerald-500/50 text-emerald-200"
                : "bg-blue-950/90 border-blue-500/50 text-blue-200"
            }`}
          >
            {t.type === "error" && <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />}
            {t.type === "warning" && <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />}
            {t.type === "success" && <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />}
            {t.type === "info" && <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />}

            <div className="flex-1 text-xs font-medium">{t.message}</div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-white text-sm"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
