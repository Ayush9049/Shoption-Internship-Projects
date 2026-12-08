"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useCart, WhatsAppIcon } from "../lib/cart";
import { useBillingProfile } from "../lib/user";
import { recordPurchaseFromCart } from "../lib/subscriptions";
import LeadLensLogo from "../components/shared/LeadLensLogo";
import {
  ShoppingCart,
  CreditCard,
  Check,
  FileText,
  ShieldCheck,
  Info,
  ArrowRight,
  Landmark,
  QrCode,
  Lock,
  Phone,
  MessageSquare,
  MessageCircle,
  Calendar,
  RotateCcw,
  CheckCircle2,
  ChevronDown,
  Tag,
  Percent,
} from "lucide-react";

type PaymentMethodId = "card" | "upi" | "netbanking";

const INDIAN_STATES = [
  "Karnataka",
  "Maharashtra",
  "Delhi",
  "Gujarat",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Haryana",
  "West Bengal",
  "Rajasthan",
  "Kerala",
  "Madhya Pradesh",
  "Punjab",
  "Andhra Pradesh",
  "Bihar",
  "Goa",
  "Other",
];

export default function CheckoutClient() {
  const router = useRouter();
  const {
    selectedPlans,
    isWhatsAppSelected,
    isYearly,
    planSubtotal,
    gstTax,
    grandTotal: initialGrandTotal,
  } = useCart();

  // =========================================================================
  // BACKEND ROUTE NEEDED: GET /api/user/billing-profile
  // Description: Fetches the authenticated user's organization profile & default billing address.
  // Response schema: { billingName: string, gstin?: string, billingEmail: string, billingPhone: string, billingAddress: string, state?: string, city?: string, pincode?: string }
  // =========================================================================
  const {
    user,
    billingData: initialBillingData,
    updateBillingData: syncBillingData,
    isAutofilled,
    isLoaded,
  } = useBillingProfile();

  // Local editable billing form state matching Figma design
  const [billingForm, setBillingForm] = useState({
    billingName: "",
    gstin: "",
    billingEmail: "",
    billingPhone: "",
    billingAddress: "",
    state: "Karnataka",
    city: "Bengaluru",
    pincode: "560038",
  });

  // Populate billingForm once user profile is loaded from storage/DB
  useEffect(() => {
    if (initialBillingData) {
      setBillingForm((prev) => ({
        ...prev,
        billingName: initialBillingData.billingName || "LeadLens",
        gstin: initialBillingData.gstin || "",
        billingEmail: initialBillingData.billingEmail || "billing@leadlens.in",
        billingPhone: initialBillingData.billingPhone || "9876543210",
        billingAddress: initialBillingData.billingAddress || "402, High-Tech Towers, Indiranagar 100ft Road",
        state: prev.state || "Karnataka",
        city: prev.city || "Bengaluru",
        pincode: prev.pincode || "560038",
      }));
    }
  }, [initialBillingData]);

  // Selected Payment Method State
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>("card");

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/subscriptions/autopay
  // Description: Sets recurring mandate preference for customer subscription renewals.
  // Request payload: { customerId: string, enableAutoPay: boolean, paymentMethodId: string }
  // =========================================================================
  const [autoPayEnabled, setAutoPayEnabled] = useState(true);

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/coupons/validate
  // Description: Validates entered coupon code against active promotional rules and customer eligibility.
  // Request payload: { code: string, subtotal: number, planIds: string[] }
  // Response schema: { valid: boolean, code: string, discountType: "percentage"|"fixed", discountValue: number, maxDiscount: number, discountAmount: number, message: string }
  // =========================================================================
  const [couponCode, setCouponCode] = useState("LEAD20");
  const [isCouponApplied, setIsCouponApplied] = useState(true);
  const [couponError, setCouponError] = useState("");

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/referrals/validate
  // Description: Verifies affiliate / referral code and calculates partner discount credits.
  // Request payload: { referralCode: string, customerId?: string }
  // Response schema: { valid: boolean, code: string, discountAmount: number, message: string }
  // =========================================================================
  const [referralCode, setReferralCode] = useState("REF123");
  const [isReferralApplied, setIsReferralApplied] = useState(true);
  const [referralError, setReferralError] = useState("");

  // Processing & Confirmation State
  const [isProcessing, setIsProcessing] = useState(false);

  // Handle Form input changes
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setBillingForm((prev) => ({ ...prev, [name]: value }));
    syncBillingData({ [name]: value });
  };

  // Discount & Final Calculations matching exact Figma screenshot math
  const effectiveSubtotal = planSubtotal || 14985;

  // Coupon: 20% discount capped at ₹3,000
  const couponDiscount = isCouponApplied
    ? Math.min(Math.round(effectiveSubtotal * 0.2), 3000)
    : 0;

  // Referral: flat ₹500 discount
  const referralDiscount = isReferralApplied ? 500 : 0;

  const totalDiscount = couponDiscount + referralDiscount;
  const taxableAmount = Math.max(0, effectiveSubtotal - totalDiscount);

  // 18% GST calculated on discounted taxable amount
  const calculatedGst = Math.round(taxableAmount * 0.18);
  const finalPayable = taxableAmount + calculatedGst;

  const handleApplyCoupon = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!couponCode.trim()) return;
    // Client simulation of POST /api/coupons/validate
    if (couponCode.trim().toUpperCase() === "LEAD20") {
      setIsCouponApplied(true);
      setCouponError("");
    } else {
      setCouponError("Invalid or expired coupon code.");
    }
  };

  const handleRemoveCoupon = () => {
    setIsCouponApplied(false);
    setCouponError("");
  };

  const handleApplyReferral = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!referralCode.trim()) return;
    // Client simulation of POST /api/referrals/validate
    if (referralCode.trim().toUpperCase() === "REF123") {
      setIsReferralApplied(true);
      setReferralError("");
    } else {
      setReferralError("Invalid referral code.");
    }
  };

  const handleRemoveReferral = () => {
    setIsReferralApplied(false);
    setReferralError("");
  };

  // =========================================================================
  // BACKEND ROUTE NEEDED: POST /api/checkout/process
  // Description: Finalizes invoice, creates transaction order with payment gateway (Razorpay/Cashfree), and saves purchase record.
  // Request payload: {
  //   orderId: string,
  //   selectedPlans: Array<{ id: string, planId: string, quantity: number, unitPrice: number, total: number }>,
  //   billingDetails: { name: string, email: string, phone: string, address: string, state: string, city: string, pincode: string, gstin?: string },
  //   discounts: { couponCode?: string, couponAmount: number, referralCode?: string, referralAmount: number },
  //   financials: { subtotal: number, discountTotal: number, gstTax: number, totalPayable: number },
  //   paymentMethod: "card" | "upi" | "netbanking",
  //   autoPay: boolean
  // }
  // Response schema: { success: boolean, orderId: string, redirectUrl?: string, clientSecret?: string }
  // =========================================================================
  const handleProceedPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const orderId = `LL-ORD-${dateStr}-${randomSuffix}`;

    try {
      sessionStorage.setItem("leadlens_last_order_id", orderId);
      sessionStorage.setItem("leadlens_last_order_amount", String(finalPayable));

      let currentUser: any = null;
      if (typeof window !== "undefined") {
        try {
          const rawUser = localStorage.getItem("leadlens_user");
          if (rawUser) currentUser = JSON.parse(rawUser);
        } catch (_e) {}
      }

      const effectiveOrgName =
        billingForm.billingName || currentUser?.organization?.name || currentUser?.fullName || "Organization";
      const effectiveContact =
        currentUser?.fullName || billingForm.billingName || "Super Admin";
      const effectiveEmail =
        billingForm.billingEmail || currentUser?.email || "billing@leadlens.in";
      const effectivePhone =
        billingForm.billingPhone || currentUser?.phone || "9876543210";
      const effectiveGstin =
        billingForm.gstin || currentUser?.organization?.gstin || undefined;

      // Submit checkout order to backend endpoint POST /public/checkout
      const itemsPayload =
        selectedPlans && selectedPlans.length > 0
          ? selectedPlans.map((p) => {
              const baseId = p.planId || (p.id.includes("_") ? p.id.split("_")[0] : p.id);
              const pId = baseId === "connect" ? 1 : baseId === "insight" ? 2 : baseId === "intelligence" ? 3 : 1;
              return { plan_id: pId, quantity: Math.max(1, p.quantity) };
            })
          : [{ plan_id: 1, quantity: 10 }];

      const checkoutPayload = {
        cart_token: typeof window !== "undefined" ? sessionStorage.getItem("leadlens_cart_token") : null,
        org_name: effectiveOrgName,
        legal_name: effectiveOrgName,
        gst_number: effectiveGstin,
        contact_name: effectiveContact,
        email: effectiveEmail,
        phone: effectivePhone,
        address_line_1: billingForm.billingAddress || currentUser?.organization?.address || "402 High-Tech Towers",
        city: billingForm.city || currentUser?.organization?.city || "Bengaluru",
        state: billingForm.state || currentUser?.organization?.state || "Karnataka",
        pincode: billingForm.pincode || currentUser?.organization?.pincode || "560038",
        country: "India",
        billing_cycle: isYearly ? "yearly" : "monthly",
        payment_method: selectedMethod,
        enable_autopay: autoPayEnabled,
        amount: finalPayable,
        items: itemsPayload,
      };

      const res = await fetch("/api/public/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(checkoutPayload),
      });

      let checkoutData: any = null;
      if (res.ok) {
        checkoutData = await res.json();
        if (checkoutData.invoice_no) {
          sessionStorage.setItem("leadlens_last_invoice_no", checkoutData.invoice_no);
        }
      }

      // Check whether this organization has already been verified
      const isAlreadyVerified = Boolean(
        checkoutData?.is_verified === true ||
        checkoutData?.verification_status === "verified" ||
        currentUser?.organization?.is_verified === true ||
        currentUser?.organization?.verification_status === "verified" ||
        (typeof window !== "undefined" && localStorage.getItem("leadlens_organization_verified") === "true")
      );

      // ONLY notify Owner Portal for FIRST-TIME UNVERIFIED purchases!
      // Once verified, subsequent purchases do NOT need approval.
      if (!isAlreadyVerified) {
        const planDescriptions =
          selectedPlans && selectedPlans.length > 0
            ? selectedPlans.map((p) => `${p.name} (${p.quantity} seats)`).join(", ")
            : "Connect Plan (10 seats)";

        const purchaseEvent = {
          id: String((checkoutData && (checkoutData.organization_id || checkoutData.org_code)) || currentUser?.organization?.id || orderId),
          organization_id: checkoutData?.organization_id,
          org_code: checkoutData?.org_code,
          companyName: effectiveOrgName,
          contactPerson: effectiveContact,
          businessEmail: effectiveEmail,
          phone: effectivePhone,
          gstin: effectiveGstin || "",
          plans: planDescriptions,
          amount: finalPayable,
          invoice_no: checkoutData?.invoice_no || `INV-${dateStr}-${randomSuffix}`,
          time: new Date().toISOString(),
        };

        if (typeof window !== "undefined") {
          localStorage.setItem("leadlens_new_purchase_event", JSON.stringify(purchaseEvent));
          try {
            const bc = new BroadcastChannel("leadlens_purchases");
            bc.postMessage(purchaseEvent);
            bc.close();
          } catch (_bcErr) {}
        }
      }

      if (selectedPlans && selectedPlans.length > 0) {
        recordPurchaseFromCart(selectedPlans, isYearly, orderId, isAlreadyVerified);
      }
    } catch (err) {
      // Storage safe ignore
    }

    setTimeout(() => {
      setIsProcessing(false);
      router.push(`/payment-success?amount=${finalPayable}&orderId=${orderId}`);
    }, 1200);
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
          <div className="flex items-center shrink-0">
            <LeadLensLogo
              href="/"
              height={32}
              width={148}
              imageClassName="h-7 sm:h-8 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </div>

          {/* Center: Stepper Progress (Cart [Completed] -> Checkout [Active] -> Payment) */}
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center">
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

            <div className="w-3 xs:w-6 sm:w-10 md:w-16 h-[1.5px] bg-[#00C278]/60 mx-1 xs:mx-1.5 sm:mx-3" />

            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#0066FF] text-white flex items-center justify-center shadow-[0_0_15px_rgba(0,102,255,0.7)] ring-2 ring-[#0066FF]/40">
                <CreditCard size={12} className="sm:hidden" strokeWidth={2.5} />
                <CreditCard size={14} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-xs sm:text-[13px] font-bold text-white">
                Checkout
              </span>
            </div>

            <div className="w-3 xs:w-6 sm:w-10 md:w-16 h-[1px] bg-slate-700/80 mx-1 xs:mx-1.5 sm:mx-3" />

            <div className="flex items-center gap-1.5 sm:gap-2 opacity-50">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border border-slate-700/80 bg-transparent flex items-center justify-center text-slate-400">
                <Check size={11} className="sm:hidden" strokeWidth={2.5} />
                <Check size={13} className="hidden sm:block" strokeWidth={2.5} />
              </div>
              <span className="text-xs sm:text-[13px] font-medium text-slate-400 hidden xs:inline">
                Payment
              </span>
            </div>
          </div>

          <div className="w-14 sm:w-20 hidden xs:block shrink-0" />
        </div>
      </header>

      {/* ── Main Checkout Content ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 z-10 relative">
        <div className="mb-7">
          <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-white tracking-tight">
            Checkout
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-normal mt-1 leading-relaxed">
            Add your billing details, choose a payment method, and complete your subscription.
          </p>
        </div>

        {/* ── Grid: Left Column (Billing, Payment, AutoPay) + Right Column (Order Summary & Discounts) ── */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 sm:gap-7 items-start">
          {/* ════════════════ LEFT COLUMN ════════════════ */}
          <div className="xl:col-span-8 flex flex-col gap-5 sm:gap-6">
            {/* ── Card 1: Billing Information (1:1 with Figma) ── */}
            <div className="rounded-2xl bg-[#061022]/90 border border-[#142646] p-5 sm:p-6 backdrop-blur-md shadow-xl">
              <div className="flex items-center gap-3 pb-4 border-b border-white/[0.06] mb-5">
                <div className="w-8 h-8 rounded-lg bg-[#0E203E] border border-[#1D3E74] flex items-center justify-center text-[#38BDF8] shrink-0">
                  <FileText size={16} strokeWidth={2} />
                </div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Billing Information
                </h3>
              </div>

              {/* Form Fields: Grid matching screenshot */}
              <div className="space-y-4">
                {/* Row 1: Org Name + GSTIN */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Organization / Billing Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      name="billingName"
                      value={billingForm.billingName}
                      onChange={handleInputChange}
                      required
                      placeholder="LeadLens"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white placeholder-slate-600 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      GSTIN
                    </label>
                    <input
                      type="text"
                      name="gstin"
                      value={billingForm.gstin}
                      onChange={handleInputChange}
                      placeholder="Enter GSTIN (optional)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white placeholder-slate-600 uppercase tracking-wider font-mono transition-all"
                    />
                  </div>
                </div>

                {/* Row 2: Billing Email + Billing Mobile Number */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Billing Email <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="email"
                      name="billingEmail"
                      value={billingForm.billingEmail}
                      onChange={handleInputChange}
                      required
                      placeholder="billing@leadlens.in"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white placeholder-slate-600 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Billing Mobile Number <span className="text-rose-400">*</span>
                    </label>
                    <div className="flex rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus-within:border-[#0066FF] focus-within:ring-1 focus-within:ring-[#0066FF]/50 transition-all overflow-hidden">
                      <div className="flex items-center gap-1.5 px-3 bg-white/[0.03] border-r border-[#142646] text-xs font-medium text-slate-300 shrink-0 select-none">
                        <span className="text-sm">🇮🇳</span>
                        <span>+91</span>
                      </div>
                      <input
                        type="tel"
                        name="billingPhone"
                        value={billingForm.billingPhone}
                        onChange={handleInputChange}
                        required
                        placeholder="9876543210"
                        className="w-full px-3 py-2.5 bg-transparent text-xs sm:text-sm text-white placeholder-slate-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Row 3: Billing Address */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Billing Address <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    name="billingAddress"
                    value={billingForm.billingAddress}
                    onChange={handleInputChange}
                    required
                    placeholder="402, High-Tech Towers, Indiranagar 100ft Road"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white placeholder-slate-600 transition-all"
                  />
                </div>

                {/* Row 4: State + City + PIN Code */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* State Select */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      State <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <select
                        name="state"
                        value={billingForm.state}
                        onChange={handleInputChange}
                        className="w-full px-3.5 py-2.5 pr-8 rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white appearance-none cursor-pointer transition-all"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st} className="bg-[#040A18] text-white">
                            {st}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={14}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                    </div>
                  </div>

                  {/* City Select/Input */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      City <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      name="city"
                      value={billingForm.city}
                      onChange={handleInputChange}
                      placeholder="Bengaluru"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white placeholder-slate-600 transition-all"
                    />
                  </div>

                  {/* PIN Code */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      PIN Code <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      name="pincode"
                      maxLength={6}
                      value={billingForm.pincode}
                      onChange={handleInputChange}
                      placeholder="560038"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#040A18] border border-[#142646] hover:border-[#204068] focus:border-[#0066FF] focus:outline-none focus:ring-1 focus:ring-[#0066FF]/50 text-xs sm:text-sm text-white placeholder-slate-600 transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ── Card 2: Payment Method (1:1 with Figma) ── */}
            <div className="rounded-2xl bg-[#061022]/90 border border-[#142646] p-5 sm:p-6 backdrop-blur-md shadow-xl">
              <div className="flex items-center gap-3 pb-4 border-b border-white/[0.06] mb-4">
                <div className="w-8 h-8 rounded-lg bg-[#0E203E] border border-[#1D3E74] flex items-center justify-center text-[#38BDF8] shrink-0">
                  <CreditCard size={16} strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight">
                    Payment Method
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Choose a secure payment option to complete your subscription
                  </p>
                </div>
              </div>

              {/* 3 Selectable Payment Method Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Option 1: Credit / Debit Card */}
                <div
                  onClick={() => setSelectedMethod("card")}
                  className={`rounded-xl p-3.5 flex flex-col justify-between transition-all duration-200 cursor-pointer select-none min-h-[92px] ${
                    selectedMethod === "card"
                      ? "bg-[#07132B] border-2 border-[#0066FF] shadow-[0_0_20px_rgba(0,102,255,0.3)] ring-1 ring-[#0066FF]/40"
                      : "bg-[#040A18] border border-[#142646] hover:border-[#1E3A5F]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-4 h-4 rounded-full border border-slate-600 flex items-center justify-center shrink-0">
                      {selectedMethod === "card" && (
                        <div className="w-2 h-2 rounded-full bg-[#0066FF]" />
                      )}
                    </div>
                    <CreditCard size={15} className="text-slate-400" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-white tracking-tight">
                      Credit / Debit Card
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Visa, MasterCard, RuPay
                    </p>
                  </div>
                </div>

                {/* Option 2: UPI */}
                <div
                  onClick={() => setSelectedMethod("upi")}
                  className={`rounded-xl p-3.5 flex flex-col justify-between transition-all duration-200 cursor-pointer select-none min-h-[92px] ${
                    selectedMethod === "upi"
                      ? "bg-[#07132B] border-2 border-[#0066FF] shadow-[0_0_20px_rgba(0,102,255,0.3)] ring-1 ring-[#0066FF]/40"
                      : "bg-[#040A18] border border-[#142646] hover:border-[#1E3A5F]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-4 h-4 rounded-full border border-slate-600 flex items-center justify-center shrink-0">
                      {selectedMethod === "upi" && (
                        <div className="w-2 h-2 rounded-full bg-[#0066FF]" />
                      )}
                    </div>
                    <span className="text-[11px] font-bold text-[#00E599] tracking-wider">UPI</span>
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-white tracking-tight">
                      UPI
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Pay using any UPI app
                    </p>
                  </div>
                </div>

                {/* Option 3: Net Banking */}
                <div
                  onClick={() => setSelectedMethod("netbanking")}
                  className={`rounded-xl p-3.5 flex flex-col justify-between transition-all duration-200 cursor-pointer select-none min-h-[92px] ${
                    selectedMethod === "netbanking"
                      ? "bg-[#07132B] border-2 border-[#0066FF] shadow-[0_0_20px_rgba(0,102,255,0.3)] ring-1 ring-[#0066FF]/40"
                      : "bg-[#040A18] border border-[#142646] hover:border-[#1E3A5F]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-4 h-4 rounded-full border border-slate-600 flex items-center justify-center shrink-0">
                      {selectedMethod === "netbanking" && (
                        <div className="w-2 h-2 rounded-full bg-[#0066FF]" />
                      )}
                    </div>
                    <Landmark size={15} className="text-slate-400" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-white tracking-tight">
                      Net Banking
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      All major banks supported
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Card 3: AutoPay Add-On Card (NEW! 1:1 with Figma) ── */}
            <div className="rounded-2xl bg-[#061022]/90 border border-[#142646] p-5 sm:p-6 backdrop-blur-md shadow-xl">
              {/* Header with Switch */}
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.06] mb-4 gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#0E203E] border border-[#1D3E74] flex items-center justify-center text-[#38BDF8] shrink-0">
                    <RotateCcw size={15} strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white tracking-tight">
                      AutoPay
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Enable AutoPay for seamless and uninterrupted service.
                    </p>
                  </div>
                </div>

                {/* Interactive AutoPay Toggle Switch */}
                <div
                  onClick={() => setAutoPayEnabled(!autoPayEnabled)}
                  className="flex items-center gap-2.5 cursor-pointer select-none"
                >
                  <div
                    className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                      autoPayEnabled ? "bg-[#0066FF]" : "bg-slate-700"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                        autoPayEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </div>
                  <span className="text-xs text-slate-300 font-medium hidden sm:inline">
                    Enable AutoPay
                  </span>
                </div>
              </div>

              {/* Benefits + Secure & Safe Badge */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                {/* 3 AutoPay Checkmarks */}
                <div className="md:col-span-8 space-y-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-[#00C2FF] shrink-0" />
                    <span>Automatically processes your payments on renewal date.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-[#00C2FF] shrink-0" />
                    <span>Avoids service disruption and manual renewal.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-[#00C2FF] shrink-0" />
                    <span>You can disable it anytime from your dashboard.</span>
                  </div>
                </div>

                {/* Secure & Safe Mini Card */}
                <div className="md:col-span-4 rounded-xl bg-[#040A18] border border-[#142646] p-3 flex items-start gap-2.5 shadow-sm">
                  <div className="w-7 h-7 rounded-lg bg-[#0E203E] border border-[#1D3E74] flex items-center justify-center text-[#38BDF8] shrink-0">
                    <ShieldCheck size={14} />
                  </div>
                  <div>
                    <h5 className="text-[11px] font-bold text-white">Secure & Safe</h5>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                      Your payment details are encrypted and 100% secure.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ════════════════ RIGHT COLUMN: Order Summary & Discounts ════════════════ */}
          <div className="xl:col-span-4 xl:sticky xl:top-24">
            <div className="rounded-2xl bg-[#080E1C] border border-[#14233D] p-5 sm:p-6 shadow-xl">
              {/* Header */}
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-lg bg-[#112340] border border-[#1A3660] flex items-center justify-center text-[#38BDF8] shrink-0">
                  <ShoppingCart size={16} strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight">
                    Order Summary
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Subscription and estimated monthly cost.
                  </p>
                </div>
              </div>

              {/* Selected Plans List */}
              <div className="space-y-3 pb-3 border-b border-white/[0.06]">
                {/* Connect */}
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-md bg-[#0066FF] flex items-center justify-center text-white shrink-0">
                      <Phone size={12} className="fill-white" />
                    </div>
                    <span className="font-semibold text-white truncate">Connect</span>
                    <span className="text-[11px] text-slate-400">× 10 users</span>
                  </div>
                  <span className="font-bold text-white shrink-0">₹4,990</span>
                </div>

                {/* Insight */}
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-md bg-[#00C278] flex items-center justify-center text-white shrink-0">
                      <MessageCircle size={13} />
                    </div>
                    <span className="font-semibold text-white truncate">Insight</span>
                    <span className="text-[11px] text-slate-400">× 5 users</span>
                  </div>
                  <span className="font-bold text-white shrink-0">₹9,995</span>
                </div>

                {/* WhatsApp Plan with Usage Based Badge */}
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-md bg-[#22C55E] flex items-center justify-center text-white shrink-0">
                      <WhatsAppIcon size={14} className="fill-white" />
                    </div>
                    <span className="font-semibold text-white truncate">WhatsApp Plan</span>
                    <span className="text-[11px] text-slate-400">× 10 users</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#052E22] border border-[#10B981]/30 text-[#34D399] text-[10px] font-semibold shrink-0">
                    Usage Based
                  </span>
                </div>
              </div>

              {/* ── Offers & Discounts Section (NEW! 1:1 with Figma) ── */}
              <div className="py-4 border-b border-white/[0.06] space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Tag size={13} className="text-[#00C2FF]" />
                  <span>Offers & Discounts</span>
                </div>

                {/* 1. Coupon Code Box */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Coupon Code
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 flex items-center">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="Enter coupon code"
                        className="w-full px-3 py-1.5 pr-8 rounded-lg bg-[#040A18] border border-[#142646] text-xs font-mono text-white placeholder-slate-600 uppercase focus:outline-none focus:border-[#0066FF]"
                      />
                      {isCouponApplied && (
                        <Check size={14} className="absolute right-2.5 text-[#00E599]" strokeWidth={2.5} />
                      )}
                    </div>
                    {isCouponApplied ? (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="px-3 py-1.5 rounded-lg border border-[#1c2c44] bg-[#070e1c] hover:bg-[#0c182e] text-slate-300 text-xs font-medium transition-all cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="px-3 py-1.5 rounded-lg bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs font-semibold transition-all cursor-pointer"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                  {isCouponApplied && (
                    <p className="text-[11px] text-[#00E599] font-medium pt-0.5">
                      20% discount applied (up to ₹3,000)
                    </p>
                  )}
                  {couponError && (
                    <p className="text-[11px] text-rose-400 font-medium pt-0.5">
                      {couponError}
                    </p>
                  )}
                </div>

                {/* 2. Referral Code Box */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Referral Code
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 flex items-center">
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="Enter referral code"
                        className="w-full px-3 py-1.5 pr-8 rounded-lg bg-[#040A18] border border-[#142646] text-xs font-mono text-white placeholder-slate-600 uppercase focus:outline-none focus:border-[#0066FF]"
                      />
                      {isReferralApplied && (
                        <Check size={14} className="absolute right-2.5 text-[#00E599]" strokeWidth={2.5} />
                      )}
                    </div>
                    {isReferralApplied ? (
                      <button
                        type="button"
                        onClick={handleRemoveReferral}
                        className="px-3 py-1.5 rounded-lg border border-[#1c2c44] bg-[#070e1c] hover:bg-[#0c182e] text-slate-300 text-xs font-medium transition-all cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyReferral}
                        className="px-3 py-1.5 rounded-lg bg-[#0066FF] hover:bg-[#0055EE] text-white text-xs font-semibold transition-all cursor-pointer"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                  {isReferralApplied && (
                    <p className="text-[11px] text-[#00E599] font-medium pt-0.5">
                      Referral benefit: ₹500 off
                    </p>
                  )}
                  {referralError && (
                    <p className="text-[11px] text-rose-400 font-medium pt-0.5">
                      {referralError}
                    </p>
                  )}
                </div>
              </div>

              {/* Financial Breakdown (matching exact ₹13,555 totals) */}
              <div className="py-3.5 space-y-2 text-xs sm:text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-normal">Plan Subtotal</span>
                  <span className="text-white font-bold tracking-tight">
                    ₹{effectiveSubtotal.toLocaleString("en-IN")}
                  </span>
                </div>

                {isCouponApplied && (
                  <div className="flex items-center justify-between text-[#00E599]">
                    <span>Coupon Discount (20%)</span>
                    <span className="font-bold">- ₹{couponDiscount.toLocaleString("en-IN")}</span>
                  </div>
                )}

                {isReferralApplied && (
                  <div className="flex items-center justify-between text-[#00E599]">
                    <span>Referral Discount</span>
                    <span className="font-bold">- ₹{referralDiscount.toLocaleString("en-IN")}</span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-slate-400 font-normal">
                    <span>Taxes (18% GST)</span>
                    <Info size={12} className="text-slate-500" />
                  </div>
                  <span className="text-white font-bold tracking-tight">
                    ₹{calculatedGst.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* Total (Monthly) Banner */}
              <div className="rounded-xl bg-[#06142B] border border-[#0066FF] p-3.5 flex items-center justify-between shadow-[0_0_20px_rgba(0,102,255,0.22)]">
                <span className="text-xs sm:text-sm font-semibold text-white">
                  Total (Monthly)
                </span>
                <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  ₹{finalPayable.toLocaleString("en-IN")}
                </span>
              </div>

              {/* Primary CTA Button: Proceed to Payment */}
              <button
                type="button"
                onClick={handleProceedPayment}
                disabled={isProcessing}
                className="mt-4 w-full py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white font-bold text-sm shadow-[0_4px_20px_rgba(37,99,235,0.4)] hover:shadow-[0_6px_25px_rgba(37,99,235,0.6)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer text-center will-change-transform"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <span>Proceed to Payment</span>
                    <ArrowRight
                      size={15}
                      strokeWidth={2.2}
                      className="transition-transform group-hover:translate-x-1 duration-200"
                    />
                  </>
                )}
              </button>

              {/* Secure & Encrypted Trust Line */}
              <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-400 select-none">
                <Lock size={12} className="text-slate-400" strokeWidth={1.8} />
                <span>Secure and encrypted checkout.</span>
              </div>

              {/* Development / QA Helper: Test Payment Failed State */}
              <div className="mt-2 text-center">
                <Link
                  href={`/payment-failed?amount=${finalPayable}`}
                  className="text-[11px] text-slate-500 hover:text-rose-400 transition-colors"
                >
                  Need to test failure state? Preview Payment Unsuccessful →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
