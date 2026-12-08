import Image from "next/image";

export default function IndustryRecognitionSection() {
  const gradientStyle = {
    background: "linear-gradient(180deg, #E6A147 0%, #F5CE75 62.02%, #FDE88F 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
    color: "transparent"
  };

  return (
    <section className="relative w-full bg-[#090b0e] py-16 sm:py-24 lg:py-32 z-10 overflow-hidden">
      {/* Background Effect (star/glow) - Mirrored & Zoomed Out */}
      <div className="absolute inset-0 w-full h-full opacity-30 pointer-events-none z-0">
        <Image
          src="/homepage/start_bg.jpg"
          alt="Background Glow"
          fill
          className="object-contain mix-blend-screen scale-x-[-1] opacity-70"
        />
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 mb-10 sm:mb-20 relative z-10">
        <h3 className="text-[#009F2F] text-[11px] sm:text-[13px] font-bold tracking-[0.1em] mb-2 sm:mb-4 flex items-center gap-2">
          02 <span className="uppercase text-[#009F2F]">INDUSTRY RECOGNITION</span>
        </h3>

        <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-left text-white mb-4 sm:mb-6">
          Recognized for <br /> Innovation
        </h2>

        <p className="text-white/60 text-[13px] sm:text-[15px] leading-[20px] sm:leading-[26px] max-w-[500px]">
          Our dedication to quality, innovation, and customer satisfaction has earned
          recognition from respected industry organizations.
        </p>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-12 sm:gap-20 lg:gap-32 relative z-10">

        {/* Row 1 */}
        <div className="flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-8">

          {/* Image */}
          <div className="relative w-full lg:w-[45%] aspect-[4/3] rounded-[24px] sm:rounded-[32px] overflow-hidden border border-white/10 shadow-[0_0_50px_rgba(0,255,0,0.05)]">
            <Image
              src="/homepage/award.jpg"
              alt="17th Agriculture Leadership Conclave"
              fill
              className="object-cover"
            />
            {/* Very faint green glow at bottom like the screenshot */}
            <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-[#009F2F]/20 to-transparent pointer-events-none" />
          </div>

          {/* Wreath Content */}
          <div className="relative w-full lg:w-[55%] flex justify-center">
            <div className="relative w-full max-w-[760px] h-[200px] sm:h-[280px] lg:h-[360px] flex items-center justify-center">

              {/* Left Feather */}
              <div className="absolute left-0 top-0 bottom-0 w-[50px] sm:w-[80px] lg:w-[130px] z-0">
                <Image
                  src="/homepage/single_feather.png"
                  alt="Left Wreath"
                  fill
                  className="object-contain object-left drop-shadow-[0_0_15px_rgba(230,161,71,0.2)]"
                />
              </div>

              {/* Text */}
              <div className="relative z-10 flex flex-col items-center justify-center text-center px-8 sm:px-16 lg:px-24 w-full">
                <h4
                  className="text-[15px] sm:text-[20px] lg:text-[28px] font-bold mb-2 sm:mb-4 tracking-wide whitespace-normal sm:whitespace-nowrap"
                  style={gradientStyle}
                >
                  Startup Leadership Award
                </h4>
                <p
                  className="font-semibold text-[13px] sm:text-[15px] lg:text-[20px] mb-2 sm:mb-4 whitespace-normal sm:whitespace-nowrap"
                  style={gradientStyle}
                >
                  17th Agriculture Leadership Conclave
                </p>
                <p
                  className="text-[12px] sm:text-[14px] lg:text-[18px] font-medium"
                  style={gradientStyle}
                >
                  Year- 2026
                </p>
              </div>

              {/* Right Feather (Mirrored) */}
              <div className="absolute right-0 top-0 bottom-0 w-[50px] sm:w-[80px] lg:w-[130px] z-0">
                <Image
                  src="/homepage/single_feather.png"
                  alt="Right Wreath"
                  fill
                  className="object-contain object-right scale-x-[-1] drop-shadow-[0_0_15px_rgba(230,161,71,0.2)]"
                />
              </div>

            </div>
          </div>
        </div>

        {/* Row 2 */}
        <div className="flex flex-col lg:flex-row-reverse items-center justify-between gap-8 lg:gap-8">

          {/* Image */}
          <div className="relative w-full lg:w-[45%] aspect-[4/3] rounded-[24px] sm:rounded-[32px] overflow-hidden border border-white/10 shadow-[0_0_50px_rgba(0,255,0,0.05)]">
            <Image
              src="/homepage/sharad_sir_award.png"
              alt="Best Entrepreneur of The Year"
              fill
              className="object-cover"
            />
            <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-[#009F2F]/20 to-transparent pointer-events-none" />
          </div>

          {/* Wreath Content */}
          <div className="relative w-full lg:w-[55%] flex justify-center">
            <div className="relative w-full max-w-[760px] h-[200px] sm:h-[280px] lg:h-[360px] flex items-center justify-center">

              {/* Left Feather */}
              <div className="absolute left-0 top-0 bottom-0 w-[50px] sm:w-[80px] lg:w-[130px] z-0">
                <Image
                  src="/homepage/single_feather.png"
                  alt="Left Wreath"
                  fill
                  className="object-contain object-left drop-shadow-[0_0_15px_rgba(230,161,71,0.2)]"
                />
              </div>

              {/* Text */}
              <div className="relative z-10 flex flex-col items-center justify-center text-center px-8 sm:px-16 lg:px-24 w-full">
                <h4
                  className="text-[15px] sm:text-[20px] lg:text-[28px] font-bold mb-2 sm:mb-4 tracking-wide whitespace-normal sm:whitespace-nowrap"
                  style={gradientStyle}
                >
                  Best Entrepreneur of The Year
                </h4>
                <p
                  className="font-semibold text-[13px] sm:text-[15px] lg:text-[20px] mb-2 sm:mb-4 whitespace-normal sm:whitespace-nowrap"
                  style={gradientStyle}
                >
                  Award in AgriTech
                </p>
                <p
                  className="text-[12px] sm:text-[14px] lg:text-[18px] font-medium"
                  style={gradientStyle}
                >
                  Year- 2025
                </p>
              </div>

              {/* Right Feather (Mirrored) */}
              <div className="absolute right-0 top-0 bottom-0 w-[50px] sm:w-[80px] lg:w-[130px] z-0">
                <Image
                  src="/homepage/single_feather.png"
                  alt="Right Wreath"
                  fill
                  className="object-contain object-right scale-x-[-1] drop-shadow-[0_0_15px_rgba(230,161,71,0.2)]"
                />
              </div>

            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
