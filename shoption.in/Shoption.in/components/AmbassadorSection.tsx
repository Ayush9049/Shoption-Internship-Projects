import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, Gift, GraduationCap, Trophy } from "lucide-react";

export default function AmbassadorSection() {
  return (
    <section id="ambassador" className="relative w-full text-white">
      {/* Sticky-Stack Wrapper */}
      <div className="relative w-full h-screen">
        <div className="sticky top-[76px] lg:top-0 h-[calc(100vh-76px)] lg:h-screen z-0 overflow-hidden flex items-center justify-center py-2 lg:py-0">
          <div className="relative w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[24px] lg:rounded-[32px] overflow-hidden bg-[#06080A] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 h-[calc(100dvh-100px)] min-h-[560px] sm:min-h-[620px] lg:h-[720px] flex flex-col justify-between p-4 sm:p-6 lg:p-0">

              {/* Background Image and Glows for Ambience */}
              <div className="absolute inset-0 pointer-events-none z-0">
                <Image
                  src="/homepage/parallax_image3_bg.jpg"
                  alt="Background"
                  fill
                  priority
                  className="object-cover object-center -scale-x-100 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0A0D10]/40 via-[#0A0D10]/80 to-[#0A0D10]" />
                <div className="absolute top-[20%] left-[10%] w-[40%] h-[40%] bg-[#009F2F]/20 blur-[120px] rounded-full" />
              </div>

              {/* Right Column Image (Absolutely positioned to cover full card height) */}
              <div className="absolute inset-0 lg:left-auto lg:right-0 w-full lg:w-[55%] h-full z-0 pointer-events-none">
                <div
                  className="absolute inset-0 hidden lg:block"
                  style={{
                    WebkitMaskImage: "linear-gradient(to left, black 50%, transparent 100%)",
                    maskImage: "linear-gradient(to left, black 50%, transparent 100%)"
                  }}
                >
                  <Image
                    src="/homepage/farmer_scanning.png"
                    alt="Farmer Scanning Box"
                    fill
                    className="object-cover object-center"
                    sizes="(max-width: 1024px) 100vw, 60vw"
                  />
                </div>

                {/* Mobile version (fades up from bottom instead) */}
                <div className="absolute inset-0 lg:hidden"
                  style={{
                    WebkitMaskImage: "linear-gradient(to top, black 30%, transparent 90%)",
                    maskImage: "linear-gradient(to top, black 30%, transparent 90%)"
                  }}
                >
                  <Image
                    src="/homepage/farmer_scanning.png"
                    alt="Farmer Scanning Box"
                    fill
                    className="object-cover object-center opacity-50 sm:opacity-40"
                    sizes="100vw"
                  />
                  {/* Dark overlay to further dull the background for better text contrast */}
                  <div className="absolute inset-0 bg-black/30" />
                </div>
              </div>

              {/* Main Content Area (Text and Footer stacked) */}
              <div className="relative w-full h-full flex flex-col justify-between z-10 pointer-events-none">

                {/* Left Column - Text Content */}
                <div className="w-full lg:w-[45%] flex flex-col items-center justify-center px-2 sm:px-8 lg:px-16 pt-2 sm:pt-12 lg:pt-0 flex-1 pointer-events-auto">
                  <div className="w-full max-w-[480px] flex flex-col items-center">
                    <span className="text-[#009F2F] uppercase text-[11px] sm:text-[15px] font-bold tracking-[0.15em] mb-2 sm:mb-6 block text-center">
                      BRAND AMBASSADOR PROGRAM
                    </span>

                    <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full sm: lg: mb-3 sm:mb-8">
                      <span className="block text-white">Help Farmers.</span>
                      <span className="block text-[#009F2F]">Earn Rewards.</span>
                      <span className="block text-white">Grow Together.</span>
                    </h2>

                    <p className="text-center text-[13px] sm:text-[15px] lg:text-[17px] leading-[20px] sm:leading-[26px] lg:leading-[28px] text-white/65 mb-3 sm:mb-10 max-w-[440px]">
                      Become a trusted Shoption Brand Ambassador and help fellow farmers discover better agricultural products and technology. Earn rewards, recognition, and exclusive benefits for every successful referral.
                    </p>

                  </div>
                </div>

                {/* Bottom Footer Bar (Left aligned) */}
                <div className="relative z-30 w-full lg:w-[65%] px-2 sm:px-8 lg:px-16 pb-2 sm:pb-8 lg:pb-12 mt-auto pointer-events-auto">
                  <div className="w-full bg-[#0A0D10]/40 backdrop-blur-xl border border-white/10 border-t-white/20 rounded-xl sm:rounded-2xl p-3 sm:p-5 lg:p-4 grid grid-cols-2 lg:flex lg:flex-row items-center justify-between gap-2.5 sm:gap-4 shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
                    {/* Item 1 */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <Image src="/homepage/trusted_community.png" alt="Trusted Community" width={18} height={18} className="object-contain sm:w-5 sm:h-5" />
                      <span className="text-white font-semibold text-[11px] sm:text-[12px] lg:text-[13px]">Trusted Community</span>
                    </div>

                    {/* Item 2 */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <Image src="/homepage/rewards_programme.png" alt="Rewards Program" width={18} height={18} className="object-contain sm:w-5 sm:h-5" />
                      <span className="text-white font-semibold text-[11px] sm:text-[12px] lg:text-[13px]">Rewards Program</span>
                    </div>

                    {/* Item 3 */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <Image src="/homepage/learning_support.png" alt="Learning Support" width={18} height={18} className="object-contain sm:w-5 sm:h-5" />
                      <span className="text-white font-semibold text-[11px] sm:text-[12px] lg:text-[13px]">Learning Support</span>
                    </div>

                    {/* Item 4 */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#009F2F]" strokeWidth={2.5} />
                      <span className="text-white font-semibold text-[11px] sm:text-[12px] lg:text-[13px]">Farmer Success</span>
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
