"use client";

import Image from "next/image";
import { ArrowRight, Phone } from "lucide-react";

export default function CtaSection() {
  return (
    <section className="relative w-full h-[600px] lg:h-[700px] flex items-center justify-center overflow-hidden z-10 bg-[#090b0e]">
      
      {/* Background Image */}
      <div className="absolute inset-0 w-full h-full z-0">
        <Image 
          src="/homepage/crop.jpg" 
          alt="Grow with Shoption" 
          fill 
          className="object-cover object-center"
        />
        {/* Top Fade (Optional to blend with section above) */}
        <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-[#090b0e] to-transparent pointer-events-none" />
        {/* Bottom Fade */}
        <div className="absolute bottom-0 inset-x-0 h-[60%] bg-gradient-to-t from-[#090b0e] to-transparent pointer-events-none" />
        {/* Global Dark Overlay for Text Readability */}
        <div className="absolute inset-0 bg-black/40 pointer-events-none" />
      </div>

      <div className="relative z-10 max-w-[900px] mx-auto px-4 text-center mt-20">
        
        <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full text-white lg: mb-6">
          Ready to <span className="text-[#00A63E]">Grow</span> with Shoption?
        </h2>

        <p className="text-white/80 text-[16px] lg:text-[18px] leading-[1.8] max-w-[700px] mx-auto mb-10">
          Join thousands of farmers and dealers building the future of Indian agriculture through trusted products, smart technology, and innovative solutions.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 lg:gap-6">
          
          <a href="https://gbru.shoption.in/" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-3 w-full sm:w-auto px-8 py-4 rounded-[16px] bg-white/5 backdrop-blur-md border border-[#00A63E]/50 hover:bg-[#00A63E]/10 transition-colors group">
            <span className="text-white font-semibold text-[15px]">Explore Products</span>
            <ArrowRight className="w-5 h-5 text-[#00A63E] transition-transform group-hover:translate-x-1" />
          </a>

        </div>
      </div>
    </section>
  );
}
