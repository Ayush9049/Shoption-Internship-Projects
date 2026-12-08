"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Check, Download, X } from "lucide-react";
import { useSession } from "@/lib/session";

export interface PaymentResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  status?: "success" | "failed";
  planName?: string;
  amount?: number;
  renewalPeriod?: string;
  seats?: number;
  autoRenewal?: boolean;
  activeUntilDate?: string;
  invoiceNo?: string;
  onRetry?: () => void;
  onNavigateToPlanAssignment?: () => void;
  onDownloadInvoice?: () => void;
}

export function PaymentResultModal({
  isOpen,
  onClose,
  status = "success",
  planName = "Connect Plan",
  amount = 41417,
  renewalPeriod = "16 Dec 2027 – 16 Dec 2028",
  seats = 10,
  autoRenewal = true,
  activeUntilDate = "16 Dec 2027",
  invoiceNo,
  onRetry,
  onNavigateToPlanAssignment,
  onDownloadInvoice,
}: PaymentResultModalProps) {
  const router = useRouter();
  const { addToast } = useSession();

  // Escape key listener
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

  const handleGoToPlanAssignment = () => {
    if (onNavigateToPlanAssignment) {
      onNavigateToPlanAssignment();
    } else {
      router.push("/account-activated");
    }
    onClose();
  };

  const handleDownloadInvoice = () => {
    if (onDownloadInvoice) {
      onDownloadInvoice();
    } else {
      addToast(
        `Invoice ${invoiceNo || "INV-2026-00042"} (₹${amount.toLocaleString("en-IN")}) downloaded successfully.`,
        "success"
      );
    }
  };

  const handleRetry = () => {
    onClose();
    if (onRetry) {
      onRetry();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
    >
      {/* Backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Modal Card */}
      <div className="relative w-full max-w-[360px] rounded-2xl bg-[#0F1625] border border-slate-800/90 p-5 sm:p-6 shadow-2xl z-10 text-slate-100 font-['Plus_Jakarta_Sans']">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        {status === "success" ? (
          /* ==================== STATE 1: PLAN RENEWED SUCCESSFULLY ==================== */
          <div className="space-y-4">
            {/* Emerald Check Circle Icon */}
            <div className="pt-1 flex justify-center">
              <div className="w-14 h-14 rounded-full border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
                <Check className="w-7 h-7 text-emerald-400 stroke-[2.5]" />
              </div>
            </div>

            {/* Title & Subtitle */}
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-white tracking-tight">
                Plan Renewed Successfully!
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed px-2">
                Your {planName} subscription has been successfully renewed.
              </p>
            </div>

            {/* Big Amount & Pill */}
            <div className="text-center space-y-1.5 py-1">
              <div className="text-2xl font-black text-white font-mono tracking-tight">
                ₹{amount.toLocaleString("en-IN")}
              </div>
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold">
                  Payment successful
                </span>
              </div>
            </div>

            {/* Itemized Details List */}
            <div className="pt-3 border-t border-slate-800/80 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Plan</span>
                <span className="font-medium text-white">{planName}</span>
              </div>

              <div className="flex items-start justify-between text-slate-400">
                <span className="leading-tight">
                  Renewal<br />Period
                </span>
                <span className="font-medium text-white text-right leading-tight max-w-[65%]">
                  {renewalPeriod}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-400">
                <span>Total Seats</span>
                <span className="font-medium text-white font-mono">{seats}</span>
              </div>

              <div className="flex items-center justify-between text-slate-400">
                <span>Auto-Renewal</span>
                <span
                  className={`font-semibold ${
                    autoRenewal ? "text-emerald-400" : "text-slate-400"
                  }`}
                >
                  {autoRenewal ? "Enabled" : "Disabled"}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleGoToPlanAssignment}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold text-xs shadow-md shadow-blue-600/25 transition-all cursor-pointer active:scale-95"
              >
                Go to Plan Assignment
              </button>

              <button
                type="button"
                onClick={handleDownloadInvoice}
                className="w-full py-2.5 px-4 rounded-xl bg-[#121824] hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold text-xs flex items-center justify-center space-x-2 transition-all cursor-pointer active:scale-95"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>Download Invoice</span>
              </button>
            </div>
          </div>
        ) : (
          /* ==================== STATE 2: PAYMENT FAILED ==================== */
          <div className="space-y-4">
            {/* Rose Exclamation Circle Icon */}
            <div className="pt-1 flex justify-center">
              <div className="w-14 h-14 rounded-full border border-rose-500/40 bg-rose-500/10 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/10">
                <span className="text-2xl font-black text-rose-400 leading-none">
                  !
                </span>
              </div>
            </div>

            {/* Title & Subtitle */}
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-white tracking-tight">
                Payment Unsuccessful
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed px-1">
                We couldn&apos;t process your {planName} renewal payment. Your subscription has not been renewed.
              </p>
            </div>

            {/* Details List */}
            <div className="pt-3 border-t border-slate-800/80 space-y-3 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Amount</span>
                <span className="font-bold text-white font-mono">
                  ₹{amount.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-400">
                <span>Payment Status</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-400 text-[10px] font-semibold">
                  Failed
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-400">
                <span>Plan Status</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold">
                  Active until {activeUntilDate}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-3">
              <button
                type="button"
                onClick={handleRetry}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold text-xs shadow-md shadow-blue-600/25 transition-all cursor-pointer active:scale-95"
              >
                Retry Payment
              </button>

              <button
                type="button"
                onClick={handleGoToPlanAssignment}
                className="w-full py-2.5 px-4 rounded-xl bg-[#121824] hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold text-xs transition-all cursor-pointer active:scale-95"
              >
                Back to Plan Assignment
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
