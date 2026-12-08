"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useCart } from "../lib/cart";
import { useBillingProfile } from "../lib/user";
import { recordPurchaseFromCart } from "../lib/subscriptions";
import LeadLensLogo from "../components/shared/LeadLensLogo";
import {
  Check,
  Building,
  Clock,
  Lock,
  Receipt,
  ArrowRight,
  Home,
} from "lucide-react";

export default function PaymentSuccessClient() {
  const searchParams = useSearchParams();
  const { selectedPlans, isWhatsAppSelected, quantities, isYearly, grandTotal } =
    useCart();
  const { user, billingData } = useBillingProfile();

  // Dynamic or persisted order ID with formatted date code
  const [orderId, setOrderId] = useState("LL-ORD-20261114-001");
  const [orderAmount, setOrderAmount] = useState<number | null>(null);

  // =========================================================================
  // BACKEND ROUTE NEEDED: GET /api/orders/{orderId}/status
  // Description: Fetches real-time status of payment verification, payment gateway transaction ID,
  // invoice PDF download link, and current organization onboarding state.
  // Response schema: {
  //   orderId: string,
  //   paymentStatus: "SUCCESS" | "PENDING" | "FAILED",
  //   amount: number,
  //   currency: "INR",
  //   transactionId: string,
  //   invoiceUrl: string,
  //   verificationStatus: "UNDER_REVIEW" | "APPROVED" | "REJECTED",
  //   createdAt: string
  // }
  // =========================================================================

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/payment/verify-webhook
  // Description: Webhook callback executed by payment gateways (Razorpay, Cashfree, Stripe)
  // to confirm payment capture, verify HMAC signature, update order state in database, and trigger email receipts.
  // Request payload: { event: "payment.captured", payload: { payment: { entity: { id: string, amount: number, status: string, order_id: string } } } }
  // =========================================================================

  useEffect(() => {
    // 1. Resolve Order ID (query parameter -> sessionStorage -> newly generated)
    const queryOrderId = searchParams?.get("orderId");
    let existingOrderId: string | null = null;
    try {
      existingOrderId = sessionStorage.getItem("leadlens_last_order_id");
    } catch (e) {
      // Ignore storage read error
    }

    const resolvedOrderId =
      queryOrderId ||
      existingOrderId ||
      `LL-ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`;

    setOrderId(resolvedOrderId);
    try {
      sessionStorage.setItem("leadlens_last_order_id", resolvedOrderId);
    } catch (e) {
      // Ignore storage write error
    }

    // 2. Resolve Amount from Checkout (query parameter -> sessionStorage)
    const queryAmount = searchParams?.get("amount");
    if (queryAmount && !isNaN(Number(queryAmount)) && Number(queryAmount) > 0) {
      setOrderAmount(Number(queryAmount));
    } else {
      try {
        const storedAmount = sessionStorage.getItem("leadlens_last_order_amount");
        if (storedAmount && !isNaN(Number(storedAmount)) && Number(storedAmount) > 0) {
          setOrderAmount(Number(storedAmount));
        }
      } catch (e) {
        // Ignore storage read error
      }
    }

    const orgAny = user?.organization as any;
    const isAlreadyVerified = Boolean(
      orgAny?.is_verified ||
      orgAny?.verification_status === "verified" ||
      (typeof window !== "undefined" && localStorage.getItem("leadlens_organization_verified") === "true")
    );

    if (selectedPlans && selectedPlans.length > 0) {
      recordPurchaseFromCart(selectedPlans, isYearly, resolvedOrderId, isAlreadyVerified);
    }
  }, [searchParams, selectedPlans, isYearly]);

  // Format the display amount: Priority is checkout amount -> cart grandTotal -> fallback to ₹15,327
  const displayTotal = useMemo(() => {
    if (orderAmount !== null && orderAmount > 0) {
      return `₹${orderAmount.toLocaleString("en-IN")}`;
    }
    if (grandTotal > 0) {
      return `₹${grandTotal.toLocaleString("en-IN")}`;
    }
    return "₹15,327";
  }, [orderAmount, grandTotal]);

  // Compose the summary string for selected plans matching Figma 1:1
  const planSummaryString = useMemo(() => {
    if (selectedPlans.length === 0) {
      return "Connect (10), Insight (5) + WhatsApp Plan";
    }

    const nonWhatsApp = selectedPlans.filter((p) => p.id !== "whatsapp");
    const hasWhatsApp =
      isWhatsAppSelected ||
      (quantities["whatsapp"] || 0) > 0 ||
      selectedPlans.some((p) => p.id === "whatsapp");

    const baseParts = nonWhatsApp.map((p) => `${p.name} (${p.quantity})`);
    if (hasWhatsApp) {
      return baseParts.length > 0
        ? `${baseParts.join(", ")} + WhatsApp Plan`
        : "WhatsApp Plan";
    }
    return baseParts.join(", ") || "Connect (10), Insight (5) + WhatsApp Plan";
  }, [selectedPlans, isWhatsAppSelected, quantities]);

  return (
    <div className="flex flex-col min-h-screen bg-[#030A16] text-white selection:bg-[#0066FF] selection:text-white relative overflow-x-hidden">
      {/* ── Ambient Background Glows matching Figma Lighting Atmosphere ── */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Top-Left Radial Glow */}
        <div className="absolute -left-20 top-20 w-[600px] h-[500px] bg-[rgba(14,116,244,0.14)] rounded-full blur-[140px]" />
        {/* Top-Center Cyan Glow */}
        <div className="absolute left-1/2 top-10 -translate-x-1/2 w-[650px] h-[400px] bg-[rgba(0,229,255,0.08)] rounded-full blur-[130px]" />
        {/* Center Blue Spotlight behind Podium */}
        <div className="absolute left-1/2 top-40 -translate-x-1/2 w-[720px] h-[450px] bg-gradient-to-b from-[#2563eb]/20 via-[#00e5ff]/8 to-transparent rounded-full blur-[140px]" />
        {/* Bottom Ambient Glow */}
        <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[700px] h-[350px] bg-[rgba(16,42,85,0.4)] rounded-full blur-[140px]" />
      </div>

      {/* ── Top Header Navigation Bar (Figma: Header - TopNavigationBar) ── */}
      <header className="relative w-full h-16 sm:h-[72px] z-30 flex items-center border-b border-[rgba(22,78,99,0.3)] bg-[rgba(4,14,30,0.6)] backdrop-blur-[12px]">
        <div className="max-w-[1400px] w-full mx-auto px-3.5 xs:px-4 sm:px-6 lg:px-8 flex items-center justify-between relative">
          {/* Left: Official LeadLens Logo */}
          <div className="flex items-center shrink-0">
            <LeadLensLogo
              href="/"
              height={32}
              width={148}
              imageClassName="h-7 sm:h-8 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </div>

          {/* Center: 3-Step Navigation (Cart -> Checkout -> Payment) */}
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center">
            {/* Step 1: Cart (Completed) */}
            <Link
              href="/cart"
              className="flex items-center gap-1.5 sm:gap-2 group transition-opacity hover:opacity-90 cursor-pointer"
            >
              <div className="size-[22px] sm:size-[24px] rounded-full bg-[rgba(16,185,129,0.1)] border border-[rgba(16,185,129,0.8)] text-[#10b981] flex items-center justify-center">
                <Check size={12} className="sm:hidden" strokeWidth={2.5} />
                <Check size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-[12px] font-semibold text-[#cbd5e1] group-hover:text-white transition-colors">
                Cart
              </span>
            </Link>

            {/* Divider 1 */}
            <div className="w-3 xs:w-6 sm:w-10 md:w-12 h-[1.5px] bg-[rgba(51,65,85,0.8)] mx-1 xs:mx-1.5 sm:mx-3" />

            {/* Step 2: Checkout (Completed) */}
            <Link
              href="/checkout"
              className="flex items-center gap-1.5 sm:gap-2 group transition-opacity hover:opacity-90 cursor-pointer"
            >
              <div className="size-[22px] sm:size-[24px] rounded-full bg-[rgba(16,185,129,0.1)] border border-[rgba(16,185,129,0.8)] text-[#10b981] flex items-center justify-center">
                <Check size={12} className="sm:hidden" strokeWidth={2.5} />
                <Check size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-[12px] font-semibold text-[#cbd5e1] group-hover:text-white transition-colors">
                Checkout
              </span>
            </Link>

            {/* Divider 2 */}
            <div className="w-3 xs:w-6 sm:w-10 md:w-12 h-[1.5px] bg-[rgba(51,65,85,0.8)] mx-1 xs:mx-1.5 sm:mx-3" />

            {/* Step 3: Payment (Active) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="size-[22px] sm:size-[24px] rounded-full bg-[#3b82f6] text-white flex items-center justify-center shadow-[0px_0px_6px_rgba(47,128,237,0.7)]">
                <Check size={12} className="sm:hidden" strokeWidth={2.5} />
                <Check size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-[12px] font-semibold text-[#60a5fa]">
                Payment
              </span>
            </div>
          </div>

          {/* Right Spacer */}
          <div className="w-14 sm:w-20 hidden xs:block shrink-0" />
        </div>
      </header>

      {/* ── Main Content Container ── */}
      <main className="flex-1 max-w-[1024px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 md:py-12 lg:py-14 xl:py-10 z-10 relative flex flex-col justify-center items-center min-h-[calc(100vh-64px)] sm:min-h-[calc(100vh-72px)]">
        {/* ── Hero Celebration Section ── */}
        <div className="flex flex-col items-center text-center pt-1 sm:pt-2 pb-6 md:pb-8 w-full relative">
          {/* 3D Checkmark on Blue Podium Graphic */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-56 sm:w-64 h-36 sm:h-44 flex items-center justify-center select-none"
          >
            <Image
              src="/New_changes/TickMark.png"
              alt="Payment Successful"
              width={278}
              height={192}
              priority
              className="w-full h-full object-contain drop-shadow-[0_20px_40px_rgba(34,211,238,0.25)]"
            />
          </motion.div>

          {/* Main Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="text-[32px] sm:text-[36px] font-extrabold text-white tracking-[-0.9px] leading-[40px] mt-2"
          >
            Payment{" "}
            <span className="bg-gradient-to-r from-[#22d3ee] to-[#3b82f6] bg-clip-text text-transparent">
              Successful!
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="text-[#cbd5e1] text-[15px] sm:text-[16px] leading-[24px] mt-2"
          >
            Your payment of{" "}
            <span className="font-semibold text-white">{displayTotal}</span> has
            been received successfully.
          </motion.p>
        </div>

        {/* ── Cards Stack Container ── */}
        <div className="w-full space-y-6 sm:space-y-8">
          {/* ════════ SECTION 1: Verification Status Card ════════ */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="backdrop-blur-[12px] bg-[rgba(7,21,43,0.8)] border border-[rgba(59,130,246,0.25)] rounded-[16px] p-5 sm:p-[21px] shadow-[0px_10px_30px_0px_rgba(2,12,27,0.6)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            {/* Left: Building Icon + Details */}
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              <div className="size-[48px] rounded-full bg-[rgba(30,58,138,0.4)] border border-[rgba(59,130,246,0.3)] flex items-center justify-center text-[#60a5fa] shrink-0">
                <Building size={22} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[16px] font-bold text-white tracking-[-0.4px] leading-[24px]">
                  Organization Submitted for Verification
                </h2>
                <p className="text-[#cbd5e1] text-[13px] sm:text-[14px] leading-[20px] max-w-[672px] mt-0.5">
                  Your organization details and subscription are now under review.
                  We&apos;ll notify you once the verification is complete and
                  your account is activated.
                </p>
              </div>
            </div>

            {/* Right: Verification in Progress Pill Badge */}
            <div className="bg-[rgba(245,158,11,0.1)] border border-[rgba(245,158,11,0.4)] rounded-full px-[15px] py-[7px] flex items-center gap-[6px] text-[#fcd34d] text-[12px] font-medium shrink-0 select-none self-start sm:self-center">
              <Clock size={15} className="text-[#fcd34d]" />
              <span>Verification in Progress</span>
            </div>
          </motion.div>

          {/* ════════ SECTION 2: Progress Timeline ════════ */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-[768px] w-full mx-auto py-2"
          >
            <div className="relative flex items-start justify-between w-full">
              {/* Desktop Connecting Line 1 (Solid Cyan/Teal Gradient) */}
              <div className="hidden md:block absolute left-[18%] right-1/2 top-[20px] h-[2px] bg-gradient-to-r from-[#10b981] to-[#22d3ee] pointer-events-none" />

              {/* Desktop Connecting Line 2 (Dashed Slate) */}
              <div className="hidden md:block absolute left-1/2 right-[18%] top-[20px] h-[2px] border-t-2 border-dashed border-[rgba(71,85,105,0.8)] pointer-events-none" />

              {/* Node 1: Payment Received */}
              <div className="flex flex-col items-center text-center flex-1 min-w-0 relative z-10 px-1">
                <div className="size-[40px] rounded-full bg-[#051a24] border-2 border-[#34d399] drop-shadow-[0px_0px_6px_rgba(52,211,153,0.4)] flex items-center justify-center text-[#34d399]">
                  <Check size={20} strokeWidth={2.5} />
                </div>
                <h3 className="text-[14px] font-bold text-white text-center pt-3 leading-[20px]">
                  Payment Received
                </h3>
                <p className="text-[#94a3b8] text-[11px] text-center leading-[15px] pt-0.5 max-w-[150px]">
                  Subscription purchase completed
                </p>
              </div>

              {/* Node 2: Under Verification */}
              <div className="flex flex-col items-center text-center flex-1 min-w-0 relative z-10 px-1">
                <div className="size-[40px] rounded-full bg-[#3b82f6] drop-shadow-[0px_0px_8px_rgba(59,130,246,0.6)] flex items-center justify-center text-white animate-pulse">
                  <Clock size={20} strokeWidth={2.2} />
                </div>
                <h3 className="text-[14px] font-bold text-white text-center pt-3 leading-[20px]">
                  Under Verification
                </h3>
                <p className="text-[#94a3b8] text-[11px] text-center leading-[15px] pt-0.5 max-w-[150px]">
                  Organization details are being reviewed
                </p>
              </div>

              {/* Node 3: Account Activation */}
              <div className="flex flex-col items-center text-center flex-1 min-w-0 relative z-10 px-1 opacity-80">
                <div className="size-[40px] rounded-full bg-[#071322] border-2 border-[#475569] flex items-center justify-center text-[#94a3b8]">
                  <Lock size={18} strokeWidth={2} />
                </div>
                <h3 className="text-[14px] font-semibold text-[#cbd5e1] text-center pt-3 leading-[20px]">
                  Account Activation
                </h3>
                <p className="text-[#94a3b8] text-[11px] text-center leading-[15px] pt-0.5 max-w-[160px]">
                  You&apos;ll get an email once your account is activated
                </p>
              </div>
            </div>
          </motion.div>

          {/* ════════ SECTION 3: Order Details Card ════════ */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="backdrop-blur-[4px] bg-[rgba(8,21,40,0.7)] border border-[rgba(51,65,85,0.5)] rounded-[16px] p-5 sm:p-[21px] w-full"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Left Section: Receipt Icon + Title */}
              <div className="flex items-center gap-3 shrink-0 pb-3 md:pb-0 border-b md:border-b-0 border-[#1e293b] md:pr-8">
                <div className="size-[40px] rounded-[12px] bg-[rgba(23,37,84,0.6)] border border-[rgba(59,130,246,0.2)] flex items-center justify-center text-[#3b82f6] shrink-0">
                  <Receipt size={20} strokeWidth={2} />
                </div>
                <h4 className="text-[14px] font-bold text-white whitespace-nowrap">
                  Order Details
                </h4>
              </div>

              {/* Right Section: 4 Metadata Columns */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 flex-1 md:pl-8 md:border-l md:border-[#1e293b]">
                {/* Column 1: Order ID */}
                <div>
                  <span className="text-[11px] font-medium text-[#94a3b8] block leading-[16.5px]">
                    Order ID
                  </span>
                  <span className="text-[12px] font-semibold text-[#e2e8f0] font-mono tracking-tight block truncate mt-0.5">
                    {orderId}
                  </span>
                </div>

                {/* Column 2: Total Paid */}
                <div>
                  <span className="text-[11px] font-medium text-[#94a3b8] block leading-[16.5px]">
                    Total Paid
                  </span>
                  <span className="text-[14px] font-bold text-white block mt-0.5">
                    {displayTotal}
                  </span>
                </div>

                {/* Column 3: Billing Cycle */}
                <div>
                  <span className="text-[11px] font-medium text-[#94a3b8] block leading-[16.5px]">
                    Billing Cycle
                  </span>
                  <span className="text-[12px] font-semibold text-[#e2e8f0] block capitalize mt-0.5">
                    {isYearly ? "Yearly" : "Monthly"}
                  </span>
                </div>

                {/* Column 4: Selected Plans */}
                <div>
                  <span className="text-[11px] font-medium text-[#94a3b8] block leading-[16.5px]">
                    Selected Plans
                  </span>
                  <span
                    className="text-[12px] font-semibold text-[#e2e8f0] block truncate mt-0.5"
                    title={planSummaryString}
                  >
                    {planSummaryString}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* ════════ SECTION 4: Action Buttons ════════ */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 w-full"
          >
            {/* Primary Action Button: Track Verification Status */}
            <Link
              href="/my-products"
              className="w-full sm:w-auto bg-[#2f80ed] hover:bg-[#2563eb] drop-shadow-[0px_4px_7px_rgba(47,128,237,0.4)] text-white text-[12px] sm:text-[13px] font-semibold px-6 py-2.5 rounded-[8px] flex items-center justify-center gap-2 transition-all group cursor-pointer text-center"
            >
              <span>Track Verification Status</span>
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1 duration-200"
              />
            </Link>

            {/* Secondary Action Button: Back to LeadLens */}
            <Link
              href="/"
              className="w-full sm:w-auto bg-[#0b1626] hover:bg-[#102038] border border-[rgba(51,65,85,0.8)] hover:border-slate-500 text-[#e2e8f0] hover:text-white text-[12px] sm:text-[13px] font-semibold px-6 py-2.5 rounded-[8px] flex items-center justify-center gap-2 transition-all group cursor-pointer text-center"
            >
              <span>Back to LeadLens</span>
              <Home
                size={16}
                className="text-[#94a3b8] group-hover:text-white transition-colors"
              />
            </Link>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
