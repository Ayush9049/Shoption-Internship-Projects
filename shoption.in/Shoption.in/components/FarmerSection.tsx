import Image from "next/image";
import Link from "next/link";
import { Smartphone, BarChart2, Headset, Truck } from "lucide-react";
import { getWhatsappLinkAction } from "@/app/actions/settings";

export default async function FarmerSection() {
  const whatsappLink = await getWhatsappLinkAction();

  return (
    <section id="farmer" className="relative w-full text-white">
      {/* Sticky-Stack Wrapper for Farmer Section */}
      <div className="relative w-full h-[200vh]">
        <div className="sticky top-[76px] lg:top-0 h-[calc(100vh-76px)] lg:h-screen z-0 overflow-hidden flex items-center justify-center py-2 lg:py-0">
          <div className="relative w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[24px] lg:rounded-[32px] overflow-hidden bg-[#0A0D10] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 h-[calc(100dvh-100px)] min-h-[560px] sm:min-h-[620px] lg:h-[720px] flex flex-col justify-between p-4 sm:p-6 lg:p-0">

              {/* Background Image with Fade Overlay */}
              <div className="absolute inset-0 z-0">
                <Image
                  src="/homepage/parallax_image3_bg.jpg"
                  alt="Farmer Background"
                  fill
                  priority
                  className="object-cover object-center pointer-events-none"
                />
                {/* Lighter gradient so the image is highly visible but text remains readable */}
                <div className="absolute inset-0 bg-gradient-to-l from-[#0A0D10]/95 via-[#0A0D10]/40 to-transparent pointer-events-none" />
              </div>

              <div className="relative z-10 w-full flex flex-col lg:flex-row items-center justify-between h-full">

                {/* Left Column - Image (Full Bleed with Fade Mask) */}
                <div
                  className="w-full lg:w-1/2 relative flex-1 min-h-[180px] sm:min-h-[260px] lg:h-full order-2 lg:order-1 mt-2 lg:mt-0 overflow-hidden [mask-image:linear-gradient(to_top,black_80%,transparent_100%)] lg:[mask-image:linear-gradient(to_right,black_60%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_top,black_80%,transparent_100%)] lg:[-webkit-mask-image:linear-gradient(to_right,black_60%,transparent_100%)]"
                >
                  <Image
                    src="/homepage/smiling_farmer.png"
                    alt="Smiling Farmer"
                    fill
                    className="object-cover object-[80%_center] -scale-x-100"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                  />
                </div>

                {/* Right Column - Content */}
                <div className="w-full lg:w-1/2 flex flex-col items-center justify-center shrink-0 order-1 lg:order-2 px-2 sm:px-8 lg:px-16 pt-2 sm:pt-6 lg:pt-0 z-20">
                  <div className="w-full max-w-[480px] flex flex-col">
                    <span className="text-center text-[#009F2F] uppercase text-[11px] sm:text-[15px] font-bold tracking-[0.15em] mb-2 sm:mb-4">
                      FOR FARMER
                    </span>

                    <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full sm: lg: mb-3 sm:mb-8">
                      <span className="block text-white">Everything You Need</span>
                      <span className="block text-white">for <span className="text-[#009F2F]">Better</span> Farming.</span>
                    </h2>

                    <p className="text-center sm:text-left text-[13px] sm:text-[15px] leading-[20px] sm:leading-[24px] text-white/65 mb-3 sm:mb-10 max-w-[420px] mx-auto">
                      Discover trusted agricultural products, watch installation videos, scan QR codes, register warranties, and access expert support all from one platform.
                    </p>

                    {/* 2x2 Feature Grid */}
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 w-full max-w-[460px] mx-auto">
                      {/* Card 1 */}
                      <div className="flex items-center gap-2.5 sm:gap-4 bg-[#0A0D10]/60 backdrop-blur-xl border border-white/5 border-t-white/20 border-l-white/20 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
                        <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-[#2ecc71] to-[#009F2F] flex items-center justify-center shrink-0 shadow-lg">
                          <Smartphone className="w-4.5 h-4.5 sm:w-6 sm:h-6 text-white" strokeWidth={2.5} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-white text-[12px] sm:text-[13px] font-semibold">Mobile Access</span>
                          <span className="text-white/50 text-[9px] sm:text-[10px] leading-tight mt-0.5">Order anytime</span>
                        </div>
                      </div>

                      {/* Card 2 */}
                      <div className="flex items-center gap-2.5 sm:gap-4 bg-[#0A0D10]/60 backdrop-blur-xl border border-white/5 border-t-white/20 border-l-white/20 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
                        <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-[#2ecc71] to-[#009F2F] flex items-center justify-center shrink-0 shadow-lg">
                          <BarChart2 className="w-4.5 h-4.5 sm:w-6 sm:h-6 text-white" strokeWidth={2.5} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-white text-[12px] sm:text-[13px] font-semibold">Analytics</span>
                          <span className="text-white/50 text-[9px] sm:text-[10px] leading-tight mt-0.5">Track efficiency</span>
                        </div>
                      </div>

                      {/* Card 3 */}
                      <div className="flex items-center gap-2.5 sm:gap-4 bg-[#0A0D10]/60 backdrop-blur-xl border border-white/5 border-t-white/20 border-l-white/20 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
                        <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-[#2ecc71] to-[#009F2F] flex items-center justify-center shrink-0 shadow-lg">
                          <Headset className="w-4.5 h-4.5 sm:w-6 sm:h-6 text-white" strokeWidth={2.5} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-white text-[12px] sm:text-[13px] font-semibold">24/7 Support</span>
                          <span className="text-white/50 text-[9px] sm:text-[10px] leading-tight mt-0.5">Expert guidance</span>
                        </div>
                      </div>

                      {/* Card 4 */}
                      <div className="flex items-center gap-2.5 sm:gap-4 bg-[#0A0D10]/60 backdrop-blur-xl border border-white/5 border-t-white/20 border-l-white/20 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
                        <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-[#2ecc71] to-[#009F2F] flex items-center justify-center shrink-0 shadow-lg">
                          <Truck className="w-4.5 h-4.5 sm:w-6 sm:h-6 text-white" strokeWidth={2.5} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-white text-[12px] sm:text-[13px] font-semibold">Fast Delivery</span>
                          <span className="text-white/50 text-[9px] sm:text-[10px] leading-tight mt-0.5">Prompt shipping</span>
                        </div>
                      </div>
                    </div>

                    {/* Explore Buttons */}
                    <div className="flex flex-row justify-center sm:justify-center gap-8 lg:gap-12 w-full max-w-[460px] mx-auto mt-6 sm:mt-8">
                      <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 group cursor-pointer">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#009F2F]/20 group-hover:border-[#009F2F]/50 transition-all shadow-lg backdrop-blur-sm overflow-hidden">
                          <Image src="/homepage/nova.png" alt="Nova Logo" width={64} height={64} className="object-cover rounded-full w-full h-full" />
                        </div>
                        <span className="text-white/80 text-[11px] sm:text-[13px] font-medium group-hover:text-white transition-colors">Explore Nova</span>
                      </a>

                      <a href="https://gbru.shoption.in/" target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 group cursor-pointer">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#009F2F]/20 group-hover:border-[#009F2F]/50 transition-all shadow-lg backdrop-blur-sm">
                          <Image src="/homepage/gbru.png" alt="GBRU Logo" width={32} height={32} className="object-contain sm:w-[40px] sm:h-[40px]" />
                        </div>
                        <span className="text-white/80 text-[11px] sm:text-[13px] font-medium group-hover:text-white transition-colors">Explore GBRU</span>
                      </a>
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
