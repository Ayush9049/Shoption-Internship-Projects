import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, Grid, CheckCircle, Shield, Apple, Play, MapPin, Headset, Compass, QrCode, BadgeCheck } from "lucide-react";

export default function AppShowcaseSection() {
  return (
    <section id="app-showcase" className="relative w-full pt-24 pb-0 flex flex-col items-center bg-transparent">
      {/* Intro block */}
      <div className="relative z-20 flex flex-col items-center text-center px-6 lg:px-16 w-full max-w-[1280px] mx-auto mb-16">
        <h3 className="text-[#009F2F] uppercase text-[13px] font-semibold tracking-widest mb-4">
          THE SHOPTION ECOSYSTEM
        </h3>
        <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full lg: lg: mb-6">
          <span className="text-white block">Everything you need to grow</span>
          <span className="text-[#009F2F] block">in agriculture</span>
        </h2>
        <p className="font-sans text-[15px] leading-[24px] text-white/70 max-w-[650px]">
          From trusted agricultural products and innovative GBRU solutions to dealer programs, business credit, and farmer communities, Shoption brings every opportunity together though one connected platform.
        </p>
      </div>

      {/* App Showcase Card - Sticky Stack Wrapper */}
      <div className="relative w-full h-[600vh]">
        <div className="sticky top-[76px] lg:top-0 h-[calc(100vh-76px)] lg:h-screen z-0 overflow-hidden flex items-center justify-center py-2 lg:py-0">
          <div className="relative z-20 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[24px] lg:rounded-[32px] overflow-hidden bg-[#0A0D10] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 h-[calc(100dvh-100px)] min-h-[560px] sm:min-h-[620px] lg:h-[720px] flex flex-col lg:grid lg:grid-cols-2 justify-start lg:justify-between items-center p-3 sm:p-6 lg:p-8 gap-2 sm:gap-4 lg:gap-4">

              {/* Main Capsule Background Image */}
              <div className="absolute inset-0 z-0 pointer-events-none">
                <Image
                  src="/homepage/2nd_viewport_capsule_bg.jpg"
                  alt="Capsule background glow"
                  fill
                  className="object-cover"
                />
              </div>

              {/* Left Column - Phone Mockup */}
              <div className="relative z-10 w-full h-[220px] sm:h-[300px] lg:h-full min-h-[220px] sm:min-h-[300px] lg:min-h-full shrink-0 my-1 sm:my-2 flex items-center justify-center">
                
                {/* phone + capsules share this frame */}
                <div className="relative w-full h-full max-w-[450px] mx-auto">
                  
                  {/* Phone Mockup */}
                  <Image
                    src="/homepage/phone.png"
                    alt="Shoption App Mockup"
                    fill
                    className="object-contain object-center lg:object-bottom z-10 scale-[1.1] sm:scale-[1.4] lg:scale-[1.9] origin-center lg:origin-bottom"
                  />

                  {/* Single Unified Responsive Capsules */}
                  {/* Easy Ordering */}
                  <div className="absolute z-20 top-[4%] left-[2%] md:top-[26%] md:left-[12%] scale-[0.75] md:scale-100 -rotate-[4deg] origin-top-left md:origin-center">
                    <div className="animate-float" style={{ animationDelay: "0s" }}>
                      <div className="inline-flex items-center gap-2 bg-[#1a231c]/80 border border-white/10 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] rounded-[10px] p-[6px_14px_6px_6px] whitespace-nowrap">
                        <div className="w-[28px] h-[28px] rounded-[8px] bg-[rgba(0,159,47,0.18)] flex items-center justify-center shrink-0">
                          <ShoppingCart className="w-4 h-4 text-[#009F2F]" />
                        </div>
                        <span className="text-white text-[12px] font-semibold tracking-wide font-sans">Easy Ordering</span>
                      </div>
                    </div>
                  </div>

                  {/* Real-Time Tracking */}
                  <div className="absolute z-20 top-[40%] right-[0%] md:top-[48%] md:right-[-8%] scale-[0.75] md:scale-100 rotate-[3deg] origin-top-right md:origin-center">
                    <div className="animate-float" style={{ animationDelay: "1s" }}>
                      <div className="inline-flex items-center gap-2 bg-[#1a231c]/80 border border-white/10 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] rounded-[10px] p-[6px_14px_6px_6px] whitespace-nowrap">
                        <div className="w-[28px] h-[28px] rounded-[8px] bg-[rgba(0,159,47,0.18)] flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4 text-[#009F2F]" />
                        </div>
                        <span className="text-white text-[12px] font-semibold tracking-wide font-sans">Real-Time Tracking</span>
                      </div>
                    </div>
                  </div>

                  {/* Expert Support */}
                  <div className="absolute z-20 top-[58%] left-[0%] md:top-[56%] md:left-[-10%] scale-[0.75] md:scale-100 -rotate-[2deg] origin-top-left md:origin-center">
                    <div className="animate-float" style={{ animationDelay: "2s" }}>
                      <div className="inline-flex items-center gap-2 bg-[#1a231c]/80 border border-white/10 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] rounded-[10px] p-[6px_14px_6px_6px] whitespace-nowrap">
                        <div className="w-[28px] h-[28px] rounded-[8px] bg-[rgba(0,159,47,0.18)] flex items-center justify-center shrink-0">
                          <Headset className="w-4 h-4 text-[#009F2F]" />
                        </div>
                        <span className="text-white text-[12px] font-semibold tracking-wide font-sans">Expert Support</span>
                      </div>
                    </div>
                  </div>

                  {/* Secure Payments */}
                  <div className="absolute z-20 bottom-[2%] left-[30%] md:bottom-[6%] md:left-[55%] scale-[0.75] md:scale-100 rotate-[2deg] origin-bottom-right md:origin-center">
                    <div className="animate-float" style={{ animationDelay: "0.5s" }}>
                      <div className="inline-flex items-center gap-2 bg-[#1a231c]/80 border border-white/10 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] rounded-[10px] p-[6px_14px_6px_6px] whitespace-nowrap">
                        <div className="w-[28px] h-[28px] rounded-[8px] bg-[rgba(0,159,47,0.18)] flex items-center justify-center shrink-0">
                          <Shield className="w-4 h-4 text-[#009F2F]" />
                        </div>
                        <span className="text-white text-[12px] font-semibold tracking-wide font-sans">Secure Payments</span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>

              {/* Right Column - App Copy & Stats */}
              <div className="relative z-10 w-full flex flex-col items-center lg:items-start text-center lg:text-left pt-0 sm:pt-2 lg:pt-0">
                <h3 className="w-full text-[#009F2F] uppercase text-[12px] sm:text-[15px] font-bold tracking-[0.15em] mb-1 sm:mb-2 text-center lg:text-left">
                  THE SHOPTION APP
                </h3>

                <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] align-middle w-full mb-1.5 sm:mb-3 text-center lg:text-left">
                  <span className="text-white block">One App.</span>
                  <span className="block mt-0.5 sm:mt-1">
                    <span className="text-[#009F2F]">Endless </span>
                    <span className="text-white">Possibilities.</span>
                  </span>
                </h2>

                <p className="font-sans text-[12px] sm:text-[15px] leading-[18px] sm:leading-[26px] text-white/70 max-w-[480px] mb-2 sm:mb-4 self-center lg:self-start text-center lg:text-left">
                  the Shoption App is designed for farmers and dealers <br className="hidden sm:block" />
                  to simplify every step of their agricultural journey.
                </p>

                {/* 2x2 Button Grid */}
                <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-2 sm:mb-4 w-full max-w-[500px]">
                  <div className="flex items-center gap-2 sm:gap-4 px-3 py-2 sm:px-5 sm:py-3.5 rounded-xl sm:rounded-2xl border border-white/10 bg-[#12161A]/80 backdrop-blur-md hover:bg-white/5 transition-colors cursor-pointer">
                    <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-full border border-[#009F2F]/30 bg-[#009F2F]/10 flex items-center justify-center shrink-0">
                      <Compass className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#009F2F]" strokeWidth={1.5} />
                    </div>
                    <span className="text-white text-[11px] sm:text-[14px] font-semibold">Explore Products</span>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-4 px-3 py-2 sm:px-5 sm:py-3.5 rounded-xl sm:rounded-2xl border border-white/10 bg-[#12161A]/80 backdrop-blur-md hover:bg-white/5 transition-colors cursor-pointer">
                    <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-full border border-[#009F2F]/30 bg-[#009F2F]/10 flex items-center justify-center shrink-0">
                      <QrCode className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#009F2F]" strokeWidth={1.5} />
                    </div>
                    <span className="text-white text-[11px] sm:text-[14px] font-semibold">Track & Manage</span>
                  </div>

                  {/* Glowing Exclusive Offer Button */}
                  <div className="flex items-center gap-2 sm:gap-4 px-3 py-2 sm:px-5 sm:py-3.5 rounded-xl sm:rounded-2xl border border-[#009F2F]/40 bg-gradient-to-r from-[#009F2F]/20 to-transparent backdrop-blur-md hover:from-[#009F2F]/30 transition-colors cursor-pointer relative overflow-hidden">
                    <div className="absolute inset-0 bg-[#009F2F]/10 blur-xl pointer-events-none" />
                    <div className="relative w-7 h-7 sm:w-10 sm:h-10 rounded-full border border-[#009F2F]/50 bg-[#009F2F]/20 flex items-center justify-center shrink-0">
                      <BadgeCheck className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#009F2F]" strokeWidth={1.5} />
                    </div>
                    <span className="relative text-white text-[11px] sm:text-[14px] font-semibold">Exclusive offer</span>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-4 px-3 py-2 sm:px-5 sm:py-3.5 rounded-xl sm:rounded-2xl border border-white/10 bg-[#12161A]/80 backdrop-blur-md hover:bg-white/5 transition-colors cursor-pointer">
                    <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-full border border-[#009F2F]/30 bg-[#009F2F]/10 flex items-center justify-center shrink-0">
                      <QrCode className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#009F2F]" strokeWidth={1.5} />
                    </div>
                    <span className="text-white text-[11px] sm:text-[14px] font-semibold">Farmer Support</span>
                  </div>
                </div>

                {/* App Store Row Container */}
                <div className="w-full max-w-[500px] mx-auto lg:mx-0 bg-[#12161A]/80 border border-white/10 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 flex items-center justify-center mb-2 sm:mb-4">
                  <div className="flex items-center justify-center w-full sm:w-auto">
                    <div className="flex flex-col gap-2 w-[200px] sm:w-[240px]">
                      <a href="/download" className="bg-[#009F2F] hover:bg-[#008f2a] text-white text-center text-[14px] sm:text-[16px] font-semibold py-3 sm:py-4 rounded-xl transition-colors w-full shadow-[0_4px_20px_rgba(0,159,47,0.4)]">
                        Download App
                      </a>
                    </div>
                  </div>
                </div>

                {/* Stats Bar */}
                <div className="w-full max-w-[500px] mx-auto lg:mx-0 bg-[#0A0D10]/90 border border-white/5 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 lg:p-6 relative">
                  <div className="flex flex-row flex-wrap justify-between items-center gap-y-1.5 gap-x-1">
                    <div className="flex flex-col items-center flex-1">
                      <div className="text-[#009F2F] font-bold text-[13px] sm:text-[16px] lg:text-[18px] whitespace-nowrap">10 lac +</div>
                      <div className="text-white/40 text-[7.5px] lg:text-[9px] uppercase tracking-widest mt-0.5 text-center">Farmers</div>
                    </div>
                    <div className="w-px h-5 lg:h-8 bg-white/10" />
                    <div className="flex flex-col items-center flex-1">
                      <div className="text-[#009F2F] font-bold text-[13px] sm:text-[16px] lg:text-[18px] whitespace-nowrap">1.25 lac+</div>
                      <div className="text-white/40 text-[7.5px] lg:text-[9px] uppercase tracking-widest mt-0.5 text-center">Dealers</div>
                    </div>
                    <div className="w-px h-5 lg:h-8 bg-white/10" />
                    <div className="flex flex-col items-center flex-1">
                      <div className="text-[#009F2F] font-bold text-[13px] sm:text-[16px] lg:text-[18px]">100+</div>
                      <div className="text-white/40 text-[7.5px] lg:text-[9px] uppercase tracking-widest mt-0.5 text-center">Categories</div>
                    </div>
                    <div className="w-px h-5 lg:h-8 bg-white/10" />
                    <div className="flex flex-col items-center flex-1">
                      <div className="text-[#009F2F] font-bold text-[13px] sm:text-[16px] lg:text-[18px]">4.8★</div>
                      <div className="text-white/40 text-[7.5px] lg:text-[9px] uppercase tracking-widest mt-0.5 text-center">Rating</div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
