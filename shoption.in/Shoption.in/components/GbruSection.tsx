import Image from "next/image";
import Link from "next/link";
import { Droplet, Shield, Cpu, Waves, Sun } from "lucide-react";

export default function GbruSection() {
  return (
    <section id="gbru" className="relative w-full text-white">
      {/* Sticky-Stack Wrapper for GBRU Section */}
      <div className="relative w-full h-[500vh]">
        <div className="sticky top-[76px] lg:top-0 h-[calc(100vh-76px)] lg:h-screen z-0 overflow-hidden flex items-center justify-center py-2 lg:py-0">
          <div className="relative w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[24px] lg:rounded-[32px] overflow-hidden bg-[#0A0D10] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 h-[calc(100dvh-100px)] min-h-[560px] sm:min-h-[620px] lg:h-[720px] flex flex-col justify-between p-4 sm:p-6 lg:p-0">

              {/* Background Image with Fade Overlay */}
              <div className="absolute inset-0 z-0">
                <Image
                  src="/homepage/parllax_image2_bg.jpg"
                  alt="GBRU Background"
                  fill
                  priority
                  className="object-cover object-top opacity-80 blur-md pointer-events-none"
                />
                {/* Lighter gradient so the image is highly visible but text remains readable */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0A0D10] via-[#0A0D10]/50 to-[#0A0D10]/10 pointer-events-none" />
              </div>

              <div className="relative z-10 w-full px-2 sm:px-8 lg:px-16 pt-2 sm:pt-6 lg:pt-20 pb-2 sm:pb-6 lg:pb-16 flex flex-col lg:flex-row items-stretch justify-start lg:justify-between gap-3 sm:gap-4 lg:gap-16 h-full">

                {/* Left Column - Content */}
                <div className="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left shrink-0 pb-1 sm:pb-4 lg:pb-16 self-center">
                  <span className="block w-full text-center lg:text-left lg:ml-16 text-[#009F2F] uppercase text-[13px] sm:text-[15px] font-bold tracking-[0.15em] mb-1 sm:mb-4">
                    IN-HOUSE INNOVATION
                  </span>

                  <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center lg:text-left w-full mb-2 sm:mb-6 lg:mb-12">
                    <span className="block text-white">Technology That</span>
                    <span className="block text-white">Works Where It</span>
                    <span className="block text-[#009F2F]">Matters Most.</span>
                  </h2>

                  <p className="text-[12px] sm:text-[15px] lg:text-[17px] leading-[18px] sm:leading-[24px] lg:leading-[28px] text-center lg:text-left text-white/65 max-w-[420px] mb-2 sm:mb-6 lg:mb-20 mx-auto lg:mx-0">
                    Every GBRU product is designed to solve real farming challenges—from managing water and protecting farms to automating everyday tasks. Reliable, durable, and built for Indian conditions.
                  </p>

                  {/* CTA Row */}
                  <div className="flex flex-wrap justify-center lg:justify-start items-center gap-2.5 sm:gap-4 mb-2 sm:mb-6 lg:mb-12 w-full lg:w-auto">
                    <Link
                      href="https://gbru.shoption.in/"
                      target="_blank"
                      className="bg-[#009F2F] text-white font-semibold text-[12px] sm:text-[13px] px-5 py-2 sm:px-6 sm:py-3 rounded-full hover:bg-[#008f2a] transition-colors"
                    >
                      Explore GBRU
                    </Link>
                  </div>

                  {/* Tag Pills Grid */}
                  <div className="w-full max-w-[500px]">
                    <div className="flex flex-wrap justify-center lg:justify-start gap-1.5 sm:gap-3 mb-1.5 sm:mb-3">
                      <div className="flex items-center gap-1.5 sm:gap-2 bg-[#009F2F]/10 border border-[#009F2F]/30 px-2.5 py-1 sm:px-4 sm:py-2 rounded-full">
                        <Droplet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#009F2F]" />
                        <span className="text-[#009F2F] text-[10px] sm:text-[13px] font-medium">Smart Irrigation</span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2 bg-white/5 border border-white/10 px-2.5 py-1 sm:px-4 sm:py-2 rounded-full">
                        <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/70" />
                        <span className="text-white/80 text-[10px] sm:text-[13px] font-medium">Farm Security</span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2 bg-white/5 border border-white/10 px-2.5 py-1 sm:px-4 sm:py-2 rounded-full">
                        <Cpu className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/70" />
                        <span className="text-white/80 text-[10px] sm:text-[13px] font-medium">Automation</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-center lg:justify-start gap-1.5 sm:gap-3">
                      <div className="flex items-center gap-1.5 sm:gap-2 bg-white/5 border border-white/10 px-2.5 py-1 sm:px-4 sm:py-2 rounded-full">
                        <Waves className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/70" />
                        <span className="text-white/80 text-[10px] sm:text-[13px] font-medium">Water Management</span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2 bg-white/5 border border-white/10 px-2.5 py-1 sm:px-4 sm:py-2 rounded-full">
                        <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/70" />
                        <span className="text-white/80 text-[10px] sm:text-[13px] font-medium">Solar Solutions</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column - Product Collage */}
                <div className="w-full lg:w-[55%] flex flex-1 min-h-[220px] sm:min-h-[300px] lg:min-h-0 items-center lg:items-end justify-center lg:justify-end relative mt-2 sm:mt-4 lg:mt-0">
                  <div className="relative w-full h-full min-h-[220px] sm:min-h-[300px] lg:h-[650px] max-w-[550px]">
                    <Image
                      src="/homepage/products.png"
                      alt="GBRU Products Showcase"
                      fill
                      className="object-contain object-center lg:object-right-bottom"
                      sizes="(max-width: 1024px) 100vw, 60vw"
                    />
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
