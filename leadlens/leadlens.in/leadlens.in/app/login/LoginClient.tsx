"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import LeadLensLogo from "../components/shared/LeadLensLogo";
import {
  saveStoredUser,
  getStoredUser,
  DEFAULT_LOGGED_IN_USER,
  UserAccount,
} from "../lib/user";
import { setAuthToken } from "../lib/auth";
import {
  Mail,
  Phone,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
} from "lucide-react";

// Multi-colored Official Google "G" SVG Icon
function GoogleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export default function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams?.get("redirect") || "/my-products";

  // Flow State: "input" (Email/Phone) -> "verify" (6-Digit OTP)
  const [step, setStep] = useState<"input" | "verify">("input");

  // User input identifier (defaults to representative reference: ankita@acmeagro.com)
  const [identifier, setIdentifier] = useState("");
  const [verificationChannel, setVerificationChannel] = useState<"email" | "phone">("email");
  const [alternatePhone, setAlternatePhone] = useState("+91 98765 43210");
  const [alternateEmail, setAlternateEmail] = useState("ankita@acmeagro.com");

  // OTP State (6 boxes)
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Timer & Async States
  const [resendCooldown, setResendCooldown] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  // Resend countdown timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (step === "verify" && resendCooldown > 0) {
      timer = setTimeout(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    } else if (resendCooldown === 0) {
      setCanResend(true);
    }
    return () => clearTimeout(timer);
  }, [step, resendCooldown]);

  // Handle Identifier Submit (Step 1 -> Step 2)
  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/auth/send-otp
  // Description: Initiates login authentication by generating and dispatching a secure 6-digit OTP
  // to the user's registered corporate email or phone number.
  // Request payload: { identifier: string, channel: "email" | "phone" }
  // Response schema: { success: boolean, message: string, channel: string, maskedDestination: string, expiresIn: number }
  // =========================================================================
  const handleInitiateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setInfoMessage("");

    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMessage("Please enter your registered email address or phone number.");
      return;
    }

    setIsLoading(true);

    // Detect if input is phone or email
    const isDigitsOnly = /^[0-9+\s\-()]+$/.test(trimmed) && trimmed.replace(/\D/g, "").length >= 7;
    const determinedChannel: "email" | "phone" = isDigitsOnly ? "phone" : "email";
    setVerificationChannel(determinedChannel);

    if (determinedChannel === "phone") {
      setAlternateEmail("ankita@acmeagro.com");
      setAlternatePhone(trimmed);
    } else {
      setAlternateEmail(trimmed);
      setAlternatePhone("+91 98765 43210");
    }

    try {
      // Client API request to send OTP
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: trimmed,
          channel: determinedChannel,
        }),
      });

      if (!res.ok) {
        // Fallback simulation for seamless demo/testing
        console.warn("Backend /api/auth/send-otp route offline, proceeding with simulated OTP flow.");
      }
    } catch (err) {
      // Safe fallback for UI prototype
      console.warn("Using simulated OTP generation for login UI.");
    } finally {
      setIsLoading(false);
      setStep("verify");
      setResendCooldown(30);
      setCanResend(false);
      // Pre-fill a sample first digit for visual fidelity or clear
      setOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 100);
    }
  };

  // OTP Input Handlers
  const handleOtpChange = (index: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);
    setErrorMessage("");

    // Auto-advance focus to next field
    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    const updated = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      updated[i] = pasted[i] || "";
    }
    setOtpDigits(updated);
    const nextEmptyIndex = updated.findIndex((d) => !d);
    if (nextEmptyIndex !== -1) {
      otpInputRefs.current[nextEmptyIndex]?.focus();
    } else {
      otpInputRefs.current[5]?.focus();
    }
  };

  // Switch between Email and Phone OTP verification methods
  const handleToggleVerificationMethod = () => {
    const newChannel = verificationChannel === "email" ? "phone" : "email";
    setVerificationChannel(newChannel);
    setResendCooldown(30);
    setCanResend(false);
    setOtpDigits(["", "", "", "", "", ""]);
    setInfoMessage(
      `Switched verification to ${
        newChannel === "phone" ? alternatePhone : alternateEmail
      }`
    );
    setTimeout(() => {
      setInfoMessage("");
      otpInputRefs.current[0]?.focus();
    }, 2500);
  };

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/auth/resend-otp
  // Description: Resends a fresh 6-digit OTP with rate-limiting protection.
  // Request payload: { identifier: string, channel: "email" | "phone" }
  // Response schema: { success: boolean, message: string, cooldownSeconds: number }
  // =========================================================================
  const handleResendOtp = async () => {
    if (!canResend) return;
    setErrorMessage("");
    setInfoMessage("");
    setIsLoading(true);

    try {
      await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier:
            verificationChannel === "email" ? alternateEmail : alternatePhone,
          channel: verificationChannel,
        }),
      });
    } catch (e) {
      // Ignore for demo simulation
    } finally {
      setIsLoading(false);
      setResendCooldown(30);
      setCanResend(false);
      setInfoMessage("A new 6-digit OTP has been sent!");
      setTimeout(() => setInfoMessage(""), 3000);
      otpInputRefs.current[0]?.focus();
    }
  };

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/auth/verify-otp
  // Description: Validates the 6-digit OTP against the active challenge, issues a JWT session token,
  // and returns the authenticated user's organization profile and access roles.
  // Request payload: { identifier: string, otp: string, channel: "email" | "phone" }
  // Response schema: {
  //   success: boolean,
  //   token: string,
  //   user: {
  //     id: string,
  //     email: string,
  //     phone: string,
  //     fullName: string,
  //     role: string,
  //     organization: { id: string, name: string }
  //   }
  // }
  // =========================================================================
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setInfoMessage("");

    const fullOtp = otpDigits.join("");
    if (fullOtp.length < 6) {
      setErrorMessage("Please enter the complete 6-digit OTP.");
      return;
    }

    setIsLoading(true);

    const activeIdentifier =
      verificationChannel === "email" ? alternateEmail : alternatePhone;

    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: activeIdentifier,
          otp: fullOtp,
          channel: verificationChannel,
        }),
      });

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (data && data.token) {
        setAuthToken(data.token);
      } else {
        // Issue standard client token for workspace
        setAuthToken(`mock_token_${Date.now()}`);
      }

      // Establish authenticated user session
      const existingUser = getStoredUser() || DEFAULT_LOGGED_IN_USER;
      const userToSave: UserAccount = {
        ...existingUser,
        id: data?.user?.id || existingUser.id || "usr_1001",
        email:
          verificationChannel === "email"
            ? activeIdentifier
            : existingUser.email || "ankita@acmeagro.com",
        phone:
          verificationChannel === "phone"
            ? activeIdentifier
            : existingUser.phone || "+91 98765 43210",
        fullName: data?.user?.fullName || existingUser.fullName || "Ankita Sharma",
        role: data?.user?.role || "Workspace Owner",
        organization: {
          ...existingUser.organization,
          id: data?.user?.organization?.id || existingUser.organization?.id || "org_1001",
          name:
            data?.user?.organization?.name ||
            existingUser.organization?.name ||
            "Acme Agro Pvt. Ltd.",
        },
      };

      saveStoredUser(userToSave);
      setIsLoading(false);
      router.push(redirectTarget);
    } catch (err) {
      console.warn("Direct /api/auth/verify-otp offline, logging in via demo session:", err);

      const existingUser = getStoredUser() || DEFAULT_LOGGED_IN_USER;
      saveStoredUser({
        ...existingUser,
        email:
          verificationChannel === "email"
            ? activeIdentifier
            : existingUser.email || "ankita@acmeagro.com",
        phone:
          verificationChannel === "phone"
            ? activeIdentifier
            : existingUser.phone || "+91 98765 43210",
      });

      setIsLoading(false);
      router.push(redirectTarget);
    }
  };

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/auth/google
  // Description: Exchanges Google OAuth ID token for corporate SSO session.
  // Request payload: { idToken: string }
  // Response schema: { success: boolean, token: string, user: UserAccount }
  // =========================================================================
  const handleGoogleLogin = () => {
    setIsLoading(true);
    setTimeout(() => {
      const existingUser = getStoredUser() || DEFAULT_LOGGED_IN_USER;
      saveStoredUser({
        ...existingUser,
        fullName: "Ankita Sharma",
        email: "ankita@acmeagro.com",
      });
      setAuthToken(`google_sso_${Date.now()}`);
      setIsLoading(false);
      router.push(redirectTarget);
    }, 600);
  };

  const activeDestination =
    verificationChannel === "email" ? alternateEmail : alternatePhone;

  return (
    <div className="min-h-screen w-full relative flex flex-col text-[#F8FAFC] overflow-x-hidden bg-[#050813]">
      {/* ── Background Atmosphere Image (Matching Register Page 1:1) ── */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none">
        <Image
          src="/New_changes/Registration_page_background.png"
          alt="Login Atmosphere Background"
          fill
          priority
          quality={100}
          className="object-cover object-center"
          sizes="100vw"
        />
        {/* Subtle stage lighting gradients */}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#050813]/80 via-[#050813]/30 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#050813]/80 via-[#050813]/30 to-transparent pointer-events-none" />
      </div>

      {/* ── Top Header Bar (Matching Register Page Header & Super Admin Badge) ── */}
      <header className="relative w-full h-16 sm:h-[72px] z-20 flex items-center border-b border-[#414753]/30 bg-[#0d1c2d]/80 backdrop-blur-[9.5px]">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <LeadLensLogo
            href="/"
            height={32}
            width={148}
            imageClassName="h-7 sm:h-8 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
          />
          <div className="flex items-center gap-3">
            <div className="bg-[rgba(28,43,60,0.8)] border border-[rgba(65,71,83,0.3)] flex gap-2 items-center px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full select-none shadow-sm">
              <div className="bg-[#4edea3] rounded-full shadow-[0px_0px_8px_0px_#4edea3] size-2 shrink-0 animate-pulse" />
              <span className="font-semibold text-[#c1c6d5] text-[10px] sm:text-[11px] tracking-[0.55px] uppercase whitespace-nowrap">
                SUPER ADMIN VIEW
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Main Centerpiece with Outer Glassmorphism Frame ── */}
      <main className="flex-1 w-full max-w-[1247px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex items-center justify-center z-10">
        <div className="w-full min-h-[560px] sm:min-h-[620px] rounded-[24px] sm:rounded-[28px] border border-white/[0.08] bg-[rgba(6,12,24,0.65)] backdrop-blur-2xl p-4 sm:p-10 flex items-center justify-center relative overflow-hidden shadow-2xl">
          {/* Subtle Ambient Glow inside Glass Container */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[360px] bg-gradient-to-tr from-[#0066FF]/14 via-[#00C2FF]/6 to-transparent rounded-full blur-[120px] pointer-events-none" />

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* CENTERED CARD: Step 1 (Log in) or Step 2 (Verify Account)   */}
          {/* ══════════════════════════════════════════════════════════════ */}
          <div className="w-full max-w-[420px] sm:max-w-[440px] relative z-10">
            <AnimatePresence mode="wait">
              {step === "input" ? (
                /* ─── SCREEN 1: LOG IN TO LEADLENS (1:1 with Figma) ─── */
                <motion.div
                  key="step-input"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -12 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-[22px] bg-[#070F1E]/95 border border-[#14233D] p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl"
                >
                  {/* Brand Icon & Name */}
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#0066FF] to-[#00C2FF] flex items-center justify-center p-1 shadow-[0_0_12px_rgba(0,194,255,0.4)]">
                      <div className="w-3.5 h-3.5 rounded-full border-2 border-white flex items-center justify-center">
                        <div className="w-1 h-1 rounded-full bg-white" />
                      </div>
                    </div>
                    <span className="text-[17px] font-bold text-white tracking-tight">
                      LeadLens
                    </span>
                  </div>

                  {/* Headline & Subtitle */}
                  <div className="text-center mb-5">
                    <h1 className="text-xl sm:text-[22px] font-bold text-white tracking-tight">
                      Log in to LeadLens
                    </h1>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Access your account and manage your products, plans and users.
                    </p>
                  </div>

                  {/* Feedback Message Banner */}
                  {errorMessage && (
                    <div className="mb-4 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle size={14} className="text-rose-400 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Form */}
                  <form onSubmit={handleInitiateLogin} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Email or Phone Number
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                          <Mail size={15} />
                        </div>
                        <input
                          type="text"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="Enter your email address or phone number"
                          required
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#030917] border border-[#142646] hover:border-[#1E3A66] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white placeholder-slate-500 transition-all"
                        />
                      </div>
                    </div>

                    {/* Notice Text */}
                    <p className="text-[11px] text-slate-400 text-center pt-1 select-none">
                      We&apos;ll send a secure OTP to verify your account.
                    </p>

                    {/* Primary Button: Continue -> */}
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-2.5 sm:py-3 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(0,102,255,0.4)] transition-all cursor-pointer select-none"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          <span>Sending OTP...</span>
                        </>
                      ) : (
                        <>
                          <span>Continue</span>
                          <ArrowRight size={14} />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Divider */}
                  <div className="relative my-4 flex items-center justify-center">
                    <div className="w-full border-t border-white/[0.08]" />
                    <span className="absolute bg-[#070F1E] px-3 text-[11px] text-slate-500 select-none">
                      or
                    </span>
                  </div>

                  {/* Google SSO Login */}
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isLoading}
                    className="w-full py-2.5 rounded-xl bg-[#0A1628]/80 hover:bg-[#0E1F38] border border-[#162947] hover:border-[#1E3A66] text-xs font-medium text-slate-200 flex items-center justify-center gap-2.5 transition-all cursor-pointer select-none active:scale-[0.99]"
                  >
                    <GoogleIcon className="w-4 h-4" />
                    <span>Continue with Google</span>
                  </button>

                  {/* Register Link */}
                  <p className="text-xs text-slate-400 text-center mt-5">
                    Don&apos;t have an account?{" "}
                    <Link
                      href="/register"
                      className="text-[#0084FF] hover:text-[#38BDF8] font-semibold transition-colors"
                    >
                      Register Now
                    </Link>
                  </p>
                </motion.div>
              ) : (
                /* ─── SCREEN 2: VERIFY YOUR ACCOUNT (1:1 with Figma) ─── */
                <motion.div
                  key="step-verify"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -12 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-[22px] bg-[#070F1E]/95 border border-[#14233D] p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl"
                >
                  {/* Brand Icon & Name */}
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#0066FF] to-[#00C2FF] flex items-center justify-center p-1 shadow-[0_0_12px_rgba(0,194,255,0.4)]">
                      <div className="w-3.5 h-3.5 rounded-full border-2 border-white flex items-center justify-center">
                        <div className="w-1 h-1 rounded-full bg-white" />
                      </div>
                    </div>
                    <span className="text-[17px] font-bold text-white tracking-tight">
                      LeadLens
                    </span>
                  </div>

                  {/* Headline & Dynamic Destination Subtitle */}
                  <div className="text-center mb-5">
                    <h1 className="text-xl sm:text-[22px] font-bold text-white tracking-tight">
                      Verify Your Account
                    </h1>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      We&apos;ve sent a 6-digit OTP to{" "}
                      <strong className="text-white font-semibold break-all">
                        {activeDestination}
                      </strong>
                      <br />
                      Enter the OTP below to continue.
                    </p>
                  </div>

                  {/* Info / Error Message Banners */}
                  {errorMessage && (
                    <div className="mb-3.5 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle size={14} className="text-rose-400 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {infoMessage && (
                    <div className="mb-3.5 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                      <span>{infoMessage}</span>
                    </div>
                  )}

                  {/* Form with 6-Digit OTP Inputs */}
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    {/* 6 OTP Boxes */}
                    <div
                      onPaste={handleOtpPaste}
                      className="flex items-center justify-center gap-2 sm:gap-2.5"
                    >
                      {otpDigits.map((digit, idx) => {
                        const isFilled = Boolean(digit);
                        return (
                          <input
                            key={idx}
                            ref={(el) => {
                              otpInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            className={`w-10 sm:w-11 h-12 rounded-xl bg-[#030917] text-center text-lg font-bold text-white transition-all select-none focus:outline-none ${
                              isFilled
                                ? "border border-[#0066FF] shadow-[0_0_12px_rgba(0,102,255,0.35)] ring-1 ring-[#0066FF]/40"
                                : "border border-[#142646] hover:border-[#1E3A66] focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF]"
                            }`}
                          />
                        );
                      })}
                    </div>

                    {/* Resend Countdown Timer */}
                    <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 select-none">
                      <Mail size={13} className="text-slate-400" />
                      <span>Didn&apos;t receive the OTP?</span>
                      {canResend ? (
                        <button
                          type="button"
                          onClick={handleResendOtp}
                          disabled={isLoading}
                          className="text-[#0084FF] hover:underline font-semibold cursor-pointer"
                        >
                          Resend OTP
                        </button>
                      ) : (
                        <span className="text-slate-400">
                          Resend in{" "}
                          <span className="font-mono text-slate-300">
                            00:{resendCooldown < 10 ? `0${resendCooldown}` : resendCooldown}
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Alternate Verification Option Card */}
                    <div className="p-3 rounded-xl bg-[#040C1A] border border-[#142646] flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[#0E1F38] border border-[#1C3660] flex items-center justify-center text-[#38BDF8] shrink-0 mt-0.5">
                          {verificationChannel === "email" ? (
                            <Phone size={13} />
                          ) : (
                            <Mail size={13} />
                          )}
                        </div>
                        <div className="min-w-0 text-left">
                          <p className="text-xs font-semibold text-white truncate">
                            {verificationChannel === "email"
                              ? "Can't access this email?"
                              : "Can't access this mobile?"}
                          </p>
                          <p className="text-[10px] text-slate-400 leading-tight">
                            {verificationChannel === "email"
                              ? "Verify your account using your registered mobile number instead."
                              : "Verify your account using your registered email address instead."}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleVerificationMethod}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0A1A33] hover:bg-[#0E2447] border border-[#1C3866] hover:border-[#28508F] text-[#38BDF8] text-[11px] font-semibold whitespace-nowrap flex items-center gap-1.5 shrink-0 transition-all cursor-pointer select-none active:scale-95"
                      >
                        <RotateCcw size={11} />
                        <span>
                          {verificationChannel === "email"
                            ? "Use Mobile Number"
                            : "Use Email Address"}
                        </span>
                      </button>
                    </div>

                    {/* Primary Button: Verify & Continue -> */}
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-2.5 sm:py-3 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] active:scale-[0.99] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(0,102,255,0.4)] transition-all cursor-pointer select-none"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          <span>Verifying OTP...</span>
                        </>
                      ) : (
                        <>
                          <span>Verify & Continue</span>
                          <ArrowRight size={14} />
                        </>
                      )}
                    </button>

                    {/* Back to Step 1 Button */}
                    <button
                      type="button"
                      onClick={() => setStep("input")}
                      className="w-full text-center text-xs text-slate-400 hover:text-white transition-colors pt-1 cursor-pointer flex items-center justify-center gap-1.5 select-none"
                    >
                      <span>← Change Email or Phone Number</span>
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}
