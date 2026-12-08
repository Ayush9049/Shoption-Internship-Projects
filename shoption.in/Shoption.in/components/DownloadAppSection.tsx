"use client";

import Image from "next/image";
import {
  QrCode,
  MessageSquare,
  PlayCircle,
  Gift,
  ShieldCheck,
  ShoppingCart,
  Check
} from "lucide-react";

export default function DownloadAppSection() {
  return (
    <section id="download-app" className="relative w-full bg-[#090b0e] py-16 sm:py-24 lg:py-32 z-10 overflow-hidden">

      {/* Right Side Net Background Effect */}
      <div className="absolute right-0 top-0 bottom-0 w-full lg:w-[60%] pointer-events-none z-0">
        <Image
          src="/homepage/green_effect.png"
          alt="Grid Background"
          fill
          className="object-cover lg:object-contain object-right opacity-80"
        />
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-10 lg:gap-8">

          {/* Left Side - Floating Phone & Capsules (Desktop Only) */}
          <div className="hidden lg:flex relative w-1/2 h-[700px] items-center justify-center">

            {/* Phone Image - Increased Size */}
            <div className="relative w-[100%] h-[100%] lg:scale-[1.15] z-10">
              <Image
                src="/homepage/floating_phone.png"
                alt="Shoption App"
                fill
                className="object-contain drop-shadow-[0_20px_50px_rgba(0,166,62,0.15)]"
              />
            </div>

            {/* Capsules - Left Side */}
            <div className="flex absolute left-[40%] top-[0%] z-20 flex-col items-center justify-center w-[85px] h-[85px] rounded-[20px] bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl">
              <div className="w-10 h-10 rounded-[12px] bg-[#009F2F]/20 flex items-center justify-center mb-1.5">
                <QrCode className="w-5 h-5 text-[#00A63E]" />
              </div>
              <span className="text-white text-[10px] font-medium tracking-wide">QR Scan</span>
            </div>

            <div className="flex absolute left-[-2%] top-[28%] z-20 flex-col items-center justify-center w-[85px] h-[85px] rounded-[20px] bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl">
              <div className="w-10 h-10 rounded-[12px] bg-[#009F2F]/20 flex items-center justify-center mb-1.5">
                <MessageSquare className="w-5 h-5 text-[#00A63E]" />
              </div>
              <span className="text-white text-[10px] font-medium tracking-wide">Support</span>
            </div>

            <div className="flex absolute left-[10%] bottom-[30%] z-20 flex-col items-center justify-center w-[85px] h-[85px] rounded-[20px] bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl">
              <div className="w-10 h-10 rounded-[12px] bg-[#009F2F]/20 flex items-center justify-center mb-1.5">
                <PlayCircle className="w-5 h-5 text-[#00A63E]" />
              </div>
              <span className="text-white text-[10px] font-medium tracking-wide">Videos</span>
            </div>

            {/* Capsules - Right Side */}
            <div className="flex absolute right-[8%] top-[30%] z-20 flex-col items-center justify-center w-[85px] h-[85px] rounded-[20px] bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl">
              <div className="w-10 h-10 rounded-[12px] bg-[#009F2F]/20 flex items-center justify-center mb-1.5">
                <Gift className="w-5 h-5 text-[#00A63E]" />
              </div>
              <span className="text-white text-[10px] font-medium tracking-wide">Rewards</span>
            </div>

            <div className="flex absolute right-[2%] top-[60%] z-20 flex-col items-center justify-center w-[85px] h-[85px] rounded-[20px] bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl">
              <div className="w-10 h-10 rounded-[12px] bg-[#009F2F]/20 flex items-center justify-center mb-1.5">
                <ShieldCheck className="w-5 h-5 text-[#00A63E]" />
              </div>
              <span className="text-white text-[10px] font-medium tracking-wide">Warranty</span>
            </div>

            <div className="flex absolute right-[45%] bottom-[5%] z-20 flex-col items-center justify-center w-[85px] h-[85px] rounded-[20px] bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl">
              <div className="w-10 h-10 rounded-[12px] bg-[#009F2F]/20 flex items-center justify-center mb-1.5">
                <ShoppingCart className="w-5 h-5 text-[#00A63E]" />
              </div>
              <span className="text-white text-[10px] font-medium tracking-wide">Products</span>
            </div>

          </div>

          {/* Right Side - Content */}
          <div className="w-full lg:w-1/2 flex flex-col">
            <h3 className="text-[#00A63E] text-[11px] sm:text-[14px] font-bold tracking-[0.1em] uppercase mb-2 sm:mb-4">
              DOWNLOAD APP
            </h3>

            <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-left text-white mb-4 sm:mb-6">
              Everything <br /> Agriculture. <br /> One Smart <br /> Platform.
            </h2>

            {/* Mobile Floating Phone Image (Placed directly between Title & Description on Mobile) */}
            <div className="block lg:hidden relative w-full h-[320px] sm:h-[440px] my-3 sm:my-6">
              <Image
                src="/homepage/floating_phone.png"
                alt="Shoption App"
                fill
                className="object-contain drop-shadow-[0_20px_50px_rgba(0,166,62,0.15)]"
              />
            </div>

            <p className="text-[#8e95a0] text-[13px] sm:text-[16px] lg:text-[18px] leading-[20px] sm:leading-[28px] max-w-[500px] mb-6 sm:mb-10">
              Shop genuine GBRU products, scan QR codes, watch installation videos, register warranties, access expert support, and manage your farming journey from one powerful app.
            </p>

            <div className="flex flex-wrap justify-center lg:justify-start items-center gap-16 sm:gap-[100px] mb-8 sm:mb-12">
              <div className="flex flex-col gap-2 w-[200px] sm:w-[240px]">
                <a href="/download" className="bg-[#009F2F] hover:bg-[#008f2a] text-white text-center text-[14px] sm:text-[16px] font-semibold py-3 sm:py-4 rounded-xl transition-colors w-full shadow-[0_4px_20px_rgba(0,159,47,0.4)]">
                  Download App
                </a>
              </div>
            </div>

            {/* Features Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 sm:gap-y-4 gap-x-8">
              <div className="flex items-center gap-3">
                <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#00A63E] shrink-0" />
                <span className="text-white/80 text-[13px] sm:text-[15px]">Buy Products</span>
              </div>
              <div className="flex items-center gap-3">
                <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#00A63E] shrink-0" />
                <span className="text-white/80 text-[13px] sm:text-[15px]">Warranty Registration</span>
              </div>
              <div className="flex items-center gap-3">
                <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#00A63E] shrink-0" />
                <span className="text-white/80 text-[13px] sm:text-[15px]">QR Learning</span>
              </div>
              <div className="flex items-center gap-3">
                <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#00A63E] shrink-0" />
                <span className="text-white/80 text-[13px] sm:text-[15px]">Customer Support</span>
              </div>
              <div className="flex items-center gap-3">
                <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#00A63E] shrink-0" />
                <span className="text-white/80 text-[13px] sm:text-[15px]">Installation Videos</span>
              </div>
              <div className="flex items-center gap-3">
                <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#00A63E] shrink-0" />
                <span className="text-white/80 text-[13px] sm:text-[15px]">Brand Ambassador Program</span>
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
