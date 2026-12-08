"use client";

import React, { useState } from "react";
import { X, ChevronRight, CreditCard, Landmark } from "lucide-react";
import { useSession } from "@/lib/session";

interface PaymentGatewayModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount?: number;
  planName?: string;
  planDetails?: string;
  onSuccess?: () => void;
  onProceedPay?: (method: "card" | "upi" | "netbanking") => Promise<void> | void;
}

export function PaymentGatewayModal({
  isOpen,
  onClose,
  amount = 41417,
  planName = "Connect Plan (Annual)",
  planDetails = "10 Users • Renewal: 16 Dec 2027",
  onSuccess,
  onProceedPay,
}: PaymentGatewayModalProps) {
  const { addToast } = useSession();
  const [selectedMethod, setSelectedMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handlePay = async () => {
    setIsProcessing(true);
    if (onProceedPay) {
      await onProceedPay(selectedMethod);
      setIsProcessing(false);
    } else {
      addToast(
        `Processing payment of ₹${amount.toLocaleString("en-IN")} via ${
          selectedMethod === "upi"
            ? "UPI"
            : selectedMethod === "card"
            ? "Credit / Debit Card"
            : "Net Banking"
        }...`,
        "info"
      );

      setTimeout(() => {
        setIsProcessing(false);
        addToast(
          `Payment of ₹${amount.toLocaleString("en-IN")} completed successfully!`,
          "success"
        );
        if (onSuccess) {
          onSuccess();
        }
        onClose();
      }, 1200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
    >
      {/* Backdrop click area */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Modal Card */}
      <div className="relative w-full max-w-[400px] rounded-2xl bg-[#0F1625] border border-slate-800/90 p-5 sm:p-6 shadow-2xl z-10 text-slate-100 font-['Plus_Jakarta_Sans']">
        {/* Subtle Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Title & Subtitle */}
        <div className="text-center mt-1 space-y-1">
          <h3 className="text-lg font-bold text-white tracking-tight">
            Complete your payment
          </h3>
          <div className="flex items-center justify-center space-x-1.5 text-xs font-semibold text-emerald-400">
            <span className="text-amber-300 text-xs">🔒</span>
            <span>Secure payment by Razorpay</span>
          </div>
        </div>

        {/* Plan & Amount Summary Card */}
        <div className="mt-5 rounded-xl bg-[#111A2E] border border-slate-800/80 p-3.5 sm:p-4 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="text-[11px] font-medium text-slate-400 leading-tight">
              Amount to<br />Pay
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight mt-1">
              ₹{amount.toLocaleString("en-IN")}
            </div>
          </div>

          <div className="text-right space-y-0.5 max-w-[55%]">
            <div className="text-xs sm:text-sm font-semibold text-white">
              {planName}
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
              {planDetails}
            </div>
          </div>
        </div>

        {/* Pay Using Section */}
        <div className="mt-5 space-y-2.5">
          <div className="text-xs font-medium text-slate-400">
            Pay using
          </div>

          {/* Option 1: UPI */}
          <button
            type="button"
            onClick={() => setSelectedMethod("upi")}
            className={`w-full p-3 sm:p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
              selectedMethod === "upi"
                ? "bg-[#141C2E] border-blue-500 ring-1 ring-blue-500/30"
                : "bg-[#0C1220] border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center space-x-3">
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  selectedMethod === "upi"
                    ? "bg-blue-600 border border-blue-500"
                    : "bg-white border border-slate-400"
                }`}
              >
                {selectedMethod === "upi" && (
                  <div className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>
              <span className="font-bold text-sm text-white">UPI</span>
            </div>

            <span className="text-xs font-bold text-slate-300 font-mono tracking-tight flex items-center">
              UPI
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 ml-0.5 stroke-[2.5]" />
            </span>
          </button>

          {/* Option 2: Credit / Debit Card */}
          <button
            type="button"
            onClick={() => setSelectedMethod("card")}
            className={`w-full p-3 sm:p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
              selectedMethod === "card"
                ? "bg-[#141C2E] border-blue-500 ring-1 ring-blue-500/30"
                : "bg-[#0C1220] border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center space-x-3">
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  selectedMethod === "card"
                    ? "bg-blue-600 border border-blue-500"
                    : "bg-white border border-slate-400"
                }`}
              >
                {selectedMethod === "card" && (
                  <div className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>
              <span className="font-bold text-sm text-white">
                Credit / Debit Card
              </span>
            </div>

            {/* Gold Card Icon */}
            <div className="w-6 h-4 rounded-xs bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 border border-amber-400/80 flex items-center justify-center px-0.5 shadow-xs">
              <div className="w-full h-1 bg-amber-700/40 rounded-xs" />
            </div>
          </button>

          {/* Option 3: Net Banking */}
          <button
            type="button"
            onClick={() => setSelectedMethod("netbanking")}
            className={`w-full p-3 sm:p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
              selectedMethod === "netbanking"
                ? "bg-[#141C2E] border-blue-500 ring-1 ring-blue-500/30"
                : "bg-[#0C1220] border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center space-x-3">
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  selectedMethod === "netbanking"
                    ? "bg-blue-600 border border-blue-500"
                    : "bg-white border border-slate-400"
                }`}
              >
                {selectedMethod === "netbanking" && (
                  <div className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>
              <span className="font-bold text-sm text-white">Net Banking</span>
            </div>

            <Landmark className="w-4 h-4 text-amber-200/90" />
          </button>
        </div>

        {/* Action Button: Pay ₹41,417 */}
        <div className="mt-6">
          <button
            type="button"
            onClick={handlePay}
            disabled={isProcessing}
            className="w-full py-3.5 px-4 rounded-xl bg-[#2F80ED] hover:bg-blue-600 disabled:opacity-75 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition-all cursor-pointer active:scale-98 flex items-center justify-center"
          >
            {isProcessing ? "Processing..." : `Pay ₹${amount.toLocaleString("en-IN")}`}
          </button>
        </div>
      </div>
    </div>
  );
}
