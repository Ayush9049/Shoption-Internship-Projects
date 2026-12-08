"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  FileText,
  Shield,
  UserCheck,
  CreditCard,
  Ban,
  CheckCircle2,
  Cpu,
  Activity,
  Award,
  AlertTriangle,
  Scale,
  RefreshCw,
  Globe,
  Mail,
  MapPin,
} from "lucide-react";
import Footer from "../components/Footer";
import LeadLensLogo from "../components/shared/LeadLensLogo";

export default function TermsAndConditions() {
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
            <FileText size={32} />
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            Terms and Conditions
          </h1>
          <div className="inline-block px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs sm:text-sm text-[#00C2FF] font-medium">
            Effective Date: 26 October 2026
          </div>
          <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl mx-auto leading-relaxed pt-2">
            These Terms and Conditions govern your access to and use of LeadLens, including its website, applications, and related services. By accessing or using LeadLens, you agree to these terms.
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
              About LeadLens
            </h2>
            <p>
              LeadLens is a business communication and productivity platform designed to support call tracking, employee productivity monitoring, lead management, CRM integration, and reporting, depending on the subscription plan and features available.
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">02.</span>
              Account Registration
            </h2>
            <p>
              Customers must provide accurate registration and business information, maintain the confidentiality of account credentials, and ensure that authorized users comply with these terms.
            </p>
            <p>
              Customers are responsible for activities conducted through their accounts.
            </p>
          </section>

          {/* Section 3 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">03.</span>
              Subscription and Payment
            </h2>
            <p>
              Access to paid features is subject to the selected subscription plan, applicable pricing, billing period, and payment terms communicated at the time of purchase.
            </p>
            <p>
              Applicable taxes and additional charges, if any, will be disclosed before purchase.
            </p>
            <p>
              Failure to pay amounts due may result in suspension or restriction of services, subject to applicable law and contractual terms.
            </p>
          </section>

          {/* Section 4 */}
          <section className="space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">04.</span>
              Acceptable Use
            </h2>
            <p className="text-[#94A3B8]">
              Users must not:
            </p>
            <ul className="space-y-2 pl-2">
              {[
                "Use LeadLens for unlawful, fraudulent, or unauthorized activities.",
                "Attempt to access another user's account or data without authorization.",
                "Interfere with the security, availability, or operation of the platform.",
                "Reverse-engineer or misuse the service except where applicable law permits.",
                "Use the platform to violate the privacy or legal rights of others.",
              ].map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00C2FF] mt-2 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Section 5 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">05.</span>
              Customer Responsibilities
            </h2>
            <p>
              Customers are responsible for the accuracy and lawful use of information uploaded or processed through LeadLens.
            </p>
            <p>
              Where call recording, employee monitoring, or customer communication features are used, customers must obtain necessary permissions and provide legally required notices or consents.
            </p>
            <p>
              Customers must ensure that their use of LeadLens complies with applicable data protection, telecommunications, employment, and other relevant laws.
            </p>
          </section>

          {/* Section 6 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">06.</span>
              Third-Party Integrations
            </h2>
            <p>
              LeadLens may support integrations with CRM systems and other third-party services. Availability and performance of these integrations may depend on third-party providers, their policies, and their systems.
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">07.</span>
              Service Availability
            </h2>
            <p>
              We aim to provide a reliable service but do not guarantee uninterrupted or error-free operation. Maintenance, technical issues, network disruptions, and third-party dependencies may affect availability.
            </p>
          </section>

          {/* Section 8 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">08.</span>
              Intellectual Property
            </h2>
            <p>
              LeadLens and its associated software, branding, design, and materials remain the property of their respective owners. Users receive a limited, non-exclusive, non-transferable right to use the service during their authorized subscription period.
            </p>
          </section>

          {/* Section 9 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">09.</span>
              Suspension and Termination
            </h2>
            <p>
              We may suspend or terminate access for material violations of these terms, unlawful activity, security risks, or non-payment, subject to applicable law and contractual obligations.
            </p>
            <p>
              Customers may discontinue their subscriptions in accordance with the applicable subscription and cancellation terms.
            </p>
          </section>

          {/* Section 10 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">10.</span>
              Limitation of Liability
            </h2>
            <p>
              To the extent permitted by applicable law, LeadLens shall not be liable for indirect or consequential losses arising from the use or inability to use the service. Nothing in these terms excludes liability that cannot legally be excluded.
            </p>
          </section>

          {/* Section 11 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">11.</span>
              Changes to These Terms
            </h2>
            <p>
              We may revise these Terms and Conditions from time to time. Updated terms will be published on our website with a revised effective date.
            </p>
          </section>

          {/* Section 12 */}
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">12.</span>
              Governing Law
            </h2>
            <p>
              These terms are governed by the laws of India. Jurisdiction and dispute resolution shall be subject to applicable law and any valid contractual arrangements.
            </p>
          </section>

          {/* Section 13 */}
          <section className="space-y-4 pt-2">
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5 border-b border-white/10 pb-3">
              <span className="text-[#00C2FF] text-sm font-mono font-semibold">13.</span>
              Contact Us
            </h2>
            <p className="text-[#94A3B8]">
              For questions about these terms, contact:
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
