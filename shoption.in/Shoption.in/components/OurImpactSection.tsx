"use client";

export default function OurImpactSection() {
  const impacts = [
    {
      stat: "10,00,000+",
      title: "Farmers",
      description: "Trust and growing every day.",
    },
    {
      stat: "1,25,000+",
      title: "Dealer Partners",
      description: "Strong network across the country.",
    },
    {
      stat: "Pan India",
      title: "Presence",
      description: "Delivering solutions in every corner.",
    },
    {
      stat: "1 Million+",
      title: "Products Delivered",
      description: "Ensuring reliability every step of the way.",
    },
    {
      stat: "24x7",
      title: "Customer Support",
      description: "Always here for our farmers.",
    },
  ];

  return (
    <section className="relative w-full bg-[#090b0e] py-16 sm:py-24 lg:py-32 z-10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10 sm:mb-16">
          <h3 className="text-[#009F2F] text-[11px] sm:text-[13px] font-bold tracking-[0.1em] mb-2 sm:mb-4 flex items-center gap-2">
            04 <span className="uppercase text-[#009F2F]">OUR IMPACT</span>
          </h3>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-6 mb-12 sm:mb-20">
          {impacts.map((item, index) => {
            const isFifth = index === 4;
            return (
              <div
                key={index}
                className={isFifth ? "col-span-2 md:col-span-1 lg:col-span-1 flex justify-center items-center" : "col-span-1"}
              >
                <div
                  className={`relative aspect-square rounded-[24px] sm:rounded-[32px] overflow-hidden group bg-[#111318]/40 backdrop-blur-xl border border-white/10 flex flex-col items-center justify-center p-4 sm:p-6 text-center shadow-[0_4px_30px_rgba(0,0,0,0.5)] transition-transform duration-300 hover:-translate-y-2 ${isFifth ? "w-[calc(50%-6px)] sm:w-[calc(50%-8px)] md:w-full" : "w-full"}`}
                  style={{ borderBottom: "4px solid #00A63E" }}
                >
                  <div className="relative z-10 flex flex-col items-center justify-center">
                    <h4
                      className="text-[#00A63E] tracking-tight mb-2 sm:mb-4"
                      style={{
                        fontFamily: "var(--font-geist-sans, Geist, sans-serif)",
                        fontWeight: 700,
                        fontSize: "36px",
                        lineHeight: "40px",
                        textAlign: "center",
                        verticalAlign: "middle",
                      }}
                    >
                      {item.stat}
                    </h4>
                    <p className="text-white font-semibold text-[13px] sm:text-[15px] lg:text-[16px] mb-2 sm:mb-4">
                      {item.title}
                    </p>
                    <p className="text-[#8e95a0] text-[11px] sm:text-[13px] leading-relaxed max-w-[180px] mx-auto">
                      {item.description}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Text */}
        <div className="text-center px-4">
          <p className="text-white text-[15px] sm:text-[18px] lg:text-[22px] font-medium leading-relaxed max-w-[800px] mx-auto">
            Every achievement begins with the trust of our farmers, <br className="hidden md:block" />
            dealers, partners, and the people behind Shoption.
          </p>
        </div>
      </div>
    </section>
  );
}
