"use client";

import { useRef } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function TrustAndImpactSection() {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = window.innerWidth < 768 ? 296 : 380; // roughly one card width; CSS scroll-snap handles exact alignment
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth"
      });
    }
  };

  return (
    <section className="relative w-full bg-[#090b0e] py-24 z-10 flex flex-col items-center">
      {/* Top Header */}
      <div className="relative z-20 flex flex-col items-center text-center px-6 lg:px-16 w-full max-w-[1280px] mx-auto mb-28">
        <h3 className="text-[#009F2F] uppercase text-[13px] font-bold tracking-[0.15em] mb-4">
          TRUST & IMPACT
        </h3>
        
        <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full lg: text-white mb-6">
          Growing Together with <br className="hidden sm:block" />
          Farmers Across India.
        </h2>

        <p className="text-white/60 text-[15px] leading-[26px] max-w-[640px]">
          Every milestone reflects the trust of our customers, the dedication of our team, 
          and our commitment to building innovative agricultural solutions for the future.
        </p>
      </div>

      {/* Carousel Header */}
      <div className="w-full max-w-[1280px] mx-auto px-4 lg:px-8 flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-6">
        <div className="max-w-[540px]">
          <h3 className="text-[#009F2F] text-[13px] font-bold tracking-[0.1em] mb-4 flex items-center gap-2">
            01 <span className="uppercase text-[#009F2F]">CUSTOMER COMMUNITY</span>
          </h3>
          <h3 className="text-white font-bold text-[32px] lg:text-[40px] leading-[1.1] tracking-[-0.5px] mb-4">
            Trusted by Thousands of Farmers
          </h3>
          <p className="text-white/60 text-[15px] leading-[24px]">
            Every smile, every installation, and every successful harvest represents the trust farmers place in Shoption and GBRU products.
          </p>
        </div>
        
        {/* Navigation Arrows */}
        <div className="flex items-center gap-3 shrink-0">
          <button 
            onClick={() => scroll("left")}
            className="w-12 h-12 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors cursor-pointer text-white/70 hover:text-white"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button 
            onClick={() => scroll("right")}
            className="w-12 h-12 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors cursor-pointer text-white/70 hover:text-white"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Image Track */}
      <div className="w-full max-w-[1280px] mx-auto px-4 lg:px-8 relative">
        <div 
          ref={scrollRef}
          className="flex gap-4 lg:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth hide-scrollbar"
        >
          {Array.from({ length: 10 }).map((_, i) => (
            <div 
              key={i} 
              className="relative w-[280px] lg:w-[calc(33.333%-1rem)] aspect-square shrink-0 snap-start rounded-[24px] lg:rounded-[32px] overflow-hidden shadow-lg border border-white/5 group"
            >
              <Image 
                src={`/homepage/farmer_review (${i + 1}).jpg`} 
                alt={`Farmer Review ${i + 1}`} 
                fill 
                className="object-cover transition-transform duration-700 group-hover:scale-105" 
                sizes="(max-width: 768px) 280px, 400px"
              />
              <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors duration-500 pointer-events-none" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
