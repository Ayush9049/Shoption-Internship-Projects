"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Headphones, ChevronLeft, ChevronRight, CheckCircle2, ArrowRight, Plus } from "lucide-react";
import { Navbar } from "../components/shared/Navbar";
import Footer from "../components/Footer";

// Month names for the calendar
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const TIME_SLOTS = [
  "10:00 AM", "10:30 AM", "11:00 AM",
  "11:30 AM", "12:00 PM", "12:30 PM",
  "02:00 PM", "02:30 PM", "03:00 PM",
  "03:30 PM", "04:00 PM", "04:30 PM",
];

const TEAM_SIZES = ["1-5", "6-20", "21-50", "51-200", "200+"];
const ROLES = [
  "Founder / CEO",
  "Sales Leader / VP",
  "Sales Manager",
  "Sales Rep",
  "Operations / Tech",
  "Other"
];
const USE_CASES = [
  "SIM-based Call Tracking",
  "Voice AI & Sentiment Analysis",
  "WhatsApp Bulk Campaigns",
  "Lead Auto-assignment & CRM",
  "All of the above"
];

interface DemoFAQItem {
  id: string;
  question: string;
  answer: string;
}

const demoFaqsCol1: DemoFAQItem[] = [
  {
    id: "faq1",
    question: "How long is the demo?",
    answer:
      "A typical demo session takes about 20 to 30 minutes. We'll give you a focused walkthrough of the LeadLens platform and leave ample time to answer any questions about your team's specific calling workflows.",
  },
  {
    id: "faq2",
    question: "Who should attend the demo?",
    answer:
      "We recommend having founders, sales directors, operations heads, or team managers who oversee sales pipelines, calling volume, and team performance tracking.",
  },
  {
    id: "faq3",
    question: "Will the demo be customized for our team?",
    answer:
      "Yes, absolutely. We tailor the session to your industry, team size, current calling setup (SIM-based or telephony), and the specific features you want to see—such as Voice AI sentiment tracking or WhatsApp bulk campaigns.",
  },
];

const demoFaqsCol2: DemoFAQItem[] = [
  {
    id: "faq4",
    question: "Is there any cost for the demo?",
    answer:
      "No, the demo is 100% free with no commitment, contracts, or payment information required.",
  },
  {
    id: "faq5",
    question: "Can we bring multiple team members?",
    answer:
      "Of course! You are welcome to invite colleagues, co-founders, or your sales team. You can easily share the calendar invitation once you've confirmed your slot.",
  },
  {
    id: "faq6",
    question: "What happens after the demo?",
    answer:
      "You'll receive a recap with resources, trial access to explore the mobile companion app and manager web dashboard, and custom plan recommendations tailored to your team's scale.",
  },
];

