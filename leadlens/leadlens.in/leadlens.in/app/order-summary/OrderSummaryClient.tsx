"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useCart, WhatsAppIcon } from "../lib/cart";
import {
  ShoppingCart,
  ShieldCheck,
  Info,
  ArrowRight,
  Lock,
  Phone,
  MessageCircle,
  Calendar,
  Mail,
  Image as ImageIcon,
  Video,
} from "lucide-react";

export default function OrderSummaryClient() {
  const router = useRouter();
  const { selectedPlans, planSubtotal, gstTax, grandTotal } = useCart();

  return (
    <div className="flex flex-col min-h-screen bg-[#040814] text-white selection:bg-[#0066FF] selection:text-white">
      {/* ── Ambient Background Glows ── */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <div className="absolute left-1/2 top-10 -translate-x-1/2 w-[950px] h-[550px] bg-gradient-to-b from-[#0066FF]/12 via-[#00C2FF]/5 to-transparent rounded-full blur-[140px]" />
        <div className="absolute right-0 bottom-0 w-[550px] h-[450px] bg-[#00C2FF]/5 rounded-full blur-[130px]" />
      </div>

      {/* ── Top Header Bar ── */}
      <header className="relative w-full h-16 sm:h-[72px] z-30 flex items-center border-b border-white/[0.06] bg-[#050813]/70 backdrop-blur-md">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <Link
            href="/"
            className="text-lg sm:text-xl font-bold tracking-tight text-white hover:opacity-90 transition-opacity"
          >
            LeadLens
          </Link>

          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <Link
              href="/cart"
              className="text-slate-400 hover:text-white transition-colors"
            >
              Cart
            </Link>
            <span className="text-slate-600">/</span>
            <Link
              href="/checkout"
              className="text-slate-400 hover:text-white transition-colors"
            >
              Checkout
            </Link>
          </div>
        </div>
      </header>

      {/* ── Main Section: Centered Order Summary Card ── */}
      <main className="relative z-10 flex-1 flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-[400px]"
        >
          <div className="rounded-2xl bg-[#080E1C] border border-[#14233D] p-4 sm:p-5 shadow-xl">
            {/* Header: Shopping Bag Icon + Title + Subtitle */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-full bg-[#112340] border border-[#1A3660] flex items-center justify-center text-[#38BDF8] shrink-0 shadow-inner">
                <ShoppingCart size={17} strokeWidth={2} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Order Summary
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Review your selected plans and billing details.
                </p>
              </div>
            </div>

            {/* Itemized Plans Breakdown */}
            <div className="space-y-2.5 mb-3.5">
              {selectedPlans.length > 0 ? (
                selectedPlans.map((item) => {
                  const isWhatsApp = item.id === "whatsapp" || item.isUsageBased;

                  return (
                    <div key={item.id} className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        {/* Left: Icon + Plan Name (+ Usage Based badge on left if WhatsApp) + Rate */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.planId === "connect" || item.id.startsWith("connect") ? (
                            <div className="w-8 h-8 rounded-lg bg-[#0066FF] flex items-center justify-center text-white shrink-0 shadow-[0_0_12px_rgba(0,102,255,0.35)]">
                              <Phone size={15} className="fill-white text-white" />
                            </div>
                          ) : item.planId === "insight" || item.id.startsWith("insight") ? (
                            <div className="w-8 h-8 rounded-lg bg-[#00C278] border border-[#26334D] flex items-center justify-center text-white shrink-0 shadow-[0_0_12px_rgba(0,194,120,0.25)]">
                              <MessageCircle size={16} className="text-white" strokeWidth={2} />
                            </div>
                          ) : isWhatsApp ? (
                            <div className="w-8 h-8 rounded-lg bg-[#22C55E] flex items-center justify-center text-white shrink-0 shadow-[0_0_12px_rgba(34,197,94,0.3)]">
                              <WhatsAppIcon size={16} className="text-white fill-white" />
                            </div>
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-[#0F2347] border border-[#1D4ED8]/50 flex items-center justify-center text-[#60A5FA] shrink-0">
                              <Calendar size={15} />
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs sm:text-[13px] font-bold text-white tracking-tight">
                                {item.name}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                                  item.billingCycle === "yearly"
                                    ? "bg-[#0E2820] text-[#34D399] border-[#1B563E]"
                                    : "bg-[#0E203C] text-[#60A5FA] border-[#1D3E74]"
                                }`}
                              >
                                {item.billingCycle === "yearly" ? "Annual" : "Monthly"}
                              </span>
                              {isWhatsApp && (
                                <span className="px-1.5 py-0.2 rounded-full bg-[#052E22] border border-[#10B981]/30 text-[#34D399] text-[9.5px] font-semibold">
                                  +Usage
                                </span>
                              )}
                            </div>
                            <p className="text-[10.5px] text-slate-400 mt-0.5">
                              ₹{item.unitPrice.toLocaleString("en-IN")} /month
                            </p>
                          </div>
                        </div>

                        {/* Right: Quantity (on right) & Price */}
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-[11px] sm:text-xs text-slate-400">
                            × {item.quantity} {isWhatsApp ? (item.quantity === 1 ? "plan" : "plans") : "users"}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-white min-w-[60px] text-right">
                            ₹{item.total.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-500 italic">
                  No active plans selected.
                </p>
              )}
            </div>

            {/* Financial Breakdown */}
            <div className="pt-1.5 space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-normal">Plan Subtotal</span>
                <span className="text-white font-bold tracking-tight">
                  ₹{planSubtotal.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-slate-300 font-normal">
                  <span>Taxes (18% GST)</span>
                  <Info size={13} className="text-slate-400" />
                </div>
                <span className="text-white font-bold tracking-tight">
                  ₹{gstTax.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Total (Monthly) Banner */}
            <div className="mt-3.5 rounded-xl bg-[#070F1E] border border-[#0066FF] p-3 sm:p-3.5 flex items-center justify-between shadow-[0_0_15px_rgba(0,102,255,0.2)]">
              <span className="text-xs sm:text-sm font-semibold text-white">
                Total (Monthly)
              </span>
              <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                ₹{grandTotal.toLocaleString("en-IN")}
              </span>
            </div>

            {/* About WhatsApp Plan Card */}
            <div className="mt-2.5 rounded-xl bg-[#070F1E] border border-[#14233C] p-3 sm:p-3.5">
              <div className="flex items-start gap-2.5">
                <div className="w-4 h-4 rounded-full border border-[#00C2FF] flex items-center justify-center shrink-0 mt-0.5 text-[#00C2FF]">
                  <Info size={11} strokeWidth={2.5} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white tracking-tight">
                    About WhatsApp Plan
                  </h4>
                  <p className="text-[10.5px] text-slate-400 mt-0.5 leading-relaxed">
                    Charges are usage-based, billed separately as per the message rates: ₹0.10 (Text), ₹0.25 (Media), ₹0.50 (Carousel).
                  </p>
                </div>
              </div>
            </div>

            {/* Primary CTA Button: Proceed to Checkout */}
            <button
              type="button"
              onClick={() => router.push("/checkout")}
              className="mt-3 w-full py-3 sm:py-3.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white font-bold text-xs sm:text-sm shadow-[0_4px_20px_rgba(0,102,255,0.35)] hover:shadow-[0_6px_25px_rgba(0,102,255,0.5)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer text-center"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight
                size={16}
                strokeWidth={2}
                className="transition-transform group-hover:translate-x-1 duration-200"
              />
            </button>

            {/* Bottom Secure & Encrypted Checkout Trust Line */}
            <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <Lock size={12} className="text-slate-400" strokeWidth={1.8} />
              <span>Secure and encrypted checkout.</span>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

