"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Shield,
  PhoneCall,
  UserCheck,
  Building,
  Database,
  Mail,
  MapPin,
} from "lucide-react";
import Footer from "../components/Footer";
import LeadLensLogo from "../components/shared/LeadLensLogo";

export default function PrivacyPolicy() {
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

      {/* ── Main Content Layout (Spacious & Scrollable) ── */}
      <main className="max-w-4xl w-full mx-auto px-4 xs:px-6 py-10 md:py-16 flex-1">
        {/* Header Hero Area */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12 sm:mb-14 space-y-4"
        >
          <div className="inline-flex items-center justify-center p-3.5 rounded-2xl bg-[#00C2FF]/10 border border-[#00C2FF]/30 text-[#00C2FF] shadow-[0_0_25px_rgba(0,194,255,0.25)] mb-2">
            <Shield size={32} />
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            Privacy Policy
          </h1>
          <div className="inline-block px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs sm:text-sm text-[#00C2FF] font-medium">
            Effective Date: 26 October 2026
          </div>
          <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl mx-auto leading-relaxed pt-2">
            At LeadLens (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;), we respect your privacy and we are committed to safeguarding the personal and business information collected across our website, applications, and services.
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
          <section className="space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">01.</span>
              Information We Collect
            </h2>
            <p className="text-[#94A3B8]">
              We may collect the following information:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#030714]/80 border border-white/5 space-y-2">
                <div className="flex items-center gap-2 text-[#00C2FF] font-semibold text-sm">
                  <UserCheck size={17} />
                  <span>Account Information</span>
                </div>
                <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                  Name, email address, phone number, company name, and designation.
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#030714]/80 border border-white/5 space-y-2">
                <div className="flex items-center gap-2 text-[#00C2FF] font-semibold text-sm">
                  <PhoneCall size={17} />
                  <span>Communication Data</span>
                </div>
                <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                  Call tracking records, call-related metadata, and other communication information processed through the features enabled in your account.
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#030714]/80 border border-white/5 space-y-2">
                <div className="flex items-center gap-2 text-[#00C2FF] font-semibold text-sm">
                  <Building size={17} />
                  <span>Business Data</span>
                </div>
                <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                  Lead details, customer information, employee activity, and CRM-related data integrated with the platform.
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-[#030714]/80 border border-white/5 space-y-2">
                <div className="flex items-center gap-2 text-[#00C2FF] font-semibold text-sm">
                  <Database size={17} />
                  <span>Technical Information</span>
                </div>
                <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                  Device details, application usage, logs, and diagnostic information.
                </p>
              </div>
            </div>
          </section>

          {/* Section 2 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">02.</span>
              How We Use Your Information
            </h2>
            <p className="text-[#94A3B8]">
              We use collected information to:
            </p>
            <ul className="space-y-2 pl-2">
              {[
                "Provide and maintain LeadLens services.",
                "Enable call tracking, employee productivity monitoring, lead management, and reporting.",
                "Provide AI-powered analysis where such features are enabled.",
                "Improve platform security, reliability, and performance.",
                "Respond to support requests and communicate service updates.",
                "Comply with applicable legal obligations.",
              ].map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00C2FF] mt-2 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Section 3 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">03.</span>
              Call Recording and Communication Data
            </h2>
            <p>
              Certain LeadLens features may process SIM-based calls, call recordings, or related communication data, depending on the features enabled.
            </p>
            <p>
              Customers are responsible for ensuring they have the necessary permissions, notices, consents, and lawful grounds for recording or processing communications, and for complying with applicable telecommunications, privacy, and employment laws.
            </p>
            <p>
              Access to recordings and related information may be restricted through account permissions and role-based access controls.
            </p>
          </section>

          {/* Section 4 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">04.</span>
              Sharing of Information
            </h2>
            <p>
              We do not sell personal information as a standalone product. We may share information with authorized service providers, technology partners, CRM providers, and infrastructure providers where necessary to operate the service, subject to appropriate safeguards. We may also disclose information where required by law.
            </p>
          </section>

          {/* Section 5 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">05.</span>
              Data Security and Retention
            </h2>
            <p>
              We use reasonable technical and organizational safeguards to protect information against unauthorized access, loss, misuse, or disclosure.
            </p>
            <p>
              Information is retained for as long as necessary to provide the service, meet contractual requirements, resolve disputes, or comply with applicable laws. Actual retention periods may depend on account settings and service configuration.
            </p>
          </section>

          {/* Section 6 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">06.</span>
              Your Rights
            </h2>
            <p>
              Subject to applicable law, individuals may request access to, correction of, or deletion of their personal information, or raise concerns about its processing.
            </p>
            <p>
              Requests can be sent to our support email address listed below.
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">07.</span>
              Third-Party Services
            </h2>
            <p>
              LeadLens may integrate with third-party platforms. Their privacy practices and terms may apply separately to information processed through those platforms.
            </p>
          </section>

          {/* Section 8 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">08.</span>
              Changes to This Policy
            </h2>
            <p>
              We may update this Privacy Policy periodically. The latest version and its effective date will be published on our website.
            </p>
          </section>

          {/* Section 9 */}
          <section className="space-y-4 pt-2">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">09.</span>
              Contact Us
            </h2>
            <p className="text-[#94A3B8]">
              For privacy-related questions or requests, contact:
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

      {/* ── Full Footer ── */}
      <Footer />
    </div>
  );
}