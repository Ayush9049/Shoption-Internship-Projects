"use client";

import React, { useEffect } from "react";
import { X, RefreshCw } from "lucide-react";

export interface AutoRenewalModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "enable" | "disable";
  planName?: string;
  renewalDate?: string;
  onConfirm: () => void;
}

export function AutoRenewalModal({
  isOpen,
  onClose,
  mode,
  planName = "Connect Plan",
  renewalDate = "16 Dec 2027",
  onConfirm,
}: AutoRenewalModalProps) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
    >
      {/* Backdrop click area */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Modal Card */}
      <div className="relative w-full max-w-[360px] rounded-2xl bg-[#0B1322] border border-slate-800/90 p-5 shadow-2xl z-10 text-slate-100 font-['Plus_Jakarta_Sans']">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        {mode === "enable" ? (
          /* ==================== STATE 1: ENABLE AUTO-RENEWAL ==================== */
          <div className="space-y-4">
            {/* Header with Blue Refresh Icon */}
            <div className="flex items-start space-x-3 pr-6">
              <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0 mt-0.5 shadow-sm">
                <RefreshCw className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-white tracking-tight leading-tight">
                  Enable Auto-Renewal?
                </h3>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Your {planName} will automatically renew on {renewalDate}.
                </p>
              </div>
            </div>

            {/* Inner Details Box */}
            <div className="rounded-xl bg-[#070D18] border border-slate-800/80 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Renewal amount</span>
                <span className="font-medium text-white">As per plan pricing</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Renewal date</span>
                <span className="font-medium text-white">{renewalDate}</span>
              </div>
              <div className="flex items-start justify-between text-slate-400">
                <span className="leading-tight">
                  Payment<br />method
                </span>
                <span className="font-medium text-white text-right leading-tight">
                  Secure payment<br />gateway
                </span>
              </div>
            </div>

            {/* Buttons Row: Continue to Authorize + Cancel */}
            <div className="flex items-center space-x-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold text-xs shadow-md shadow-blue-600/25 transition-all cursor-pointer active:scale-95"
              >
                Continue to Authorize
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-4 rounded-xl bg-[#121824] hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold text-xs transition-all cursor-pointer active:scale-95"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          /* ==================== STATE 2: TURN OFF AUTO-RENEWAL ==================== */
          <div className="space-y-4">
            {/* Header with Yellow Warning Triangle */}
            <div className="flex items-start space-x-3 pr-6">
              <svg
                className="w-5 h-5 text-amber-400 shrink-0 mt-0.5"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z"
                  clipRule="evenodd"
                />
              </svg>
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-white tracking-tight leading-tight">
                  Turn Off Auto-Renewal?
                </h3>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Your plan will remain active until {renewalDate}. It will not automatically renew afterward.
                </p>
              </div>
            </div>

            {/* Info Callout Box */}
            <div className="rounded-xl bg-[#070D18] border border-slate-800/80 p-3 flex items-start space-x-2.5 text-xs text-slate-300">
              <div className="w-4 h-4 rounded-xs bg-slate-700/70 border border-slate-600/80 flex items-center justify-center text-slate-300 font-serif font-bold text-[10px] shrink-0 mt-0.5">
                i
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                You can still renew manually from the Admin Portal.
              </p>
            </div>

            {/* Stacked Full-Width Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold text-xs shadow-md shadow-blue-600/25 transition-all cursor-pointer active:scale-95"
              >
                Confirm Turn Off
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-xl bg-[#121824] hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold text-xs transition-all cursor-pointer active:scale-95"
              >
                Keep Auto-Renewal ON
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
