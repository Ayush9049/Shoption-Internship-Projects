import Image from "next/image";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export default function DealerCreditSection() {
  return (
    <section id="credit" className="relative w-full text-white">
      {/* Sticky-Stack Wrapper for Dealer Credit Section */}
      <div className="relative w-full h-[300vh]">
        <div className="sticky top-[76px] lg:top-0 h-[calc(100vh-76px)] lg:h-screen z-0 overflow-hidden flex items-center justify-center py-2 lg:py-0">
          <div className="relative w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[24px] lg:rounded-[32px] overflow-hidden bg-[#0A0D10] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 h-[calc(100dvh-100px)] min-h-[560px] sm:min-h-[620px] lg:h-[720px] flex flex-col justify-between p-4 sm:p-6 lg:p-0">

              {/* Background Image with Fade Overlay */}
              <div className="absolute inset-0 z-0">
                <Image
                  src="/homepage/parallax_image3_bg.jpg"
                  alt="Dealer Credit Background"
                  fill
                  priority
                  className="object-cover object-center pointer-events-none"
                />
                {/* Dark gradient on the left for text readability, fading to transparent on the right */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0A0D10]/95 via-[#0A0D10]/80 to-transparent pointer-events-none" />
              </div>

              <div className="relative z-10 w-full px-2 sm:px-8 lg:px-16 pt-2 sm:pt-6 lg:pt-20 pb-2 sm:pb-6 lg:pb-16 flex flex-col lg:flex-row items-center justify-start lg:justify-between gap-3 sm:gap-4 lg:gap-8 h-full">

                {/* Left Column - Content */}
                <div className="w-full lg:w-1/2 flex flex-col items-center justify-center shrink-0 z-20">
                  <div className="w-full max-w-[420px] flex flex-col">
                    <span className="text-center text-[#009F2F] uppercase text-[11px] sm:text-[15px] font-bold tracking-[0.15em] mb-1 sm:mb-2">
                      EXCLUSIVE DEALER CREDIT
                    </span>

                    <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full sm: lg: mb-2 sm:mb-6 lg:mb-20">
                      <span className="block text-white">Grow Bigger with</span>
                      <span className="block text-[#009F2F]">Dealer Credit.</span>
                    </h2>

                    <p className="text-center text-[12px] sm:text-[16px] lg:text-[19px] leading-[18px] sm:leading-[26px] lg:leading-[32px] text-white/65 mb-2 sm:mb-4">
                      Access exclusive credit facilities designed for<br className="hidden lg:block" />
                      verified Shoption dealers. Scale your inventory<br className="hidden lg:block" />
                      and empower your local agricultural community<br className="hidden lg:block" />
                      with flexible financing.
                    </p>

                    <p className="text-center text-[11px] sm:text-[14px] lg:text-[15px] leading-[16px] sm:leading-[24px] text-white/90 mb-2 sm:mb-6">
                      Customer pre-approved. Activation URL is available.
                    </p>

                    {/* CTA */}
                    <div className="mb-2 sm:mb-4 flex justify-center">
                      <Link
                        href="https://credithai.com/"
                        target="_blank"
                        className="bg-[#009F2F] text-white font-semibold text-[12px] sm:text-[14px] px-5 py-2 sm:px-8 sm:py-3.5 rounded-full hover:bg-[#008f2a] transition-colors shadow-lg inline-block"
                      >
                        Apply for Credit
                      </Link>
                    </div>

                    {/* Trust Badges */}
                    <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 mt-1 sm:mt-2">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#009F2F]" />
                        <span className="text-white/80 text-[11px] sm:text-[13px] font-medium">Verified Dealers Only</span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#009F2F]" />
                        <span className="text-white/80 text-[11px] sm:text-[13px] font-medium">48h Approval Cycle</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column - Image & Hindi Text */}
                <div className="w-full lg:w-1/2 flex flex-col items-center justify-center relative mt-1 sm:mt-3 lg:mt-0 z-10 shrink-0">
                  <div className="relative w-full max-w-[280px] sm:max-w-[360px] lg:max-w-[400px] h-[210px] sm:h-[280px] lg:h-[450px] my-1 sm:my-2">
                    <Image
                      src="/homepage/shoption_mobile.png"
                      alt="Shoption Mobile App Credit"
                      fill
                      className="object-contain object-center lg:object-bottom"
                      sizes="(max-width: 1024px) 100vw, 50vw"
                    />
                  </div>
                  <div className="text-center font-sans font-bold text-white text-[12px] sm:text-[16px] lg:text-[26px] leading-[1.25] drop-shadow-xl shrink-0 pb-1 sm:pb-3">
                    <span className="block">दुकानदारों के लिए क्रेडिट</span>
                    <span className="block">अब केवल 5 मिनट में उपलब्ध</span>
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
