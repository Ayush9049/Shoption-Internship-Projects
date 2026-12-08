"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  RotateCcw,
  Clock,
  CreditCard,
  AlertCircle,
  Gift,
  Database,
  HelpCircle,
  Mail,
  MapPin,
} from "lucide-react";
import Footer from "../components/Footer";
import LeadLensLogo from "../components/shared/LeadLensLogo";

export default function CancellationAndRefundPolicy() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#030611] text-[#F8FAFC] flex flex-col font-sans selection:bg-[#00C2FF]/30 selection:text-white">
      {/* ── Top Header / Sticky Bar ── */}
      <header className="border-b border-white/10 bg-[#030611] shadow-[0_4px_25px_rgba(0,0,0,0.8)] sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 xs:px-6 h-20 flex items-center justify-between">
          <LeadLensLogo imageClassName="h-7 xs:h-8 sm:h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-105" />
          <Link
            href="/"
            className="flex items-center gap-1.5 xs:gap-2 px-3 xs:px-4 py-2 rounded-xl text-xs sm:text-sm bg-white/5 border border-white/10 text-[#F8FAFC] hover:bg-white/10 hover:border-white/20 transition-all duration-200 cursor-pointer shadow-sm hover:scale-[1.02]"
          >
            <ArrowLeft size={15} />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      {/* ── Main Content Layout ── */}
      <main className="max-w-4xl w-full mx-auto px-4 xs:px-6 py-10 md:py-16 flex-1">
        {/* Header Hero Area */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12 sm:mb-14 space-y-4"
        >
          <div className="inline-flex items-center justify-center p-3.5 rounded-2xl bg-[#00C2FF]/10 border border-[#00C2FF]/30 text-[#00C2FF] shadow-[0_0_25px_rgba(0,194,255,0.25)] mb-2">
            <RotateCcw size={32} />
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            Cancellation and Refund Policy
          </h1>
          <div className="inline-block px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs sm:text-sm text-[#00C2FF] font-medium">
            Effective Date: 26 October 2026
          </div>
          <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl mx-auto leading-relaxed pt-2">
            This policy explains the cancellation and refund terms applicable to LeadLens subscriptions and services.
          </p>
        </motion.div>

        {/* Content Container */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15 }}
          className="bg-[#070D1F] rounded-3xl border border-white/10 p-6 sm:p-10 md:p-12 shadow-[0_20px_50px_rgba(0,0,0,0.5)] space-y-10 leading-relaxed text-sm md:text-[15px] text-[#CBD5E1]"
        >
          {/* Section 1 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">01.</span>
              Subscription Cancellation
            </h2>
            <p>
              Customers may request cancellation of their subscription by contacting LeadLens support through the registered support email address or the cancellation process made available within their account.
            </p>
            <p>
              Cancellation requests should include the registered account email address, company name, and subscription details.
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">02.</span>
              When Cancellation Takes Effect
            </h2>
            <p>
              Unless otherwise specified in the subscription agreement, cancellation will take effect at the end of the current paid billing period. Customers may continue to access paid features until that period ends, unless access is suspended for another valid reason.
            </p>
            <p>
              Customers remain responsible for charges incurred before the cancellation becomes effective.
            </p>
          </section>

          {/* Section 3 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">03.</span>
              Refunds
            </h2>
            <p>
              Subscription fees are generally non-refundable for partially used billing periods, except where a refund is required by applicable law or expressly agreed to in writing by LeadLens.
            </p>
            <p>
              If a customer is charged incorrectly or a duplicate payment is made, they may contact support for review and an appropriate resolution.
            </p>
            <p>
              Any approved refund will be processed through the original payment method where feasible, subject to payment provider timelines.
            </p>
          </section>

          {/* Section 4 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">04.</span>
              Failed Payments
            </h2>
            <p>
              If a payment fails, customers may be asked to update their payment details or complete the outstanding payment. Continued non-payment may result in temporary suspension or termination of access.
            </p>
          </section>

          {/* Section 5 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">05.</span>
              Free Trials and Promotional Offers
            </h2>
            <p>
              If a free trial or promotional offer is available, its duration, eligibility, renewal conditions, and applicable charges will be communicated at the time of enrolment.
            </p>
          </section>

          {/* Section 6 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">06.</span>
              Data After Cancellation
            </h2>
            <p>
              After cancellation, access to account data and recordings may be restricted or discontinued according to the service configuration, contractual terms, and applicable law.
            </p>
            <p>
              Customers should export any available reports or other data they need before their access ends. Data retention and deletion will be handled in accordance with the LeadLens Privacy Policy and applicable legal requirements.
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">07.</span>
              Cancellation Due to Service Issues
            </h2>
            <p>
              If a customer experiences a significant service issue, they should contact support with relevant details. LeadLens will review the concern and determine an appropriate resolution in accordance with the applicable agreement and law.
            </p>
          </section>

          {/* Section 8 */}
          <section className="space-y-4 pt-2">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">08.</span>
              Contact Us
            </h2>
            <p className="text-[#94A3B8]">
              For cancellation, billing, or refund requests, contact:
            </p>

            <div className="p-5 sm:p-6 rounded-2xl bg-[#030714] border border-white/10 space-y-3 max-w-lg">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#00C2FF]/15 border border-[#00C2FF]/30 flex items-center justify-center text-[#00C2FF] shrink-0">
                  <Mail size={16} />
                </div>
                <div>
                  <span className="text-xs text-[#94A3B8] block">Email</span>
                  <a
                    href="mailto:LeadLens.in@gmail.com"
                    className="text-sm font-semibold text-white hover:text-[#00C2FF] transition-colors"
                  >
                    LeadLens.in@gmail.com
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <div className="w-8 h-8 rounded-lg bg-[#25D366]/15 border border-[#25D366]/30 flex items-center justify-center text-[#25D366] shrink-0">
                  <MapPin size={16} />
                </div>
                <div>
                  <span className="text-xs text-[#94A3B8] block">Address</span>
                  <span className="text-sm font-semibold text-white">
                    Pune, Maharashtra, India
                  </span>
                </div>
              </div>
            </div>
          </section>
        </motion.div>
      </main>

      {/* ── Footer ── */}
      <Footer />
    </div>
  );
}
