"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Hanken_Grotesk } from "next/font/google";
import { ChevronDown, Menu, X, MessageSquareText, ArrowRight, CheckCircle2, Phone, Mail, MapPin, Clock } from "lucide-react";
import FooterSection from "@/components/FooterSection";
import { getWhatsappLinkAction } from "@/app/actions/settings";

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400"],
});

const faqs = {
  "General Support": [
    {
      q: "How do I register my product warranty?",
      a: "Every eligible Shoption and GBRU product includes a unique QR code. Scan the QR code on your product packaging to open the Product Help Portal in your mobile browser and complete your warranty registration."
    },
    {
      q: "Where can I find installation videos and user manuals?",
      a: "Installation videos, manuals, specifications and FAQs are available in the Product Help Portal."
    },
    {
      q: "How do I become a Shoption Brand Ambassador?",
      a: "Eligible customers can apply through the Product Help Portal."
    }
  ],
  "Technical Help": [
    {
      q: "What is the estimated turnaround time for technical repairs?",
      a: "Repair time depends on the product, issue and spare part availability."
    },
    {
      q: "What should I do if my product is not working properly?",
      a: "Use the Product Help Portal first, then contact Technical Support if needed."
    },
    {
      q: "Are replacement parts available for self-installation?",
      a: "Available for selected products; contact support for availability."
    }
  ],
  "Business Accounts": [
    {
      q: "How do I become a Shoption dealer?",
      a: "Submit a dealer enquiry through our website."
    },
    {
      q: "Does Shoption provide credit facilities for dealers?",
      a: "Yes, subject to eligibility and approval."
    },
    {
      q: "Can I place bulk or institutional orders?",
      a: "Yes, contact our sales team for assistance."
    }
  ],
  "Shipping & Returns": [
    {
      q: "How can I track my order?",
      a: "Track using your order details or contact support."
    },
    {
      q: "What is your return and refund policy?",
      a: "Refer to the Return & Refund Policy."
    },
    {
      q: "Do you ship across India?",
      a: "Yes, we ship across India."
    }
  ]
};

