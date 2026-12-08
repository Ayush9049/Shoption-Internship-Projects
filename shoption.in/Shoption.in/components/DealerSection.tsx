import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, Download } from "lucide-react";
import { getWhatsappLinkAction } from "@/app/actions/settings";

export default async function DealerSection() {
  const whatsappLink = await getWhatsappLinkAction();
  return (
    <section id="dealer" className="relative w-full text-white">
      {/* Sticky-Stack Wrapper for Dealer Section */}
      <div className="relative w-full h-[400vh]">
        <div className="sticky top-[76px] lg:top-0 h-[calc(100vh-76px)] lg:h-screen z-0 overflow-hidden flex items-center justify-center py-2 lg:py-0">
          <div className="relative w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[24px] lg:rounded-[32px] overflow-hidden bg-[#0A0D10] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 h-[calc(100dvh-100px)] min-h-[560px] sm:min-h-[620px] lg:h-[720px] flex flex-col justify-between p-4 sm:p-6 lg:p-0">

              {/* Background Image with Fade Overlay */}
              <div className="absolute inset-0 z-0">
                <Image
                  src="/homepage/parallax_image3_bg.jpg"
                  alt="Dealer Background"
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
                    src="/homepage/dealer_farmer.png"
                    alt="Dealer and Farmer"
                    fill
                    className="object-cover object-top lg:object-center"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                  />
                </div>

                {/* Right Column - Content */}
                <div className="w-full lg:w-1/2 flex flex-col items-center justify-center text-center shrink-0 order-1 lg:order-2 px-2 sm:px-8 lg:px-16 pt-2 sm:pt-6 lg:pt-0">
                  <span className="text-[#009F2F] uppercase text-[14px] sm:text-[16px] font-bold tracking-[0.15em] mb-2 sm:mb-4">
                    DEALER GROWTH
                  </span>

                  <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full sm: lg: mb-3 sm:mb-6">
                    <span className="block text-white">Powering Dealer</span>
                    <span className="block"><span className="text-[#009F2F]">Growth</span> Across India.</span>
                  </h2>

                  <p className="text-[13px] sm:text-[15px] leading-[20px] sm:leading-[24px] text-white/65 max-w-[420px] mb-3 sm:mb-10">
                    Become part of a trusted dealer ecosystem with exclusive GBRU products, flexible credit, digital business tools, marketing support, and nationwide opportunities.
                  </p>

                  {/* CTA Row */}
                  <div className="flex flex-col sm:flex-row justify-between items-center w-full max-w-[460px] gap-6 sm:gap-4 mb-6 sm:mb-12 mt-2 sm:mt-0">
                    
                    {/* Left Side: App Store Buttons */}
                    <div className="flex flex-col items-center sm:items-start gap-3 sm:ml-8 lg:ml-12">
                        <a href="https://apps.apple.com/in/app/shoption-for-irrigation-shops/id1544284156" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between w-[160px] bg-black/80 border border-white/20 rounded-lg px-3 py-2 hover:bg-black hover:border-white/40 hover:scale-105 transition-all shadow-md hover:shadow-lg cursor-pointer group">
                          <div className="flex items-center gap-2">
                            <Image src="/appstore.svg" alt="App Store" width={20} height={20} className="shrink-0" />
                            <div className="flex flex-col items-start leading-[1]">
                              <span className="text-white/60 text-[8px]">Available on the</span>
                              <span className="text-white text-[11px] font-semibold group-hover:text-[#009F2F] transition-colors">App Store</span>
                            </div>
                          </div>
                          <Download className="w-4 h-4 text-white/50 group-hover:text-white transition-colors shrink-0" />
                        </a>
                        
                        <a href="https://play.google.com/store/apps/details?id=com.shoption.app" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between w-[160px] bg-black/80 border border-white/20 rounded-lg px-3 py-2 hover:bg-black hover:border-white/40 hover:scale-105 transition-all shadow-md hover:shadow-lg cursor-pointer group">
                          <div className="flex items-center gap-2">
                            <Image src="/playstore.svg" alt="Google Play" width={20} height={20} className="shrink-0" />
                            <div className="flex flex-col items-start leading-[1]">
                              <span className="text-white/60 text-[8px]">GET IT ON</span>
                              <span className="text-white text-[11px] font-semibold group-hover:text-[#009F2F] transition-colors">Google Play</span>
                            </div>
                          </div>
                          <Download className="w-4 h-4 text-white/50 group-hover:text-white transition-colors shrink-0" />
                        </a>
                    </div>

                    {/* Right Side: Explore NOVA */}
                    <div className="flex flex-col items-center justify-center sm:mr-8 lg:mr-12">
                      <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 group cursor-pointer">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#009F2F]/20 group-hover:border-[#009F2F]/50 transition-all shadow-lg backdrop-blur-sm overflow-hidden">
                          <Image src="/homepage/nova.png" alt="Nova Logo" width={64} height={64} className="object-cover rounded-full w-full h-full" />
                        </div>
                        <span className="text-white/80 text-[11px] sm:text-[13px] font-medium group-hover:text-white transition-colors text-center">Explore Nova</span>
                      </a>
                    </div>

                  </div>

                  {/* Stats Bar (Mirror Glass Effect) */}
                  <div className="w-full rounded-xl sm:rounded-2xl p-3 sm:p-6 bg-[#0A0D10]/60 backdrop-blur-xl border border-white/5 border-t-white/20 border-l-white/20 shadow-[0_8px_32px_rgba(0,0,0,0.3)] flex flex-row items-center justify-between gap-2 sm:gap-6">
                    <div className="flex flex-col">
                      <span className="text-[#009F2F] font-bold text-[14px] sm:text-[20px] lg:text-[24px] whitespace-nowrap">1.25 lac+</span>
                      <span className="text-white/40 text-[8px] sm:text-[9px] uppercase tracking-wider">Dealers</span>
                    </div>
                    <div className="w-px h-6 sm:h-8 bg-white/10" />
                    <div className="flex flex-col">
                      <span className="text-[#009F2F] font-bold text-[14px] sm:text-[20px] lg:text-[24px]">25+</span>
                      <span className="text-white/40 text-[8px] sm:text-[9px] uppercase tracking-wider">States</span>
                    </div>
                    <div className="w-px h-6 sm:h-8 bg-white/10" />
                    <div className="flex flex-col">
                      <span className="text-[#009F2F] font-bold text-[14px] sm:text-[20px] lg:text-[24px]">24x7</span>
                      <span className="text-white/40 text-[8px] sm:text-[9px] uppercase tracking-wider">Support</span>
                    </div>
                    <div className="w-px h-6 sm:h-8 bg-white/10 hidden sm:block" />
                    <div className="hidden sm:flex items-center gap-2 lg:gap-3">
                      <ShieldCheck className="w-4 h-4 lg:w-5 lg:h-5 text-[#009F2F]" />
                      <div className="flex flex-col leading-tight">
                        <span className="text-white text-[10px] lg:text-[11px] font-semibold">Trusted Network</span>
                        <span className="text-white/60 text-[9px] lg:text-[11px]">Growing Daily</span>
                      </div>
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
