"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useCart } from "../lib/cart";
import { useBillingProfile } from "../lib/user";
import LeadLensLogo from "../components/shared/LeadLensLogo";
import {
  Check,
  X,
  CreditCard,
  Clock,
  Lock,
  Receipt,
  RotateCcw,
  Home,
} from "lucide-react";

export default function PaymentFailedClient() {
  const searchParams = useSearchParams();
  const { selectedPlans, isWhatsAppSelected, quantities, isYearly, grandTotal } =
    useCart();
  const { user, billingData } = useBillingProfile();

  // Simulated or persisted order ID
  const [orderId, setOrderId] = useState("LL-ORD-20261114-001");
  const [orderAmount, setOrderAmount] = useState<number | null>(null);

  // =========================================================================
  // BACKEND ROUTE NEEDED: GET /api/orders/{orderId}/failure-reason
  // Description: Retrieves specific failure reason and gateway error code (e.g. INSUFFICIENT_FUNDS,
  // CARD_EXPIRED, AUTH_FAILED, USER_CANCELLED) to inform customer and advise on best retry method.
  // Response schema: {
  //   orderId: string,
  //   errorCode: string,
  //   errorMessage: string,
  //   suggestedAction: "CHANGE_PAYMENT_METHOD" | "RETRY_SAME_METHOD" | "CONTACT_BANK",
  //   attemptedAmount: number
  // }
  // =========================================================================

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/payment/retry-order
  // Description: Generates a fresh payment attempt token or gateway checkout session for an existing failed order.
  // Request payload: { orderId: string, paymentMethod?: string }
  // Response schema: { success: boolean, gatewayOrderId: string, clientSecret?: string }
  // =========================================================================

  useEffect(() => {
    // 1. Resolve Order ID (query parameter -> sessionStorage)
    const queryOrderId = searchParams?.get("orderId");
    let existingOrderId: string | null = null;
    try {
      existingOrderId = sessionStorage.getItem("leadlens_last_order_id");
    } catch (e) {
      // Ignore storage error
    }
    if (queryOrderId) {
      setOrderId(queryOrderId);
    } else if (existingOrderId) {
      setOrderId(existingOrderId);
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
        // Ignore storage error
      }
    }
  }, [searchParams]);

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

  // Compose the summary string for selected plans matching reference screenshot
  const planSummaryString = React.useMemo(() => {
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
    <div className="flex flex-col min-h-screen bg-[#040814] text-white selection:bg-[#EF4444] selection:text-white">
      {/* ── Ambient Background Glows ── */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Central Ambient Glow */}
        <div className="absolute left-1/2 top-24 -translate-x-1/2 w-[900px] h-[500px] bg-gradient-to-b from-[#EF4444]/12 via-[#0066FF]/6 to-transparent rounded-full blur-[140px]" />
        {/* Bottom Ambient Glow */}
        <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[700px] h-[350px] bg-[#0066FF]/8 rounded-full blur-[130px]" />
      </div>

      {/* ── Top Header Bar with Centered 3-Step Progress ── */}
      <header className="relative w-full h-16 sm:h-[72px] z-30 flex items-center border-b border-white/[0.06] bg-[#050813]/70 backdrop-blur-md">
        <div className="max-w-7xl w-full mx-auto px-3.5 xs:px-4 sm:px-6 lg:px-8 flex items-center justify-between relative">
          {/* Left: Official LeadLens Logo */}
          <div className="flex items-center shrink-0">
            <LeadLensLogo
              href="/"
              height={32}
              width={148}
              imageClassName="h-7 sm:h-8 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </div>

          {/* Center: Stepper Progress (Cart -> Checkout -> Payment) */}
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center">
            {/* Step 1: Cart (Completed) */}
            <Link
              href="/cart"
              className="flex items-center gap-1.5 sm:gap-2 group transition-opacity hover:opacity-90 cursor-pointer"
            >
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#03291E] border border-[#00C278]/60 text-[#00E599] flex items-center justify-center shadow-[0_0_12px_rgba(0,194,120,0.25)]">
                <Check size={12} className="sm:hidden" strokeWidth={2.5} />
                <Check size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-xs sm:text-[13px] font-semibold text-slate-300 group-hover:text-white transition-colors">
                Cart
              </span>
            </Link>

            {/* Connecting Line 1 */}
            <div className="w-3 xs:w-6 sm:w-10 md:w-16 h-[1.5px] bg-[#00C278]/60 mx-1 xs:mx-1.5 sm:mx-3" />

            {/* Step 2: Checkout (Completed) */}
            <Link
              href="/checkout"
              className="flex items-center gap-1.5 sm:gap-2 group transition-opacity hover:opacity-90 cursor-pointer"
            >
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#03291E] border border-[#00C278]/60 text-[#00E599] flex items-center justify-center shadow-[0_0_12px_rgba(0,194,120,0.25)]">
                <Check size={12} className="sm:hidden" strokeWidth={2.5} />
                <Check size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-xs sm:text-[13px] font-semibold text-slate-300 group-hover:text-white transition-colors">
                Checkout
              </span>
            </Link>

            {/* Connecting Line 2 */}
            <div className="w-3 xs:w-6 sm:w-10 md:w-16 h-[1.5px] bg-slate-700/80 mx-1 xs:mx-1.5 sm:mx-3" />

            {/* Step 3: Payment (Active) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#0066FF] text-white flex items-center justify-center shadow-[0_0_15px_rgba(0,102,255,0.7)] ring-2 ring-[#0066FF]/40">
                <Check size={12} className="sm:hidden" strokeWidth={2.5} />
                <Check size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-xs sm:text-[13px] font-bold text-[#38BDF8]">
                Payment
              </span>
            </div>
          </div>

          {/* Right Spacer */}
          <div className="w-14 sm:w-20 hidden xs:block shrink-0" />
        </div>
      </header>

      {/* ── Main Payment Failed Content ── */}
      <main className="flex-1 max-w-[1024px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 md:py-12 lg:py-14 xl:py-10 z-10 relative flex flex-col justify-center items-center min-h-[calc(100vh-64px)] sm:min-h-[calc(100vh-72px)]">
        {/* ── 3D Podium Cross Graphic ── */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-44 sm:w-56 h-32 sm:h-40 mb-3 flex items-center justify-center select-none"
        >
          <Image
            src="/failed.png"
            alt="Payment Unsuccessful"
            width={240}
            height={165}
            priority
            className="w-full h-full object-contain drop-shadow-[0_15px_35px_rgba(239,68,68,0.35)]"
          />
        </motion.div>

        {/* ── Headline & Subtitle ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="text-center mb-6 sm:mb-8"
        >
          <h1 className="text-[28px] sm:text-[34px] lg:text-[36px] font-extrabold tracking-[-0.9px] leading-[36px] sm:leading-[42px]">
            <span className="text-white">Payment </span>
            <span className="text-[#EF4444]">Unsuccessful!</span>
          </h1>
          <p className="text-[#cbd5e1] text-[14px] sm:text-[16px] leading-[22px] sm:leading-[24px] mt-2">
            Your payment of{" "}
            <span className="font-semibold text-white">{displayTotal}</span> could not be
            processed.
          </p>
        </motion.div>

        {/* ── Stack of 3 Cards ── */}
        <div className="w-full space-y-6 sm:space-y-8">
          {/* ════════ CARD 1: Payment was not successful ════════ */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="backdrop-blur-[12px] bg-[rgba(7,21,43,0.8)] border border-[rgba(239,68,68,0.25)] rounded-[16px] p-5 sm:p-[21px] shadow-[0px_10px_30px_0px_rgba(2,12,27,0.6)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            {/* Left: CreditCard Icon + Text */}
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              <div className="size-[44px] sm:size-[48px] rounded-full bg-[rgba(239,68,68,0.12)] border border-[rgba(239,68,68,0.3)] flex items-center justify-center text-[#EF4444] shrink-0 shadow-inner">
                <CreditCard size={20} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] sm:text-[16px] font-bold text-white tracking-[-0.4px] leading-[22px] sm:leading-[24px]">
                  Payment was not successful
                </h3>
                <p className="text-[#cbd5e1] text-[13px] sm:text-[14px] leading-[19px] sm:leading-[20px] max-w-2xl mt-0.5">
                  The transaction could not be completed. This may be due to
                  insufficient balance, a bank decline, or a temporary network issue.
                </p>
              </div>
            </div>

            {/* Right: Reason: Payment Declined Pill */}
            <div className="inline-flex items-center gap-[6px] px-[15px] py-[7px] rounded-full bg-[rgba(239,68,68,0.1)] border border-[rgba(239,68,68,0.4)] text-[#F87171] text-[12px] font-medium tracking-wide shrink-0 shadow-[0_0_15px_rgba(239,68,68,0.15)] self-start sm:self-center select-none">
              <Clock size={14} className="text-[#F87171]" />
              <span>Reason: Payment Declined</span>
            </div>
          </motion.div>

          {/* ════════ SECTION 2: Progress Timeline (Matches Payment Success Layout) ════════ */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-[768px] w-full mx-auto py-2"
          >
            <div className="relative flex items-start justify-between w-full">
              {/* Connecting Line 1 (Green to Red gradient) */}
              <div className="absolute left-[18%] right-1/2 top-[18px] sm:top-[20px] h-[2px] bg-gradient-to-r from-[#00C278] to-[#EF4444] pointer-events-none" />

              {/* Connecting Line 2 (Dashed Slate) */}
              <div className="absolute left-1/2 right-[18%] top-[18px] sm:top-[20px] h-[2px] border-t-2 border-dashed border-[rgba(71,85,105,0.8)] pointer-events-none" />

              {/* Node 1: Payment Initiated */}
              <div className="flex flex-col items-center text-center flex-1 min-w-0 relative z-10 px-1">
                <div className="size-[36px] sm:size-[40px] rounded-full bg-[#051a24] border-2 border-[#00C278] text-[#00E599] flex items-center justify-center drop-shadow-[0px_0px_6px_rgba(0,194,120,0.4)]">
                  <Check size={18} strokeWidth={2.5} />
                </div>
                <h4 className="text-[12px] sm:text-[14px] font-bold text-white text-center pt-2.5 sm:pt-3 leading-[16px] sm:leading-[20px]">
                  Payment Initiated
                </h4>
                <p className="text-[#94a3b8] text-[10px] sm:text-[11px] text-center leading-[13px] sm:leading-[15px] pt-0.5 max-w-[150px]">
                  Your payment request was received
                </p>
              </div>

              {/* Node 2: Payment Failed */}
              <div className="flex flex-col items-center text-center flex-1 min-w-0 relative z-10 px-1">
                <div className="size-[36px] sm:size-[40px] rounded-full bg-[#220B11] border-2 border-[#EF4444] text-[#EF4444] flex items-center justify-center drop-shadow-[0px_0px_8px_rgba(239,68,68,0.5)]">
                  <X size={18} strokeWidth={2.5} />
                </div>
                <h4 className="text-[12px] sm:text-[14px] font-bold text-[#EF4444] text-center pt-2.5 sm:pt-3 leading-[16px] sm:leading-[20px]">
                  Payment Failed
                </h4>
                <p className="text-[#94a3b8] text-[10px] sm:text-[11px] text-center leading-[13px] sm:leading-[15px] pt-0.5 max-w-[150px]">
                  The transaction could not be completed
                </p>
              </div>

              {/* Node 3: Try Again */}
              <div className="flex flex-col items-center text-center flex-1 min-w-0 relative z-10 px-1 opacity-80">
                <div className="size-[36px] sm:size-[40px] rounded-full bg-[#071322] border-2 border-[#475569] text-[#94a3b8] flex items-center justify-center">
                  <Lock size={16} strokeWidth={2} />
                </div>
                <h4 className="text-[12px] sm:text-[14px] font-semibold text-[#cbd5e1] text-center pt-2.5 sm:pt-3 leading-[16px] sm:leading-[20px]">
                  Try Again
                </h4>
                <p className="text-[#94a3b8] text-[10px] sm:text-[11px] text-center leading-[13px] sm:leading-[15px] pt-0.5 max-w-[160px]">
                  Use a different payment method or retry
                </p>
              </div>
            </div>
          </motion.div>

          {/* ════════ CARD 3: Order Details Card ════════ */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="backdrop-blur-[4px] bg-[rgba(8,21,40,0.7)] border border-[rgba(51,65,85,0.5)] rounded-[16px] p-5 sm:p-[21px] w-full"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Left Title with Receipt Icon */}
              <div className="flex items-center gap-3 shrink-0 pb-3 md:pb-0 border-b md:border-b-0 border-[#1e293b] md:pr-8">
                <div className="size-[40px] rounded-[12px] bg-[rgba(23,37,84,0.6)] border border-[rgba(59,130,246,0.2)] flex items-center justify-center text-[#3b82f6] shrink-0">
                  <Receipt size={20} strokeWidth={2} />
                </div>
                <h4 className="text-[14px] font-bold text-white whitespace-nowrap">
                  Order Details
                </h4>
              </div>

              {/* 4 Details Columns */}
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

                {/* Column 2: Total Amount */}
                <div>
                  <span className="text-[11px] font-medium text-[#94a3b8] block leading-[16.5px]">
                    Total Amount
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
        </div>

        {/* ── 3 Action Buttons (Centered at Bottom) ── */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 pt-6 md:pt-8 w-full"
        >
          {/* Button 1: Retry Payment */}
          <Link
            href="/checkout"
            className="w-full sm:w-auto bg-[#2f80ed] hover:bg-[#2563eb] drop-shadow-[0px_4px_7px_rgba(47,128,237,0.4)] text-white text-[12px] sm:text-[13px] font-semibold px-6 py-2.5 rounded-[8px] flex items-center justify-center gap-2 transition-all group cursor-pointer text-center"
          >
            <RotateCcw
              size={15}
              strokeWidth={2.2}
              className="transition-transform group-hover:-rotate-45 duration-200"
            />
            <span>Retry Payment</span>
          </Link>

          {/* Button 2: Change Payment Method */}
          <Link
            href="/checkout"
            className="w-full sm:w-auto bg-[#0b1626] hover:bg-[#102038] border border-[rgba(51,65,85,0.8)] hover:border-slate-500 text-[#e2e8f0] hover:text-white text-[12px] sm:text-[13px] font-semibold px-6 py-2.5 rounded-[8px] flex items-center justify-center gap-2 transition-all group cursor-pointer text-center"
          >
            <CreditCard
              size={15}
              strokeWidth={2}
              className="text-[#94a3b8] group-hover:text-white transition-colors"
            />
            <span>Change Payment Method</span>
          </Link>

          {/* Button 3: Back to LeadLens */}
          <Link
            href="/"
            className="w-full sm:w-auto bg-[#0b1626] hover:bg-[#102038] border border-[rgba(51,65,85,0.8)] hover:border-slate-500 text-[#e2e8f0] hover:text-white text-[12px] sm:text-[13px] font-semibold px-6 py-2.5 rounded-[8px] flex items-center justify-center gap-2 transition-all group cursor-pointer text-center"
          >
            <Home
              size={15}
              strokeWidth={2}
              className="text-[#94a3b8] group-hover:text-white transition-colors"
            />
            <span>Back to LeadLens</span>
          </Link>
        </motion.div>
      </main>
    </div>
  );
}