export default function SupportPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("General Support");
  const [openAccordion, setOpenAccordion] = useState<number | null>(null);
  const [whatsappLink, setWhatsappLink] = useState("https://wa.me/919114151617");

  useEffect(() => {
    getWhatsappLinkAction().then(link => {
      if (link) setWhatsappLink(link);
    });
  }, []);

  const toggleAccordion = (index: number) => {
    setOpenAccordion(openAccordion === index ? null : index);
  };

  return (
    <>
    <main className="min-h-screen bg-[#06080A] relative flex flex-col items-center overflow-x-hidden">
      
      {/* Header */}
      <header className="fixed top-0 inset-x-0 z-[100] w-full bg-[#071a0e]/90 backdrop-blur-md py-5 px-6 lg:px-16 border-b border-white/5">
        <div className="mx-auto w-full max-w-[1280px] flex flex-row justify-between items-center">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/homepage/logo.png"
              alt="Shoption Logo"
              width={140}
              height={40}
              className="object-contain w-[120px] lg:w-[160px]"
            />
          </Link>
          <nav className="hidden lg:flex items-center gap-8">
            <Link href="/" className="text-[#DDE5D899] font-sans font-medium text-[14px] hover:text-white transition-colors">Home</Link>
            <a href="/#gbru" className="text-[#DDE5D899] font-sans font-medium text-[14px] hover:text-white transition-colors">GBRU</a>
            <a href="/#dealer" className="text-[#DDE5D899] font-sans font-medium text-[14px] hover:text-white transition-colors">Dealer Program</a>
            <a href="/#farmer" className="text-[#DDE5D899] font-sans font-medium text-[14px] hover:text-white transition-colors">Farmer Program</a>
            <Link href="/about" className="text-[#DDE5D899] font-sans font-medium text-[14px] hover:text-white transition-colors">About</Link>
            <Link href="/gallery" className="text-[#DDE5D899] font-sans font-medium text-[14px] hover:text-white transition-colors">Gallery</Link>
          </nav>
          <div className="hidden lg:flex items-center gap-6">
            <a href="/#download-app" className="bg-[#009F2F] text-white font-sans font-normal text-[16px] px-6 py-2.5 rounded-full hover:bg-[#008f2a] transition-all shadow-[0_4px_20px_rgba(0,159,47,0.4)]">
              Download App
            </a>
          </div>
          <button className="lg:hidden text-white p-2" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-[100%] left-0 w-full bg-[#071a0e]/95 backdrop-blur-md border-b border-white/5 py-6 px-6 flex flex-col gap-5">
            <Link href="/" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Home</Link>
            <a href="/#gbru" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>GBRU</a>
            <a href="/#dealer" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Dealer Program</a>
            <a href="/#farmer" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Farmer Program</a>
            <Link href="/about" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>About</Link>
            <Link href="/gallery" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Gallery</Link>
            <div className="w-full h-[1px] bg-white/10 my-2" />
            <a href="/#download-app" className="bg-[#009F2F] text-white font-sans font-normal text-[16px] px-6 py-3 rounded-full hover:bg-[#008f2a] transition-all shadow-[0_4px_20px_rgba(0,159,47,0.4)] mt-2 text-center" onClick={() => setIsMobileMenuOpen(false)}>
              Download App
            </a>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative w-full pt-[180px] pb-24 flex flex-col items-center justify-center text-center px-4">
        {/* Subtle Background Glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[#009F2F]/10 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="relative z-10 max-w-[800px] w-full flex flex-col items-center">
          <span className="text-[#009F2F] text-[11px] font-bold tracking-[2px] uppercase mb-4">Support Hub</span>
          <h1 className="text-white text-[48px] sm:text-[64px] font-bold leading-[1.1] mb-6">
            How Can We Help<br />You Today?
          </h1>
          <p className="text-[#BCCBB8] text-[16px] sm:text-[18px] leading-relaxed max-w-[600px] mb-10">
            Access world-class assistance for Shoption's precision agriculture ecosystem. Our experts are dedicated to ensuring your operations run at peak efficiency, 24/7.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <a href="tel:+919114151617" className="bg-[#009F2F] text-white font-medium px-8 py-3.5 rounded-full flex items-center gap-2 hover:bg-[#008f2a] transition-colors shadow-[0_4px_20px_rgba(0,159,47,0.4)]">
              Contact Support <ArrowRight className="w-4 h-4" />
            </a>
            <a href={whatsappLink} className="bg-black/40 backdrop-blur-xl border border-[#009F2F]/30 text-white font-medium pl-2 pr-6 py-1.5 rounded-full flex items-center gap-3 hover:bg-black/60 hover:border-[#009F2F]/50 transition-all shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),_0_8px_32px_rgba(0,0,0,0.3)]">
              <div className="w-10 h-10 rounded-full bg-white/10 overflow-hidden flex-shrink-0">
                <Image src="/homepage/nova.png" alt="Nova AI" width={40} height={40} className="object-cover w-full h-full rounded-full scale-[1.2]" />
              </div>
              <div className="flex flex-col text-left justify-center">
                <span className="text-white font-bold text-[15px] leading-tight">Chat with Nova</span>
                <span className="text-[#009F2F] font-semibold text-[10px] tracking-wider uppercase mt-0.5">AI Support</span>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="relative w-full max-w-[1100px] mx-auto px-6 lg:px-8 pb-16">
        <div className="bg-[#0A0D10] border border-white/5 rounded-3xl p-8 lg:p-14 flex flex-col lg:flex-row gap-12 lg:gap-20 shadow-2xl">
          
          {/* Left Column - Categories */}
          <div className="w-full lg:w-[280px] shrink-0">
            <h2 className={`text-[#ECFFE3] mb-10 ${hanken.className}`} style={{ fontSize: '48px', lineHeight: '48px', fontWeight: 400 }}>
              Common<br />Questions
            </h2>
            
            <div className="flex flex-col gap-2">
              {Object.keys(faqs).map((category) => {
                const isActive = activeTab === category;
                return (
                  <button
                    key={category}
                    onClick={() => {
                      setActiveTab(category);
                      setOpenAccordion(null);
                    }}
                    className={`flex items-center w-full text-left py-3 px-4 rounded-lg transition-all ${isActive ? 'bg-[#009F2F]/10 border-l-2 border-[#009F2F]' : 'border-l-2 border-transparent hover:bg-white/5'}`}
                  >
                    <span className={hanken.className} style={{ 
                      fontSize: '16px', 
                      lineHeight: '24px',
                      color: isActive ? '#ECFFE3' : '#8c9b90'
                    }}>
                      {category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          
          {/* Right Column - Accordion */}
          <div className="flex-1 flex flex-col gap-4 pt-2">
            {faqs[activeTab as keyof typeof faqs].map((item, index) => {
              const isOpen = openAccordion === index;
              return (
                <div 
                  key={index} 
                  className={`border rounded-2xl overflow-hidden transition-colors ${isOpen ? 'bg-[#15191E] border-white/10' : 'bg-[#12161A] border-white/5'}`}
                >
                  <button
                    onClick={() => toggleAccordion(index)}
                    className="w-full flex items-center justify-between p-6 text-left focus:outline-none"
                  >
                    <span className={hanken.className} style={{ 
                      fontSize: '20px', 
                      lineHeight: '28px',
                      color: '#E1E2E8'
                    }}>
                      {item.q}
                    </span>
                    <ChevronDown className={`w-5 h-5 text-white/50 transition-transform duration-300 shrink-0 ml-4 ${isOpen ? 'rotate-180 text-white' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-6 pt-0">
                      <p className="text-[#8c9b90] font-sans text-[16px] leading-relaxed">
                        {item.a}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* Support Starts with a Scan Section */}
      <section className="relative w-full bg-black overflow-hidden flex flex-col lg:flex-row">
        {/* Left Side - Image (Flush with left border) */}
        <div className="relative w-full lg:w-[55%] min-h-[400px] lg:min-h-[600px] flex items-end justify-start pt-8">
          {/* Subtle gradient to blend the image into the dark background on the right */}
          <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-black to-transparent z-10 hidden lg:block" />
          {/* Gradient to blend the top border of the image */}
          <div className="absolute inset-x-0 top-0 h-32 lg:h-48 bg-gradient-to-b from-black to-transparent z-10" />
          <Image
            src="/homepage/gbru_scan.png"
            alt="Farmer scanning QR code"
            fill
            className="object-contain object-left-bottom"
          />
        </div>

        {/* Right Side - Content */}
        <div className="w-full lg:w-[45%] flex items-center justify-start lg:justify-center">
          <div className="relative z-20 w-full max-w-[600px] p-8 lg:p-16 py-16 lg:py-24 flex flex-col justify-center">
            <h2 className="text-white text-[36px] sm:text-[48px] font-bold leading-[1.1] mb-12 tracking-tight">
              Support Starts<br />with a Scan
            </h2>

            <div className="flex flex-col gap-8 mb-12">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#009F2F] shrink-0 mt-1" />
                <div>
                  <h3 className="text-white font-semibold text-[18px] mb-1">Instant Identification</h3>
                  <p className="text-[#8c9b90] text-[15px] leading-relaxed">
                    Scan the unique QR code on any Shoption device for instant documentation.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#009F2F] shrink-0 mt-1" />
                <div>
                  <h3 className="text-white font-semibold text-[18px] mb-1">Direct Troubleshooting</h3>
                  <p className="text-[#8c9b90] text-[15px] leading-relaxed">
                    Receive step-by-step guides tailored specifically to that hardware serial number.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-6 h-6 text-[#009F2F] shrink-0 mt-1" />
                <div>
                  <h3 className="text-white font-semibold text-[18px] mb-1">Warranty registration</h3>
                  <p className="text-[#8c9b90] text-[15px] leading-relaxed">
                    Apply for your product warranty .
                  </p>
                </div>
              </div>
            </div>

            {/* No App Required Card */}
            <div className="bg-[#12161A] border-y border-r border-white/5 border-l-[3px] border-l-[#009F2F] rounded-r-xl rounded-l-sm p-6 shadow-xl max-w-[420px]">
              <h4 className="text-white font-semibold text-[16px] mb-2">No App Required</h4>
              <p className="text-[#8c9b90] text-[14px] leading-relaxed">
                Works directly in your mobile browser across all iOS and Android devices.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Journey Support Cards Section */}
      <section className="w-full bg-black py-24 px-6 lg:px-16 flex flex-col items-center">
        <div className="max-w-[1280px] mx-auto w-full flex flex-col items-center">
          
          <h2 className="text-white text-[32px] sm:text-[40px] font-bold text-center mb-4">
            We're Here for Every Stage of Your Journey
          </h2>
          <p className="text-[#8c9b90] text-[16px] text-center max-w-[600px] mb-16 leading-relaxed">
            From implementation to ongoing maintenance, choose the support channel that fits your needs.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full mb-16">
            
            {/* Card 1 */}
            <div className="bg-[#12161A] border border-white/5 rounded-3xl p-8 flex flex-col items-start min-h-[340px] hover:bg-[#161a1f] transition-colors">
              <div className="mb-6">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ECFFE3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 8V6a4 4 0 0 1 8 0v2" />
                  <rect x="4" y="8" width="16" height="14" rx="2" />
                </svg>
              </div>
              <h3 className="text-white text-[22px] font-semibold mb-4 leading-snug">Order &<br />Shipping</h3>
              <p className="text-[#8c9b90] text-[16px] leading-relaxed">
                Track your latest<br />delivery or manage<br />returns and<br />exchanges.
              </p>
            </div>

            {/* Card 2 */}
            <div className="bg-[#12161A] border border-white/5 rounded-3xl p-8 flex flex-col items-start min-h-[340px] hover:bg-[#161a1f] transition-colors">
              <div className="mb-6">
                <svg width="28" height="28" viewBox="0 0 512 512" fill="#ECFFE3">
                  <path d="M501.1 395.7L384 278.6c-23.1-23.1-57.6-27.6-85.4-13.9L192 158.1V96L64 0 0 64l96 128h62.1l106.6 106.6c-13.6 27.8-9.2 62.3 13.9 85.4l117.1 117.1c14.6 14.6 38.2 14.6 52.7 0l52.7-52.7c14.5-14.6 14.5-38.2 0-52.7zM331.7 225c28.3 0 54.9 11 74.9 31l19.4 19.4c15.8-6.9 30.8-16.5 43.8-29.5 37.1-37.1 49.7-89.3 37.9-136.7-2.2-9-13.5-12.1-20.1-5.5l-74.4 74.4-67.9-11.3L334 98.9l74.4-74.4c6.6-6.6 3.4-17.9-5.7-20.2-47.4-11.7-99.6.9-136.6 37.9-28.5 28.5-41.9 66.1-41.2 103.6l82.1 82.1c8.1-1.9 16.5-2.9 24.7-2.9zm-103.9 82l-56.7-56.7L18.7 402.8c-25 25-25 65.5 0 90.5s65.5 25 90.5 0l123.6-123.6c-7.6-19.9-9.9-41.6-5-62.7zM64 472c-13.2 0-24-10.8-24-24 0-13.3 10.7-24 24-24s24 10.7 24 24c0 13.2-10.7 24-24 24z" />
                </svg>
              </div>
              <h3 className="text-white text-[22px] font-semibold mb-4 leading-snug">Installation</h3>
              <p className="text-[#8c9b90] text-[16px] leading-relaxed">
                Step-by-step<br />assembly videos and<br />professional setup<br />advice.
              </p>
            </div>

            {/* Card 3 */}
            <div className="bg-[#12161A] border border-white/5 rounded-3xl p-8 flex flex-col items-start min-h-[340px] hover:bg-[#161a1f] transition-colors">
              <div className="mb-6">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ECFFE3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </div>
              <h3 className="text-white text-[22px] font-semibold mb-4 leading-snug">Warranty</h3>
              <p className="text-[#8c9b90] text-[16px] leading-relaxed">
                Protect your<br />investment with<br />Shoption precision<br />care programs.
              </p>
            </div>

            {/* Card 4 */}
            <div className="bg-[#12161A] border border-white/5 rounded-3xl p-8 flex flex-col items-start min-h-[340px] hover:bg-[#161a1f] transition-colors">
              <div className="mb-6">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ECFFE3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.77 3.77z" />
                </svg>
              </div>
              <h3 className="text-white text-[22px] font-semibold mb-4 leading-snug">Troubleshooting</h3>
              <p className="text-[#8c9b90] text-[16px] leading-relaxed">
                Technical support for<br />hardware components<br />and software<br />sync.
              </p>
            </div>

          </div>

          <a href="#" className="bg-[#009F2F] text-white font-semibold px-8 py-3.5 rounded-full hover:bg-[#008f2a] transition-colors shadow-[0_4px_20px_rgba(0,159,47,0.4)]">
            Go To Product Help Portal
          </a>

        </div>
      </section>

      {/* Contact Section */}
      <section className="w-full bg-[#0B0E12] py-24 px-6 lg:px-16 flex flex-col items-center">
        <div className="max-w-[1280px] mx-auto w-full">
          
          {/* Contact Info Card */}
          <div className="bg-[#121417] border border-white/5 rounded-3xl p-8 lg:p-12 flex flex-col items-center w-full">
            <h2 className="text-[#DDE5D8] text-[22px] font-medium mb-10 text-center">Contact Information</h2>
            
            <div className="flex flex-col md:flex-row flex-wrap justify-center items-start gap-8 lg:gap-16 w-fit mx-auto md:w-full">
              {/* Phone */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-full border border-[#00A63E]/30 bg-[#00A63E]/10 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 lg:w-6 lg:h-6 text-[#00A63E]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[#8c9b90] text-[11px] lg:text-[12px] font-bold tracking-wider uppercase">Call Us</span>
                  <span className="text-white font-medium text-[15px] lg:text-[17px]">+91 9114151617</span>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-full border border-[#00A63E]/30 bg-[#00A63E]/10 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 lg:w-6 lg:h-6 text-[#00A63E]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[#8c9b90] text-[11px] lg:text-[12px] font-bold tracking-wider uppercase">Email Us</span>
                  <span className="text-white font-medium text-[15px] lg:text-[17px]">contact@Shoption.in</span>
                </div>
              </div>

              {/* Global Office */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-full border border-[#00A63E]/30 bg-[#00A63E]/10 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5 lg:w-6 lg:h-6 text-[#00A63E]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[#8c9b90] text-[11px] lg:text-[12px] font-bold tracking-wider uppercase">Global Office</span>
                  <span className="text-white font-medium text-[15px] lg:text-[17px] leading-snug">
                    City Vista, Kharadi, Pune 411014
                  </span>
                </div>
              </div>

              {/* Office Hours */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-full border border-[#00A63E]/30 bg-[#00A63E]/10 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 lg:w-6 lg:h-6 text-[#00A63E]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[#8c9b90] text-[11px] lg:text-[12px] font-bold tracking-wider uppercase">Office Hours</span>
                  <span className="text-white font-medium text-[15px] lg:text-[17px] leading-snug">
                    Mon - Sat: 10am - 7pm<br />
                    24/7 Priority Support
                  </span>
                </div>
              </div>
            </div>
          </div>
          
        </div>

        {/* Need Help Banner */}
        <div className="max-w-[1280px] mx-auto w-full mt-12 bg-[#00A63E] rounded-[32px] p-8 lg:px-12 lg:py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="flex flex-col gap-2 max-w-[600px]">
            <h2 className="text-white text-[28px] md:text-[32px] font-bold">Need Help?</h2>
            <p className="text-white/90 text-[15px] leading-relaxed">
              Our dedicated team is ready to assist you with installation, troubleshooting, or finding your local specialist.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0">
            <a href="tel:+919114151617" className="w-full sm:w-auto bg-white text-[#121417] px-6 py-3.5 rounded-xl flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors shadow-sm" style={{ fontFamily: "Roboto, sans-serif", fontWeight: 400, fontSize: "16px", lineHeight: "24px", textAlign: "center", verticalAlign: "middle" }}>
              <Phone className="w-4 h-4" />
              Call Support
            </a>
            <a href={whatsappLink} className="w-full sm:w-auto bg-[#154212]/40 border border-[#009F2F]/30 text-white font-semibold pl-2 pr-6 py-1.5 rounded-xl flex items-center justify-start sm:justify-center gap-3 hover:bg-[#154212]/60 hover:border-[#009F2F]/50 transition-all shadow-sm">
              <div className="w-10 h-10 rounded-full bg-white/10 overflow-hidden flex-shrink-0">
                <Image src="/homepage/nova.png" alt="Nova AI" width={40} height={40} className="object-cover w-full h-full rounded-full scale-[1.2]" />
              </div>
              <div className="flex flex-col text-left justify-center">
                <span className="text-white font-bold text-[15px] leading-tight">Chat with Nova</span>
                <span className="text-[#009F2F] font-semibold text-[10px] tracking-wider uppercase mt-0.5">AI Support</span>
              </div>
            </a>
          </div>
        </div>
      </section>

    </main>
    <FooterSection />
    </>
  );
}
