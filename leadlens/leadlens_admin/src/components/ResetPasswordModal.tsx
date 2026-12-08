"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { clearStoredToken } from "@/lib/api";
import { ChangePasswordRequest, ChangePasswordSuccessResponse } from "@/types/auth";
import { 
  X, 
  KeyRound, 
  Eye, 
  EyeOff, 
  Check, 
  AlertCircle, 
  Loader2, 
  ShieldCheck, 
  Lock,
  Sparkles,
  LogIn,
  ArrowRight
} from "lucide-react";

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessToken?: string;
  baseUrl: string;
  mockMode?: boolean;
  onPasswordChangedSuccess?: () => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  onClose,
  accessToken,
  baseUrl,
  mockMode = false,
  onPasswordChangedSuccess,
}) => {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const checks = {
    length: newPassword.length >= 8,
    upper: /[A-Z]/.test(newPassword),
    lower: /[a-z]/.test(newPassword),
    digit: /[0-9]/.test(newPassword),
    symbol: /[!@#$%^&*(),.?":{}|<>]/.test(newPassword),
    notEqualCurrent: newPassword ? newPassword !== currentPassword : false,
    matchesConfirm: newPassword && confirmNewPassword ? newPassword === confirmNewPassword : false,
  };

  const isFormValid =
    currentPassword.length > 0 &&
    checks.length &&
    checks.upper &&
    checks.lower &&
    checks.digit &&
    checks.symbol &&
    checks.notEqualCurrent &&
    checks.matchesConfirm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Frontend Pre-Validation
    if (newPassword !== confirmNewPassword) {
      setErrorMsg("New password and confirmation password do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg("New password cannot be equal to current password.");
      return;
    }
    if (!isFormValid) {
      setErrorMsg("Please ensure all password strength requirements are satisfied.");
      return;
    }

    setIsSubmitting(true);

    // Compute change password target URL
    const targetUrl = baseUrl.includes("/auth/")
      ? `${baseUrl.substring(0, baseUrl.indexOf("/auth/"))}/auth/change-password`
      : `${baseUrl.replace(/\/$/, "")}/auth/change-password`;

    // Mock Mode Handler
    if (mockMode) {
      setTimeout(() => {
        setIsSubmitting(false);
        if (currentPassword.trim().length > 0) {
          setIsSuccess(true);
          if (onPasswordChangedSuccess) onPasswordChangedSuccess();
        } else {
          setErrorMsg("Current password is incorrect.");
        }
      }, 700);
      return;
    }

    // Real API Request to POST /auth/change-password
    try {
      const payload: ChangePasswordRequest = {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_new_password: confirmNewPassword,
      };

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }

      const response = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const responseData = await response.json().catch(() => null);

      if (response.ok) {
        // 200 OK Password Changed Successfully -> Show Please Login Again screen
        setIsSuccess(true);
        if (onPasswordChangedSuccess) onPasswordChangedSuccess();
      } else if (response.status === 400) {
        // 400 Bad Request
        setErrorMsg(responseData?.detail || "Validation mismatch or password rules violated.");
      } else if (response.status === 401) {
        // 401 Unauthorized
        setErrorMsg(responseData?.detail || "Current password is incorrect or session expired.");
      } else {
        setErrorMsg(responseData?.detail || `Failed with HTTP status ${response.status}`);
      }
    } catch (err: any) {
      console.error("Change password fetch error:", err);
      setErrorMsg(`Failed to connect to ${targetUrl}. Check backend server.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn">
        <div className="w-full max-w-md mirror-glass-card rounded-2xl p-6 sm:p-8 border border-emerald-500/40 shadow-2xl relative overflow-hidden text-center my-auto">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500" />
          <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mb-4 shadow-lg shadow-emerald-500/20 animate-pulse">
            <ShieldCheck className="w-9 h-9 text-emerald-400" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Password Changed Successfully!
          </h2>
          <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
            Your password has been securely updated. For your security, your session has ended.
          </p>
          <div className="my-4 py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-400 flex items-center justify-center space-x-2">
            <Lock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Please log in again with your new credentials.</span>
          </div>
          <button
            type="button"
            onClick={() => {
              clearStoredToken();
              if (typeof window !== "undefined") {
                sessionStorage.setItem("leadlens_post_reset", "true");
                localStorage.setItem("leadlens_post_reset", "true");
              }
              router.push("/login?returnUrl=/getting-started&reset=success");
            }}
            className="w-full py-3.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:via-teal-500 hover:to-cyan-500 text-white rounded-xl font-bold flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/30 cursor-pointer transition-all hover:scale-[1.02]"
          >
            <LogIn className="w-5 h-5" />
            <span>Please Login Again</span>
            <ArrowRight className="w-4 h-4 ml-1" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-lg glass-card rounded-2xl p-6 sm:p-8 border border-blue-500/30 shadow-2xl relative overflow-hidden my-auto">
        {/* Top Accent Glowing Bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500"></div>

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-md">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">
                Reset Account Password
              </h2>
              <p className="text-xs text-slate-400 font-medium">Update account security credentials</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Alert Banner */}
        {successMsg && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-start space-x-3 animate-fadeIn">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-emerald-300">Password Changed!</span>
              <p className="mt-0.5 text-emerald-300/90">{successMsg}</p>
            </div>
          </div>
        )}

        {/* Error Alert Banner */}
        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200 flex items-start space-x-3 animate-shake">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-red-300">Password Change Failed</span>
              <p className="mt-0.5 text-red-300/90">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Current Password */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1 uppercase tracking-wider text-[11px]">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrent ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full pl-3.5 pr-10 py-2.5 glass-input rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1 uppercase tracking-wider text-[11px]">
              New Password
            </label>
            <div className="relative">
              <input
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="SecurePassword#2026"
                required
                className="w-full pl-3.5 pr-10 py-2.5 glass-input rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1 uppercase tracking-wider text-[11px]">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="SecurePassword#2026"
                required
                className="w-full pl-3.5 pr-10 py-2.5 glass-input rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Live Validation Rules Checklist */}
          <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800/80 space-y-1.5 text-[11px]">
            <span className="font-semibold text-slate-400 block mb-1 uppercase tracking-wider text-[10px]">
              Password Requirements Checklist
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <div className={`flex items-center space-x-1.5 ${checks.length ? "text-emerald-400" : "text-slate-500"}`}>
                <Check className="w-3.5 h-3.5" />
                <span>Min 8 characters</span>
              </div>
              <div className={`flex items-center space-x-1.5 ${checks.upper ? "text-emerald-400" : "text-slate-500"}`}>
                <Check className="w-3.5 h-3.5" />
                <span>Uppercase (A-Z)</span>
              </div>
              <div className={`flex items-center space-x-1.5 ${checks.lower ? "text-emerald-400" : "text-slate-500"}`}>
                <Check className="w-3.5 h-3.5" />
                <span>Lowercase (a-z)</span>
              </div>
              <div className={`flex items-center space-x-1.5 ${checks.digit ? "text-emerald-400" : "text-slate-500"}`}>
                <Check className="w-3.5 h-3.5" />
                <span>Digit (0-9)</span>
              </div>
              <div className={`flex items-center space-x-1.5 ${checks.symbol ? "text-emerald-400" : "text-slate-500"}`}>
                <Check className="w-3.5 h-3.5" />
                <span>Symbol (!@#$%...)</span>
              </div>
              <div className={`flex items-center space-x-1.5 ${checks.matchesConfirm ? "text-emerald-400" : "text-slate-500"}`}>
                <Check className="w-3.5 h-3.5" />
                <span>Passwords match</span>
              </div>
            </div>
          </div>

          {/* Buttons */}
          <div className="pt-3 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isFormValid}
              className="px-5 py-2 btn-electric-blue text-white rounded-xl font-semibold flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Confirm Password Reset</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