export default function BookDemoPage() {
  // Calendar State: defaults to October 2026 matching reference
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(9); // 0-indexed: 9 = October
  const [selectedDay, setSelectedDay] = useState(14);
  const [selectedTime, setSelectedTime] = useState("10:00 AM");


  
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    companyName: "",
    teamSize: "",
    role: "",
    useCase: "",
    message: "",
  });

  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // FAQ Accordion State
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const toggleFaq = (id: string) => {
    setOpenFaqId((prev) => (prev === id ? null : id));
  };

  // Month navigation
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Days in month calculation
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sun

  const calendarDays = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  // Handle inputs
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    setSubmitError("");
  };

  // Validation
  const validate = () => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = "Full name is required";
    }

    const blockedDomains = [
      "gmail.com", "yahoo.com", "ymail.com", "outlook.com", "hotmail.com",
      "live.com", "msn.com", "aol.com", "icloud.com", "mail.com"
    ];

    if (!formData.email.trim()) {
      newErrors.email = "Work email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Enter a valid email address";
    } else {
      const domain = formData.email.split("@")[1]?.toLowerCase();
      if (blockedDomains.includes(domain)) {
        newErrors.email = "Please use your official work email";
      }
    }

    if (!formData.companyName.trim()) {
      newErrors.companyName = "Company name is required";
    }

    if (!formData.teamSize) {
      newErrors.teamSize = "Required";
    }

    if (!formData.role) {
      newErrors.role = "Required";
    }

    if (!formData.useCase) {
      newErrors.useCase = "Please select a use case";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setSubmitError("");

    const formattedDate = `${MONTH_NAMES[currentMonth]} ${selectedDay}, ${currentYear}`;
    const descriptionParts = [
      `Company Name: ${formData.companyName}`,
      `Team Size: ${formData.teamSize}`,
      `Role: ${formData.role}`,
      `Primary Use Case: ${formData.useCase}`,
      `Scheduled Demo: ${formattedDate} at ${selectedTime} (IST)`
    ];
    if (formData.message.trim()) {
      descriptionParts.push(`Additional Message:\n${formData.message}`);
    }

    const payload = {
      fullName: formData.fullName,
      email: formData.email,
      phone: "Not provided",
      orgName: formData.companyName,
      painPlan: formData.useCase,
      description: descriptionParts.join("\n\n")
    };

    try {
      const response = await fetch("/api/demo/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to schedule demo. Please try again.");
      }

      setIsSuccess(true);
    } catch (err: any) {
      console.error("Booking failed:", err);
      setSubmitError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderFaqItem = (faq: DemoFAQItem) => {
    const isOpen = openFaqId === faq.id;

    return (
      <div
        key={faq.id}
        className={`rounded-[14px] transition-all duration-200 overflow-hidden ${
          isOpen
            ? "bg-[#081226] border border-[#2563EB]/60 shadow-[0_4px_25px_rgba(37,99,235,0.18)]"
            : "bg-[#060D1D] border border-[#122038] hover:border-[#1E355C]"
        }`}
      >
        <button
          type="button"
          onClick={() => toggleFaq(faq.id)}
          className="w-full px-5 py-4 sm:px-6 sm:py-4.5 flex items-center justify-between text-left gap-4 select-none group cursor-pointer"
        >
          <span
            className={`text-sm sm:text-[15px] font-normal transition-colors duration-200 ${
              isOpen ? "text-white font-medium" : "text-[#D1D9E6] group-hover:text-white"
            }`}
          >
            {faq.question}
          </span>
          <div
            className={`w-5 h-5 flex items-center justify-center shrink-0 transition-transform duration-300 ${
              isOpen ? "rotate-45 text-[#3B82F6]" : "text-[#3B82F6] group-hover:text-white"
            }`}
          >
            <Plus size={16} strokeWidth={2.4} />
          </div>
        </button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="px-5 pb-5 sm:px-6 sm:pb-5 pt-0 text-xs sm:text-sm text-[#8F9CAE] leading-relaxed border-t border-white/5 mt-1">
                {faq.answer}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#030612] text-white selection:bg-[#0070F3]/30 selection:text-white">
      {/* ── Modern Navigation ── */}
      <Navbar />

      <main className="flex-1 relative overflow-hidden pt-28 sm:pt-32 lg:pt-36 pb-16 sm:pb-24">
        
        {/* ── Ambient Background: 3D Blue Ribbons & Atmosphere ── */}
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0">
          {/* Positioned Blue Glowing Curved Arch on the Left / Center behind the title */}
          <div className="absolute -left-[15%] sm:-left-[10%] lg:-left-[5%] top-0 bottom-0 w-[600px] sm:w-[850px] lg:w-[1050px] opacity-75 overflow-hidden">
            <Image
              src="/figma_assets/book_demo_bg.png"
              alt="LeadLens Abstract Ribbons"
              fill
              priority
              quality={95}
              className="object-cover object-right"
              sizes="(max-width: 1024px) 100vw, 1050px"
            />
          </div>

          {/* Vignettes & Seamless gradient fades */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#030612]/70 via-[#030612]/30 to-[#030612]/90 pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#030612] to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#030612] to-transparent pointer-events-none" />
        </div>

        <div className="max-w-[1360px] mx-auto px-4 xs:px-6 sm:px-8 lg:px-12 w-full relative z-10">
          
          {/* Main 2-Column Section Layout: Left Hero info + Right Dual Form Card */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] xl:grid-cols-[1fr_1.45fr] gap-10 lg:gap-14 xl:gap-16 items-start">
            
            {/* ── LEFT COLUMN: Hero Copy & Feature Points ── */}
            <div className="space-y-6 pt-2 lg:pt-6">
              
              {/* Eyebrow */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.22em] text-[#00C2FF] uppercase select-none">
                  BOOK A DEMO
                </span>
              </motion.div>

              {/* Headline */}
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="text-3xl xs:text-4xl sm:text-5xl lg:text-[54px] xl:text-[58px] font-extrabold text-white tracking-tight leading-[1.08]"
              >
                See LeadLens
                <br />
                <span className="text-[#3B82F6]">in action.</span>
              </motion.h1>

              {/* Description */}
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15 }}
                className="text-sm sm:text-[15px] text-[#8F9CAE] font-normal leading-relaxed max-w-md"
              >
                Get a personalized demo and see how LeadLens can help you
                manage leads, run calling campaigns and turn more conversations into real results.
              </motion.p>

              {/* 3 Value Bullet Points with Headphones Icon */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="space-y-4 pt-4 sm:pt-6"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-8 h-8 rounded-full bg-[#0B162C] border border-[#162D56] text-[#3B82F6] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(59,130,246,0.25)]">
                    <Headphones size={15} strokeWidth={2.2} />
                  </div>
                  <span className="text-sm sm:text-[15px] text-white font-medium">
                    Live walkthrough of key features
                  </span>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="w-8 h-8 rounded-full bg-[#0B162C] border border-[#162D56] text-[#3B82F6] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(59,130,246,0.25)]">
                    <Headphones size={15} strokeWidth={2.2} />
                  </div>
                  <span className="text-sm sm:text-[15px] text-white font-medium">
                    Get answers to your questions
                  </span>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="w-8 h-8 rounded-full bg-[#0B162C] border border-[#162D56] text-[#3B82F6] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(59,130,246,0.25)]">
                    <Headphones size={15} strokeWidth={2.2} />
                  </div>
                  <span className="text-sm sm:text-[15px] text-white font-medium">
                    Find the right plan for your team
                  </span>
                </div>
              </motion.div>

            </div>

            {/* ── RIGHT COLUMN: Unified Two-Section Form Card ── */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative rounded-[22px] bg-[#060D1E]/90 border border-[#14233D] p-4.5 xs:p-6 sm:p-8 lg:p-9 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl"
            >
              {isSuccess ? (
                /* Success View */
                <div className="py-12 sm:py-16 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#0070F3]/20 border border-[#0070F3] text-[#38BDF8] flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(0,112,243,0.4)]">
                    <CheckCircle2 size={36} />
                  </div>
                  <h3 className="text-2xl font-bold text-white">Demo Scheduled!</h3>
                  <p className="text-sm text-[#94A3B8] max-w-sm mx-auto leading-relaxed">
                    We&apos;ve sent a calendar invitation to{" "}
                    <span className="text-white font-semibold">{formData.email}</span> for{" "}
                    <span className="text-white font-semibold">
                      {MONTH_NAMES[currentMonth]} {selectedDay}, {currentYear} at {selectedTime} (IST)
                    </span>.
                  </p>
                  <div className="pt-4">
                    <Link
                      href="/"
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0070F3] hover:bg-[#0060DF] text-white text-xs sm:text-sm font-semibold transition-all shadow-[0_0_20px_rgba(0,112,243,0.4)]"
                    >
                      <span>Return to Home</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              ) : (
                /* Form Grid */
                <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-9">
                  
                  {/* ── Left Half: 1. Tell us about yourself ── */}
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-[16px] sm:text-[17px] font-bold text-white tracking-tight">
                        1. Tell us about yourself
                      </h3>
                      <p className="text-xs text-[#7B8B9E] mt-0.5 leading-normal">
                        Fill in a few details and we&apos;ll show you the most relevant use cases during the demo.
                      </p>
                    </div>

                    {/* Full Name */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#94A3B8]">
                        Full name *
                      </label>
                      <input
                        type="text"
                        name="fullName"
                        value={formData.fullName}
                        onChange={handleInputChange}
                        placeholder="Enter your name"
                        className={`w-full px-3.5 py-2.5 rounded-lg bg-[#050B18] border text-xs text-white placeholder-[#475569] transition-all outline-none focus:border-[#0070F3] focus:ring-1 focus:ring-[#0070F3]/30 ${
                          errors.fullName ? "border-rose-500/80" : "border-[#16253F]"
                        }`}
                      />
                      {errors.fullName && (
                        <p className="text-[10px] text-rose-400">{errors.fullName}</p>
                      )}
                    </div>

                    {/* Work Email */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#94A3B8]">
                        Work email *
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        placeholder="you@company.com"
                        className={`w-full px-3.5 py-2.5 rounded-lg bg-[#050B18] border text-xs text-white placeholder-[#475569] transition-all outline-none focus:border-[#0070F3] focus:ring-1 focus:ring-[#0070F3]/30 ${
                          errors.email ? "border-rose-500/80" : "border-[#16253F]"
                        }`}
                      />
                      {errors.email && (
                        <p className="text-[10px] text-rose-400">{errors.email}</p>
                      )}
                    </div>

                    {/* Company Name */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#94A3B8]">
                        Company name *
                      </label>
                      <input
                        type="text"
                        name="companyName"
                        value={formData.companyName}
                        onChange={handleInputChange}
                        placeholder="Enter company name"
                        className={`w-full px-3.5 py-2.5 rounded-lg bg-[#050B18] border text-xs text-white placeholder-[#475569] transition-all outline-none focus:border-[#0070F3] focus:ring-1 focus:ring-[#0070F3]/30 ${
                          errors.companyName ? "border-rose-500/80" : "border-[#16253F]"
                        }`}
                      />
                      {errors.companyName && (
                        <p className="text-[10px] text-rose-400">{errors.companyName}</p>
                      )}
                    </div>

                    {/* Row: Team Size + Your Role */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Team size *
                        </label>
                        <select
                          name="teamSize"
                          value={formData.teamSize}
                          onChange={handleInputChange}
                          className={`w-full px-3 py-2.5 rounded-lg bg-[#050B18] border text-xs text-white transition-all outline-none focus:border-[#0070F3] cursor-pointer ${
                            errors.teamSize ? "border-rose-500/80" : "border-[#16253F]"
                          }`}
                        >
                          <option value="" disabled className="bg-[#050B18] text-[#475569]">
                            Select team size
                          </option>
                          {TEAM_SIZES.map((size) => (
                            <option key={size} value={size} className="bg-[#050B18] text-white">
                              {size}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-[#94A3B8]">
                          Your role *
                        </label>
                        <select
                          name="role"
                          value={formData.role}
                          onChange={handleInputChange}
                          className={`w-full px-3 py-2.5 rounded-lg bg-[#050B18] border text-xs text-white transition-all outline-none focus:border-[#0070F3] cursor-pointer ${
                            errors.role ? "border-rose-500/80" : "border-[#16253F]"
                          }`}
                        >
                          <option value="" disabled className="bg-[#050B18] text-[#475569]">
                            Select role
                          </option>
                          {ROLES.map((role) => (
                            <option key={role} value={role} className="bg-[#050B18] text-white">
                              {role}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Primary Use Case */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#94A3B8]">
                        Primary use case *
                      </label>
                      <select
                        name="useCase"
                        value={formData.useCase}
                        onChange={handleInputChange}
                        className={`w-full px-3.5 py-2.5 rounded-lg bg-[#050B18] border text-xs text-white transition-all outline-none focus:border-[#0070F3] cursor-pointer ${
                          errors.useCase ? "border-rose-500/80" : "border-[#16253F]"
                        }`}
                      >
                        <option value="" disabled className="bg-[#050B18] text-[#475569]">
                          Select use case
                        </option>
                        {USE_CASES.map((uc) => (
                          <option key={uc} value={uc} className="bg-[#050B18] text-white">
                            {uc}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Additional Message (optional) */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#94A3B8]">
                        Additional message (optional)
                      </label>
                      <textarea
                        name="message"
                        value={formData.message}
                        onChange={handleInputChange}
                        rows={2}
                        placeholder="Tell us if there's anything specific you'd like to see"
                        className="w-full px-3.5 py-2 rounded-lg bg-[#050B18] border border-[#16253F] text-xs text-white placeholder-[#475569] transition-all outline-none focus:border-[#0070F3] focus:ring-1 focus:ring-[#0070F3]/30 resize-none"
                      />
                    </div>

                    {/* Error display */}
                    {submitError && (
                      <p className="text-xs text-rose-400">{submitError}</p>
                    )}

                    {/* Action Button */}
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3 rounded-xl bg-[#0070F3] hover:bg-[#0060DF] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(0,112,243,0.4)] cursor-pointer"
                      >
                        {isSubmitting ? (
                          <span>Scheduling...</span>
                        ) : (
                          <>
                            <span>Schedule Demo</span>
                            <ArrowRight size={14} />
                          </>
                        )}
                      </button>
                    </div>

                  </div>

                  {/* ── Right Half: 2. Choose a time ── */}
                  <div className="space-y-4 md:border-l md:border-[#14233D] md:pl-8">
                    <div>
                      <h3 className="text-[16px] sm:text-[17px] font-bold text-white tracking-tight">
                        2. Choose a time
                      </h3>
                      <p className="text-xs text-[#7B8B9E] mt-0.5 leading-normal">
                        Select a convenient date and time for your demo session.
                      </p>
                    </div>

                    {/* Calendar Box */}
                    <div className="rounded-xl bg-[#040814]/80 border border-[#111F36] p-3.5">
                      
                      {/* Month Header with Controls */}
                      <div className="flex items-center justify-between px-2 mb-3">
                        <button
                          type="button"
                          onClick={handlePrevMonth}
                          className="w-6 h-6 rounded flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                          aria-label="Previous month"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <span className="text-xs font-semibold text-white tracking-wide">
                          {MONTH_NAMES[currentMonth]} {currentYear}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextMonth}
                          className="w-6 h-6 rounded flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                          aria-label="Next month"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>

                      {/* Day of Week Labels */}
                      <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                          <span key={day} className="text-[10px] text-[#64748B] font-medium">
                            {day}
                          </span>
                        ))}
                      </div>

                      {/* Calendar Day Grid */}
                      <div className="grid grid-cols-7 gap-1 text-center">
                        {calendarDays.map((d, index) => {
                          if (d === null) {
                            return <div key={`empty-${index}`} className="w-7 h-7" />;
                          }

                          const isSelected = d === selectedDay;
                          return (
                            <button
                              key={`day-${d}`}
                              type="button"
                              onClick={() => setSelectedDay(d)}
                              className={`w-7 h-7 rounded-full text-xs font-medium flex items-center justify-center mx-auto transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-[#0070F3] text-white font-bold shadow-[0_0_12px_rgba(0,112,243,0.65)] scale-105"
                                  : "text-[#CBD5E1] hover:bg-white/10 hover:text-white"
                              }`}
                            >
                              {d}
                            </button>
                          );
                        })}
                      </div>

                    </div>

                    {/* Available Time Slots */}
                    <div className="pt-2">
                      <p className="text-xs font-semibold text-[#CBD5E1] mb-2.5">
                        Available time slots (IST)
                      </p>
                      
                      <div className="grid grid-cols-3 gap-2">
                        {TIME_SLOTS.map((slot) => {
                          const isSlotSelected = selectedTime === slot;
                          return (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => setSelectedTime(slot)}
                              className={`py-2 px-1.5 rounded-lg text-[11px] sm:text-xs font-medium text-center transition-all cursor-pointer ${
                                isSlotSelected
                                  ? "bg-[#0070F3] text-white font-bold shadow-[0_0_14px_rgba(0,112,243,0.55)] border-transparent"
                                  : "bg-[#070F22] border border-[#13223E] text-[#CBD5E1] hover:border-[#2563EB]/60 hover:text-white"
                              }`}
                            >
                              {slot}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </form>
              )}
            </motion.div>

          </div>
        </div>

      </main>

      {/* ── Frequent Questions Section (Exact Reference Layout) ── */}
      <section className="relative w-full bg-[#030612] border-t border-white/5 py-16 sm:py-20 lg:py-24">
        {/* Soft Ambient Glow */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <div className="absolute -left-20 top-1/3 w-[500px] h-[350px] bg-[#0070F3]/6 rounded-full blur-[130px]" />
          <div className="absolute -right-20 bottom-1/4 w-[450px] h-[350px] bg-[#00C2FF]/5 rounded-full blur-[140px]" />
        </div>

        <div className="max-w-[1360px] mx-auto px-6 sm:px-8 lg:px-12 w-full relative z-10">
          
          {/* Header */}
          <div className="text-left mb-8 sm:mb-10">
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="mb-2 sm:mb-2.5"
            >
              <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.2em] text-[#00C2FF] uppercase select-none">
                FREQUENT QUESTIONS
              </span>
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-2xl sm:text-3xl md:text-4xl lg:text-[40px] font-extrabold text-white tracking-tight leading-[1.15]"
            >
              Quick answers.
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="text-xs sm:text-sm text-[#8F9CAE] font-normal mt-2"
            >
              Have a question? Here are some common ones.
            </motion.p>
          </div>

          {/* 2-Column FAQ Grid (3 items per column matching reference) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 items-start">
            <div className="space-y-3.5 sm:space-y-4">
              {demoFaqsCol1.map(renderFaqItem)}
            </div>
            <div className="space-y-3.5 sm:space-y-4">
              {demoFaqsCol2.map(renderFaqItem)}
            </div>
          </div>
        </div>
      </section>

      {/* Modern Footer */}
      <Footer />
    </div>
  );
}
