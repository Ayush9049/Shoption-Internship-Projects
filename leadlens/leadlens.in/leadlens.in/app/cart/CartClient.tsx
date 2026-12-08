"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCart, WhatsAppIcon } from "../lib/cart";
import LeadLensLogo from "../components/shared/LeadLensLogo";
import {
  ShoppingCart,
  ShoppingBag,
  CreditCard,
  Check,
  Phone,
  MessageSquare,
  MessageCircle,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Lock,
  Zap,
  RotateCcw,
  Info,
  Layers,
  Box,
  Mail,
  Video,
  Calendar,
  X,
} from "lucide-react";
import type { SelectedPlanItem } from "../lib/cart";

export default function CartClient() {
  const {
    isLoaded,
    selectedPlans: plans,
    isWhatsAppSelected,
    planSubtotal,
    gstTax,
    grandTotal,
    changeQuantity,
    switchBillingCycle,
    toggleWhatsApp,
    removeItem,
    clearCart,
  } = useCart();

  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [planToDiscard, setPlanToDiscard] = useState<SelectedPlanItem | null>(null);

  const handleQuantityChange = (id: string, delta: number) => {
    changeQuantity(id, delta);
  };

  const handleRemoveItem = (item: SelectedPlanItem) => {
    setPlanToDiscard(item);
  };

  const handleConfirmDiscard = () => {
    if (planToDiscard) {
      removeItem(planToDiscard.id);
      setPlanToDiscard(null);
    }
  };

  const handleClearCart = () => {
    clearCart();
    setShowClearConfirm(false);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#040814] text-white selection:bg-[#0066FF] selection:text-white">
      {/* ── Ambient Background Glows ── */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <div className="absolute left-1/2 top-10 -translate-x-1/2 w-[950px] h-[550px] bg-gradient-to-b from-[#0066FF]/12 via-[#00C2FF]/5 to-transparent rounded-full blur-[140px]" />
        <div className="absolute right-0 bottom-0 w-[550px] h-[450px] bg-[#00C2FF]/5 rounded-full blur-[130px]" />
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
            {/* Step 1: Cart (Active) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#0066FF] text-white flex items-center justify-center shadow-[0_0_15px_rgba(0,102,255,0.6)]">
                <ShoppingCart size={12} className="sm:hidden" strokeWidth={2.5} />
                <ShoppingCart size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-xs sm:text-[13px] font-semibold text-white">
                Cart
              </span>
            </div>

            {/* Connecting Line 1 */}
            <div className="w-3 xs:w-6 sm:w-10 md:w-16 h-[1px] bg-slate-700/80 mx-1 xs:mx-1.5 sm:mx-3" />

            {/* Step 2: Checkout (Upcoming) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border border-slate-700/80 bg-transparent flex items-center justify-center text-slate-400">
                <CreditCard size={11} className="sm:hidden" strokeWidth={2} />
                <CreditCard size={13} className="hidden sm:block" strokeWidth={2} />
              </div>
              <span className="text-xs sm:text-[13px] font-medium text-slate-400 hidden xs:inline">
                Checkout
              </span>
            </div>

            {/* Connecting Line 2 */}
            <div className="w-3 xs:w-6 sm:w-10 md:w-16 h-[1px] bg-slate-700/80 mx-1 xs:mx-1.5 sm:mx-3" />

            {/* Step 3: Payment (Upcoming) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border border-slate-700/80 bg-transparent flex items-center justify-center text-slate-400">
                <Check size={11} className="sm:hidden" strokeWidth={2.5} />
                <Check size={13} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-xs sm:text-[13px] font-medium text-slate-400 hidden xs:inline">
                Payment
              </span>
            </div>
          </div>

          {/* Right Spacer (Balances left logo so stepper is centered) */}
          <div className="w-14 sm:w-20 hidden xs:block shrink-0" />
        </div>
      </header>

      {/* ── Main Cart Page Content ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 z-10 relative">
        {/* Page Title & Subtitle + Clear Cart Action */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-white tracking-tight">
              Your Cart
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-normal mt-1 leading-relaxed">
              Review your selected plans, quantities and pricing before you proceed to checkout.
            </p>
          </div>

          {plans.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 hover:border-rose-500/40 bg-white/[0.02] hover:bg-rose-500/10 text-slate-400 hover:text-rose-300 text-xs font-medium transition-all duration-200 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Clear Cart</span>
              </button>
            </div>
          )}
        </div>

        {/* ── Two-Column Grid: Left (Items + Addons) & Right (Order Summary) ── */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 sm:gap-7 items-start">
          {/* ════════════════ LEFT COLUMN ════════════════ */}
          <div className="xl:col-span-8 flex flex-col gap-5 sm:gap-6">
            {/* ── Block A: Selected Plans Card ── */}
            <div className="rounded-2xl bg-[#061022]/90 border border-[#142646] p-4 sm:p-6 backdrop-blur-md shadow-xl">
              {/* Header row inside card */}
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.06] mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0E203E] border border-[#1D3E74] flex items-center justify-center text-[#38BDF8] shrink-0 shadow-inner">
                    <Layers size={15} strokeWidth={2} />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Selected Plans ({plans.length})
                  </h3>
                </div>

                {/* Right Column Headers (Hidden on small screens) */}
                <div className="hidden md:flex items-center gap-4 sm:gap-6 xl:gap-8 text-[11px] font-semibold text-slate-400">
                  <span className="w-24 text-center">Quantity</span>
                  <span className="w-20 text-right">Unit Price</span>
                  <span className="w-20 text-right">Total</span>
                  <span className="w-6 shrink-0" />
                </div>
              </div>

              {/* Items List */}
              {plans.length > 0 ? (
                <div className="divide-y divide-white/[0.05]">
                  {plans.map((item) => {
                    const Icon = item.icon;
                    const itemTotal = item.unitPrice * item.quantity;

                    return (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="py-4 first:pt-1 last:pb-1 flex flex-col md:flex-row md:items-center justify-between gap-3.5 md:gap-4"
                      >
                        {/* Left: Icon + Name + Badge + Description */}
                        <div className="flex items-start gap-3 sm:gap-3.5 min-w-0 flex-1">
                          <div
                            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${item.iconBg} border ${item.iconBorder} flex items-center justify-center shrink-0 mt-0.5 shadow-inner`}
                          >
                            <Icon
                              className={item.iconColor}
                              size={17}
                              strokeWidth={2}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                                {item.name}
                              </h4>
                              <span
                                className={`inline-block ${item.badgeBg} ${item.badgeText} border ${item.badgeBorder} text-[9.5px] font-semibold px-2 py-0.5 rounded-md`}
                              >
                                {item.badge}
                              </span>

                              {/* Interactive Billing Cycle Pill for each plan item */}
                              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#08152B] border border-[#182F54] text-[10.5px]">
                                <button
                                  type="button"
                                  onClick={() => switchBillingCycle(item.id, "monthly")}
                                  className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                                    item.billingCycle === "monthly"
                                      ? "bg-[#0066FF] text-white shadow-sm font-bold"
                                      : "text-slate-400 hover:text-white"
                                  }`}
                                >
                                  Monthly
                                </button>
                                <button
                                  type="button"
                                  onClick={() => switchBillingCycle(item.id, "yearly")}
                                  className={`px-2 py-0.5 rounded-md font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                                    item.billingCycle === "yearly"
                                      ? "bg-[#0066FF] text-white shadow-sm font-bold"
                                      : "text-slate-400 hover:text-white"
                                  }`}
                                >
                                  <span>Annual</span>
                                  <span className="text-[#34D399] text-[9px] font-bold">Save 20%</span>
                                </button>
                              </div>
                            </div>
                            <p className="text-xs text-slate-400 mt-1 leading-snug line-clamp-2">
                              {item.description}
                            </p>
                            {(item.planId === "whatsapp" || item.id.startsWith("whatsapp")) && (
                              <div className="mt-2 flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#03291E] border border-[#00C278]/30 text-[10px] font-medium text-[#00E599]">
                                  Text: ₹0.10/msg
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#03291E] border border-[#00C278]/30 text-[10px] font-medium text-[#00E599]">
                                  Media: ₹0.25/msg
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#03291E] border border-[#00C278]/30 text-[10px] font-medium text-[#00E599]">
                                  Carousel: ₹0.50/msg
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right: Stepper + Unit Price + Total + Delete Button */}
                        <div className="flex items-center justify-between md:justify-end gap-2.5 sm:gap-4 md:gap-6 xl:gap-8 pt-3 md:pt-0 border-t md:border-t-0 border-white/[0.06] shrink-0">
                          {/* Stepper Counter */}
                          <div className={`flex items-center gap-1 sm:gap-1.5 ${
                            item.planId === "whatsapp" || item.id.startsWith("whatsapp")
                              ? "bg-[#051C15] border border-[#0F4A37]"
                              : "bg-[#091528] border border-[#182F54]"
                          } rounded-lg px-2 py-1 shadow-inner shrink-0 w-24 justify-between`}>
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(item.id, -1)}
                              disabled={item.quantity <= 1}
                              aria-label={`Decrease ${item.name} quantity`}
                              className="w-5 h-5 rounded flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 active:scale-90 disabled:opacity-30 disabled:hover:bg-transparent disabled:active:scale-100 text-sm font-bold transition-all cursor-pointer select-none"
                            >
                              –
                            </button>
                            <span className="w-6 text-center text-xs font-bold text-white tabular-nums select-none">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(item.id, 1)}
                              aria-label={`Increase ${item.name} quantity`}
                              className="w-5 h-5 rounded flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 active:scale-90 text-sm font-bold transition-all cursor-pointer select-none"
                            >
                              +
                            </button>
                          </div>

                          {/* Unit Price */}
                          <div className="w-20 text-right shrink-0">
                            <span className="md:hidden text-[9.5px] uppercase tracking-wider text-slate-400 block font-medium">
                              Unit
                            </span>
                            <span className="text-xs sm:text-[13px] font-semibold text-slate-300 whitespace-nowrap">
                              ₹{item.unitPrice.toLocaleString("en-IN")}
                            </span>
                            <span className="text-[10px] text-slate-500 block leading-tight">
                              /month
                            </span>
                          </div>

                          {/* Item Total */}
                          <div className="w-20 text-right shrink-0">
                            <span className="md:hidden text-[9.5px] uppercase tracking-wider text-slate-400 block font-medium">
                              Total
                            </span>
                            <span className="text-xs sm:text-sm font-extrabold text-white whitespace-nowrap">
                              ₹{itemTotal.toLocaleString("en-IN")}
                            </span>
                          </div>

                          {/* Delete Item Button */}
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item)}
                            aria-label={`Remove ${item.name} from cart`}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 mx-auto mb-3">
                    <ShoppingCart size={20} />
                  </div>
                  <h4 className="text-sm font-semibold text-white">
                    Your cart is empty
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                    You have no active plans in your cart. Add one or more plans to continue.
                  </p>
                  <Link
                    href="/choose-plan"
                    className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs font-semibold shadow-md transition-all"
                  >
                    <span>Browse Plans</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            {/* ── Add More Plans Card ── */}
            <div className="rounded-2xl bg-[#061022]/90 border border-[#142646] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 backdrop-blur-md">
              <div className="flex items-center gap-3 sm:gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-[#09162A] border border-[#18315B] flex items-center justify-center text-slate-300 shrink-0 shadow-inner">
                  <Plus size={16} strokeWidth={2.5} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white tracking-tight">
                    Add More Plans
                  </h4>
                  <p className="text-xs text-slate-400">
                    You can add additional plans to your cart.
                  </p>
                </div>
              </div>

              <Link
                href="/choose-plan"
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-[#0A1628] hover:bg-[#0F203C] border border-[#193258] hover:border-[#38BDF8]/40 text-slate-200 hover:text-white text-xs font-semibold transition-all flex items-center justify-center gap-1.5 group cursor-pointer whitespace-nowrap"
              >
                <span>Browse Plans</span>
                <ArrowRight
                  size={13}
                  className="transition-transform group-hover:translate-x-0.5 duration-200 text-slate-400 group-hover:text-white"
                />
              </Link>
            </div>
          </div>

          {/* ════════════════ RIGHT COLUMN: Order Summary ════════════════ */}
          <div className="xl:col-span-4 xl:sticky xl:top-24">
            <div className="rounded-2xl bg-[#080E1C] border border-[#14233D] p-4 sm:p-5 shadow-xl">
              {/* Header: Cart Icon + Title + Subtitle */}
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
                {plans.length > 0 ? (
                  plans.map((item) => {
                    const isWhatsApp = item.id === "whatsapp" || item.isUsageBased;
                    const itemTotal = item.unitPrice * item.quantity;

                    return (
                      <div key={item.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                          {/* Left: Icon + Plan Name (+ Usage Based badge on left if WhatsApp) + Rate */}
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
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

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs sm:text-[13px] font-bold text-white tracking-tight truncate">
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
                                  <span className="px-1.5 py-0.2 rounded-full bg-[#052E22] border border-[#10B981]/30 text-[#34D399] text-[9.5px] font-semibold shrink-0">
                                    +Usage
                                  </span>
                                )}
                              </div>
                              <p className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                                ₹{item.unitPrice.toLocaleString("en-IN")} /month
                              </p>
                            </div>
                          </div>

                          {/* Right: Quantity (on right) & Price */}
                          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                            <span className="text-[11px] sm:text-xs text-slate-400 whitespace-nowrap">
                              × {item.quantity} {isWhatsApp ? (item.quantity === 1 ? "plan" : "plans") : "users"}
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-white min-w-[55px] sm:min-w-[60px] text-right whitespace-nowrap">
                              ₹{itemTotal.toLocaleString("en-IN")}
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
              <Link
                href="/checkout"
                className="mt-3 w-full py-3 sm:py-3.5 rounded-xl bg-[#0066FF] hover:bg-[#0055EE] text-white font-bold text-xs sm:text-sm shadow-[0_4px_20px_rgba(0,102,255,0.35)] hover:shadow-[0_6px_25px_rgba(0,102,255,0.5)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer text-center"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight
                  size={16}
                  strokeWidth={2}
                  className="transition-transform group-hover:translate-x-1 duration-200"
                />
              </Link>

              {/* Bottom Secure & Encrypted Checkout Trust Line */}
              <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <Lock size={12} className="text-slate-400" strokeWidth={1.8} />
                <span>Secure and encrypted checkout.</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── Discard / Remove Single Plan Confirmation Modal (1:1 with Figma 539-597) ── */}
      <AnimatePresence>
        {planToDiscard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPlanToDiscard(null)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-[430px] rounded-2xl bg-[#0b121e] border border-[#1d2a3d] p-6 sm:p-7 shadow-2xl z-10"
            >
              {/* Close Button Top-Right */}
              <button
                type="button"
                onClick={() => setPlanToDiscard(null)}
                aria-label="Close modal"
                className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors p-1 cursor-pointer"
              >
                <X size={17} />
              </button>

              {/* Top Red Trash Icon */}
              <div className="w-12 h-12 rounded-2xl bg-[#261214] border border-[#3e1b1e] flex items-center justify-center text-[#ef4444] mx-auto shadow-inner">
                <Trash2 size={22} className="stroke-[2.2]" />
              </div>

              {/* Title */}
              <h3 className="text-lg sm:text-[19px] font-bold text-white text-center mt-3.5 tracking-tight">
                Remove Plan from Cart?
              </h3>

              {/* Subtitle */}
              <p className="text-xs sm:text-[13px] text-[#94a3b8] text-center mt-1.5 leading-relaxed px-2">
                Are you sure you want to remove the {planToDiscard.name} plan (
                {planToDiscard.isUsageBased || planToDiscard.id === "whatsapp" || planToDiscard.planId === "whatsapp"
                  ? `${planToDiscard.quantity} ${planToDiscard.quantity === 1 ? "plan" : "plans"}`
                  : `${planToDiscard.quantity} users`}
                ) from your cart?
              </p>

              {/* Plan Preview Card */}
              <div className="rounded-xl bg-[#060c16] border border-[#162438] p-3.5 my-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl ${planToDiscard.iconBg} border ${planToDiscard.iconBorder} flex items-center justify-center shrink-0 shadow-inner`}
                  >
                    <planToDiscard.icon
                      className={planToDiscard.iconColor}
                      size={18}
                      strokeWidth={2}
                    />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white tracking-tight">
                        {planToDiscard.name}
                      </span>
                      <span className="text-[9.5px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#152336] text-[#94a3b8] border border-[#20344d]">
                        {planToDiscard.badge}
                      </span>
                    </div>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      {planToDiscard.isUsageBased || planToDiscard.id === "whatsapp" || planToDiscard.planId === "whatsapp"
                        ? `${planToDiscard.quantity} ${planToDiscard.quantity === 1 ? "plan" : "plans"} • ₹${planToDiscard.unitPrice.toLocaleString("en-IN")}/month`
                        : `${planToDiscard.quantity} users • ₹${planToDiscard.unitPrice.toLocaleString("en-IN")} /user/month`}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-sm sm:text-base font-extrabold text-white block tracking-tight">
                    ₹{(planToDiscard.unitPrice * planToDiscard.quantity).toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] text-slate-500 block leading-tight">
                    {planToDiscard.billingCycle === "yearly" ? "/year" : "/month"}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPlanToDiscard(null)}
                  className="flex-1 py-2.5 sm:py-3 rounded-xl border border-[#1b2b44] bg-[#070e1c] hover:bg-[#0c182e] text-slate-200 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDiscard}
                  className="flex-1 py-2.5 sm:py-3 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs sm:text-sm font-semibold shadow-[0_4px_16px_rgba(220,38,38,0.4)] transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <Trash2 size={15} />
                  <span>Remove Plan</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Clear Cart Confirmation Modal ── */}
      <AnimatePresence>
        {showClearConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowClearConfirm(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-sm rounded-2xl bg-[#071124] border border-[#182F54] p-6 shadow-2xl z-10 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto mb-4">
                <Trash2 size={20} />
              </div>

              <h3 className="text-base font-bold text-white mb-1.5">
                Clear all items?
              </h3>
              <p className="text-xs text-slate-400 mb-5 leading-relaxed">
                This will remove all selected plans and add-ons from your cart.
              </p>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 text-xs font-medium transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClearCart}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md transition-all"
                >
                  Yes, Clear
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
