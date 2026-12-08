import React from 'react';
import Image from 'next/image';
import Link from 'next/link';

export default function GalleryCtaSection() {
  return (
    <section className="relative w-full h-[500px] sm:h-[600px] flex items-center justify-center overflow-hidden border-t border-white/5">
      {/* Background Image */}
      <div className="absolute inset-0 z-0 bg-[#050608]">
        <Image 
          src="/homepage/farmer_sunset.png" 
          alt="Farmer at sunset looking over field" 
          fill 
          className="object-cover object-[70%_center] lg:object-center opacity-90"
          priority
        />
        {/* Gradient Mask: Fades to black on the left to blend with the previous section, and slightly at the bottom */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#050608] via-[#050608]/30 to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050608] via-transparent to-transparent z-10 pointer-events-none" />
      </div>

      {/* Content */}
      <div className="relative z-20 flex flex-col items-center justify-center text-center px-6 w-full max-w-[1400px] mx-auto">
        <h2 className="text-white text-[28px] sm:text-[36px] lg:text-[42px] font-semibold leading-[1.3] mb-10 drop-shadow-md">
          Together, We're Building the<br />Future of Agriculture
        </h2>
        
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          <a 
            href="https://gbru.in"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[#00A63E] hover:bg-[#009035] text-white px-8 sm:px-10 py-3.5 sm:py-4 rounded-full font-medium text-[15px] sm:text-[16px] transition-all shadow-[0_4px_20px_rgba(0,166,62,0.3)] hover:shadow-[0_6px_25px_rgba(0,166,62,0.4)]"
          >
            Explore Products
          </a>
          
          <Link 
            href="/support#contact"
            className="bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 text-white px-8 sm:px-10 py-3.5 sm:py-4 rounded-full font-medium text-[15px] sm:text-[16px] transition-all shadow-lg"
          >
            Contact Us
          </Link>
        </div>
      </div>
    </section>
  );
}
