"use client";

import React from "react";
import { Clock, Building2, ArrowLeft, Mail, ShieldAlert } from "lucide-react";

interface PendingApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  email?: string;
  message?: string | null;
  orgName?: string | null;
}

export const PendingApprovalModal: React.FC<PendingApprovalModalProps> = ({
  isOpen,
  onClose,
  email,
  message,
  orgName,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="w-full max-w-md rounded-3xl bg-[#0A101D] border border-amber-500/30 p-6 sm:p-8 shadow-2xl shadow-black/90 relative overflow-hidden text-center z-10 animate-in zoom-in-95 duration-200">
        {/* Top Glowing Accent Line */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-400 to-yellow-500" />

        {/* Ambient Top Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-12 bg-amber-500/10 blur-xl pointer-events-none rounded-full" />

        {/* Pulsing Icon */}
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4 shadow-lg shadow-amber-500/20 animate-pulse">
          <Clock className="w-8 h-8 text-amber-400" />
        </div>

        {/* Heading */}
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          Waiting for Company Approval
        </h2>

        {/* Subtitle */}
        <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
          {message ||
            "Your account registration has been submitted and is currently waiting for approval from your company administrator."}
        </p>

        {/* Details Card */}
        <div className="mt-5 p-4 rounded-2xl bg-[#080E1A] border border-slate-800 text-left space-y-3">
          {/* Status Row */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium">Account Status</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-300">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5 animate-pulse" />
              Pending Approval
            </span>
          </div>

          {/* Email Row */}
          {email && (
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/80">
              <span className="text-slate-400 font-medium">Registered Email</span>
              <span className="text-slate-200 font-mono text-[11px] truncate max-w-[210px]">
                {email}
              </span>
            </div>
          )}

          {/* Company Row if available */}
          {orgName && (
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/80">
              <span className="text-slate-400 font-medium">Organization</span>
              <span className="text-slate-200 font-medium text-[11px] truncate max-w-[210px]">
                {orgName}
              </span>
            </div>
          )}

          {/* Guidance text */}
          <div className="pt-2 text-[11px] text-slate-400 leading-relaxed border-t border-slate-800/80 flex items-start space-x-2">
            <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              You will receive an email confirmation once your company administrator reviews and activates your account. You can then log in to your console.
            </span>
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="mt-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-500 hover:via-orange-500 hover:to-amber-600 text-white font-semibold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-lg shadow-amber-600/25 transition-all cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Login</span>
          </button>
        </div>

        {/* Footer Note */}
        <p className="mt-4 text-[11px] text-slate-500 text-center">
          Need assistance? Contact your organization administrator or support@leadlens.ai
        </p>
      </div>
    </div>
  );
};
