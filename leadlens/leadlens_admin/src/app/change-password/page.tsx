"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getStoredToken, setStoredToken, clearStoredToken } from "@/lib/api";
import { useSession } from "@/lib/session";
import { getNextStepPath } from "@/lib/guards";
import {
  ChangePasswordRequest,
  ChangePasswordSuccessResponse,
  SetInitialPasswordRequest,
  SetInitialPasswordResponse,
} from "@/types/auth";
import {
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  Loader2,
  Lock,
  ArrowRight,
  LogIn,
  LogOut,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { session, loading, refetchSession } = useSession();
  const token = getStoredToken();

  const [setupToken, setSetupToken] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored =
        sessionStorage.getItem("leadlens_setup_token") ||
        localStorage.getItem("leadlens_setup_token");
      if (stored) {
        // If the stored setup_token has scope 'onboarding', it is pending company approval, not password setup
        try {
          const parts = stored.split(".");
          if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1]));
            if (payload.scope === "onboarding" || payload.scope === "pending_approval") {
              sessionStorage.removeItem("leadlens_setup_token");
              localStorage.removeItem("leadlens_setup_token");
              router.push("/login");
              return;
            }
          }
        } catch (_) {}

        setSetupToken(stored);
        // Clean up any stale admin session token that matches the setup token
        if (localStorage.getItem("leadlens_admin_token") === stored) {
          localStorage.removeItem("leadlens_admin_token");
        }
        if (sessionStorage.getItem("leadlens_admin_token") === stored) {
          sessionStorage.removeItem("leadlens_admin_token");
        }
      }
    }
  }, []);

  const isInitialSetup = Boolean(setupToken);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Success Modal State
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [countdown, setCountdown] = useState(5);

  const baseUrl =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";
  const isMockMode = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

  // Password Strength & Policy Checks
  const checks = {
    length: newPassword.length >= 8,
    upper: /[A-Z]/.test(newPassword),
    lower: /[a-z]/.test(newPassword),
    digit: /[0-9]/.test(newPassword),
    symbol: /[!@#$%^&*(),.?":{}|<>]/.test(newPassword),
    notEqualCurrent: isInitialSetup ? true : (newPassword ? newPassword !== currentPassword : false),
    matchesConfirm: newPassword && confirmPassword ? newPassword === confirmPassword : false,
  };

  const strengthScore = [
    checks.length,
    checks.upper,
    checks.lower,
    checks.digit,
    checks.symbol,
  ].filter(Boolean).length;

  const isFormValid = isInitialSetup
    ? checks.length && checks.digit && (checks.upper || checks.lower) && checks.matchesConfirm
    : currentPassword.length > 0 &&
      checks.length &&
      checks.upper &&
      checks.lower &&
      checks.digit &&
      checks.symbol &&
      checks.notEqualCurrent &&
      checks.matchesConfirm;

  // Handle Redirection to Login
  const handleGoToLogin = () => {
    clearStoredToken();
    if (typeof window !== "undefined") {
      sessionStorage.setItem("leadlens_post_reset", "true");
      localStorage.setItem("leadlens_post_reset", "true");
    }
    router.push("/login?returnUrl=/getting-started&reset=success");
  };

  // Countdown timer for automatic redirection when modal is displayed
  useEffect(() => {
    if (!showSuccessPopup) return;

    if (countdown <= 0) {
      handleGoToLogin();
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [showSuccessPopup, countdown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirmation password do not match.");
      return;
    }

    if (!isInitialSetup && newPassword === currentPassword) {
      setErrorMsg("New password cannot be equal to your current password.");
      return;
    }

    if (!isFormValid) {
      setErrorMsg("Please ensure all password requirements are satisfied before proceeding.");
      return;
    }

    setIsSubmitting(true);

    // Mock Mode
    if (isMockMode) {
      setTimeout(async () => {
        setIsSubmitting(false);
        if (isInitialSetup) {
          if (typeof window !== "undefined") {
            sessionStorage.removeItem("leadlens_setup_token");
            localStorage.removeItem("leadlens_setup_token");
          }
          setStoredToken("mock_access_token_leadlens");
          localStorage.setItem("leadlens_refresh_token", "mock_refresh_token_leadlens");
          const sessionData = await refetchSession();
          router.push(sessionData ? getNextStepPath(sessionData.next_step) : "/dashboard");
        } else {
          if (currentPassword.trim().length > 0) {
            setShowSuccessPopup(true);
          } else {
            setErrorMsg("Current password is required.");
          }
        }
      }, 700);
      return;
    }

    // Option 1: OTP Flow -> POST /auth/set-initial-password
    if (isInitialSetup && setupToken) {
      const setInitialUrl = baseUrl.includes("/auth/")
        ? `${baseUrl.substring(0, baseUrl.indexOf("/auth/"))}/auth/set-initial-password`
        : `${baseUrl.replace(/\/$/, "")}/auth/set-initial-password`;

      try {
        const payload: SetInitialPasswordRequest = {
          setup_token: setupToken,
          password: newPassword,
          confirm_password: confirmPassword,
        };

        const response = await fetch(setInitialUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        });

        const responseData: SetInitialPasswordResponse | any = await response.json().catch(() => null);

        if (response.ok && responseData) {
          // 200 OK: Automatically logs in and returns full access tokens
          if (responseData.access_token) {
            setStoredToken(responseData.access_token);
          }
          if (responseData.refresh_token && typeof window !== "undefined") {
            localStorage.setItem("leadlens_refresh_token", responseData.refresh_token);
          }

          // Clean up setup_token from storage
          if (typeof window !== "undefined") {
            sessionStorage.removeItem("leadlens_setup_token");
            localStorage.removeItem("leadlens_setup_token");
          }

          const sessionData = await refetchSession();
          if (sessionData) {
            router.push(getNextStepPath(sessionData.next_step));
          } else {
            router.push("/dashboard");
          }
          return;
        } else if (response.status === 400) {
          setErrorMsg(responseData?.detail || responseData?.message || "Passwords do not match or password policy fails.");
        } else if (response.status === 401) {
          setErrorMsg(
            responseData?.message ||
              responseData?.detail ||
              "Invalid or expired setup token. Please request a new verification code."
          );
        } else if (response.status === 422) {
          if (Array.isArray(responseData?.detail)) {
            setErrorMsg(responseData.detail.map((d: any) => d.msg).join(", "));
          } else {
            setErrorMsg(responseData?.detail || "Invalid input parameters.");
          }
        } else {
          setErrorMsg(responseData?.detail || responseData?.message || `Failed with HTTP status ${response.status}`);
        }
      } catch (err: any) {
        console.error("Set initial password fetch error:", err);
        setErrorMsg(`Failed to connect to backend server at ${setInitialUrl}. Please ensure backend is active.`);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Real API Request to POST /auth/change-password
    const targetUrl = baseUrl.includes("/auth/")
      ? `${baseUrl.substring(0, baseUrl.indexOf("/auth/"))}/auth/change-password`
      : `${baseUrl.replace(/\/$/, "")}/auth/change-password`;

    try {
      const payload: ChangePasswordRequest = {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_new_password: confirmPassword,
      };

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const responseData = await response.json().catch(() => null);

      if (response.ok) {
        // 200 OK: Display the popup instructing user to log in again
        setShowSuccessPopup(true);
      } else if (response.status === 400) {
        setErrorMsg(responseData?.detail || "Validation mismatch or password policy violated.");
      } else if (response.status === 401) {
        setErrorMsg(responseData?.detail || "Current password is incorrect or session expired.");
      } else if (response.status === 422) {
        if (Array.isArray(responseData?.detail)) {
          setErrorMsg(responseData.detail.map((d: any) => d.msg).join(", "));
        } else {
          setErrorMsg(responseData?.detail || "Invalid input parameters.");
        }
      } else {
        setErrorMsg(responseData?.detail || `Failed with HTTP status ${response.status}`);
      }
    } catch (err: any) {
      console.error("Change password fetch error:", err);
      setErrorMsg(`Failed to connect to backend server at ${targetUrl}. Please ensure backend is active.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const userEmail = session?.user?.email;
  const userName = session?.user?.full_name;

  return (
    <main
      className="min-h-screen relative flex flex-col justify-between bg-[#030712] text-slate-100 overflow-x-hidden font-['Plus_Jakarta_Sans']"
      style={{
        backgroundImage: "url('/login_bg.png')",
        backgroundSize: "100% 100%",
        backgroundPosition: "0% 0%",
        filter: "brightness(1.15) contrast(1.05)",
      }}
    >
      <div className="absolute inset-0 bg-[#030712]/30 pointer-events-none" />

      {/* Top Header Bar */}
      <header className="w-full bg-[#080E1E] border-b border-slate-800/80 shadow-lg z-20 px-4 sm:px-8 py-3.5">
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Image
              src="/LeadLensAsset 1.png"
              alt="LeadLens Logo"
              width={160}
              height={35}
              style={{ height: "auto" }}
              className="h-8 sm:h-9 w-auto object-contain"
              priority
            />
          </div>

          <div className="flex items-center space-x-3">
            <div className="hidden sm:flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#0E1626] border border-blue-500/30 text-[11px] font-semibold tracking-wider uppercase text-blue-300">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span>{isInitialSetup ? "ACCOUNT ACTIVATION" : "SECURITY CHECKPOINT"}</span>
            </div>

            {userEmail && (
              <div className="text-xs text-slate-400 hidden md:block">
                Signed in as <span className="text-slate-200 font-semibold">{userEmail}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoToLogin}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              title="Return to Login"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-400" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Form Card */}
      <div className="w-full max-w-xl mx-auto my-auto p-4 sm:p-6 z-10 flex flex-col items-center">
        <div className="w-full mirror-glass-card rounded-2xl p-6 sm:p-8 border border-blue-500/30 shadow-2xl relative overflow-hidden">
          {/* Top Accent Gradient Bar */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500" />

          {/* Form Header */}
          <div className="flex items-start space-x-4 border-b border-slate-800/80 pb-5 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 shadow-lg">
              {isInitialSetup ? (
                <Sparkles className="w-6 h-6 text-cyan-400" />
              ) : (
                <KeyRound className="w-6 h-6 text-cyan-400" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center space-x-2">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {isInitialSetup ? "Set Your Password" : "Update Your Password"}
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {isInitialSetup
                  ? "Welcome! Please choose a secure password to complete your account activation."
                  : session?.must_change_password
                  ? "Welcome! You must reset your initial temporary password before proceeding."
                  : "Set a new, strong password to protect your LeadLens administrator account."}
              </p>
            </div>
          </div>

          {/* Notice Banner */}
          {isInitialSetup ? (
            <div className="mb-6 p-3.5 rounded-xl bg-blue-950/40 border border-blue-500/30 text-xs text-blue-200 flex items-start space-x-3">
              <Sparkles className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-cyan-300">Account Setup</span>
                <p className="mt-0.5 text-slate-300">
                  Please establish your password below. Once confirmed, you will be automatically logged in to your administrator dashboard.
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-6 p-3.5 rounded-xl bg-blue-950/40 border border-blue-500/30 text-xs text-blue-200 flex items-start space-x-3">
              <ShieldAlert className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-cyan-300">Mandatory Security Verification</span>
                <p className="mt-0.5 text-slate-300">
                  Please enter your temporary or current password and establish your permanent password.
                  After updating, you will be prompted to log in again.
                </p>
              </div>
            </div>
          )}

          {/* Error Alert Banner */}
          {errorMsg && (
            <div className="mb-6 p-4 rounded-xl bg-red-950/70 border border-red-500/50 text-xs text-red-200 flex items-start space-x-3 animate-shake">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-red-300">Update Failed</span>
                <p className="mt-0.5 text-red-200">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Current Password (hidden in initial setup mode) */}
            {!isInitialSetup && (
              <div>
                <label className="block text-slate-300 font-semibold mb-1 uppercase tracking-wider text-[11px]">
                  Current / Temporary Password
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
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* New Password */}
            <div>
              <label className="block text-slate-300 font-semibold mb-1 uppercase tracking-wider text-[11px]">
                {isInitialSetup ? "New Password" : "New Password"}
              </label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Create a strong password"
                  required
                  className="w-full pl-3.5 pr-10 py-2.5 glass-input rounded-xl text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Meter */}
              {newPassword.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 font-medium">Strength:</span>
                    <span
                      className={`font-semibold ${
                        strengthScore <= 2
                          ? "text-red-400"
                          : strengthScore <= 4
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {strengthScore <= 2
                        ? "Weak"
                        : strengthScore <= 4
                        ? "Moderate"
                        : "Very Strong"}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden flex space-x-1">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        strengthScore >= 1
                          ? strengthScore <= 2
                            ? "bg-red-500 w-1/4"
                            : strengthScore <= 4
                            ? "bg-amber-400 w-3/4"
                            : "bg-emerald-400 w-full"
                          : "w-0"
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Confirm New Password */}
            <div>
              <label className="block text-slate-300 font-semibold mb-1 uppercase tracking-wider text-[11px]">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-type your new password"
                  required
                  className="w-full pl-3.5 pr-10 py-2.5 glass-input rounded-xl text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Live Requirements Checklist */}
            <div className="p-3.5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-1.5 text-[11px]">
              <span className="font-semibold text-slate-400 block mb-1 uppercase tracking-wider text-[10px]">
                Password Requirements
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div
                  className={`flex items-center space-x-1.5 ${
                    checks.length ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Min 8 characters</span>
                </div>
                <div
                  className={`flex items-center space-x-1.5 ${
                    checks.upper ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Uppercase letter (A-Z)</span>
                </div>
                <div
                  className={`flex items-center space-x-1.5 ${
                    checks.lower ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Lowercase letter (a-z)</span>
                </div>
                <div
                  className={`flex items-center space-x-1.5 ${
                    checks.digit ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Number (0-9)</span>
                </div>
                <div
                  className={`flex items-center space-x-1.5 ${
                    checks.symbol ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Symbol (!@#$%...)</span>
                </div>
                <div
                  className={`flex items-center space-x-1.5 ${
                    checks.matchesConfirm ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Passwords match</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting || !isFormValid}
                className="w-full py-3 btn-electric-blue text-white rounded-xl font-semibold flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-sm shadow-xl"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>{isInitialSetup ? "Setting Password…" : "Updating Credentials…"}</span>
                  </>
                ) : (
                  <>
                    {isInitialSetup ? (
                      <>
                        <span>Set Password &amp; Enter Console</span>
                        <ArrowRight className="w-4 h-4 text-cyan-300" />
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-cyan-300" />
                        <span>Update Password &amp; Continue</span>
                      </>
                    )}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full max-w-7xl mx-auto py-4 px-4 z-10 border-t border-slate-800/40 flex items-center justify-center text-[12px] text-[#C1C6D5]/80 text-center">
        <p>&copy; 2026 LeadLens Analytics Inc. All rights reserved. Tier-1 Security Architecture.</p>
      </footer>

      {/* POPUP MODAL: "Please Login Again" */}
      {showSuccessPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-md mirror-glass-card rounded-2xl p-6 sm:p-8 border border-emerald-500/40 shadow-2xl relative overflow-hidden text-center">
            {/* Top Glowing Accent */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500" />

            {/* Pulsing Icon */}
            <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mb-4 shadow-lg shadow-emerald-500/20 animate-pulse">
              <ShieldCheck className="w-9 h-9 text-emerald-400" />
            </div>

            {/* Heading */}
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Password Changed Successfully!
            </h2>

            {/* Message Body */}
            <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
              Your password has been securely updated. For your security, your current session has been ended.
            </p>

            <div className="my-4 py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-400 flex items-center justify-center space-x-2">
              <Lock className="w-3.5 h-3.5 text-cyan-400" />
              <span>Please log in again with your new credentials.</span>
            </div>

            {/* Countdown notice */}
            <div className="text-[11px] text-slate-400 mb-5 font-mono">
              Auto-redirecting in <span className="text-cyan-400 font-semibold">{countdown}s</span>...
            </div>

            {/* Prominent Login Button */}
            <button
              type="button"
              onClick={handleGoToLogin}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:via-teal-500 hover:to-cyan-500 text-white rounded-xl font-bold flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/30 cursor-pointer transition-all hover:scale-[1.02]"
            >
              <LogIn className="w-5 h-5" />
              <span>Please Login Again</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
