"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import FooterSection from "@/components/FooterSection";
import GalleryGridSection from "@/components/GalleryGridSection";
import GalleryValuesSection from "@/components/GalleryValuesSection";
import GalleryCtaSection from "@/components/GalleryCtaSection";

export default function GalleryPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <main className="min-h-screen bg-[#050608] flex flex-col">
      
      {/* Header / Navbar */}
      <header className="fixed top-0 inset-x-0 h-[80px] z-[100] bg-black/60 backdrop-blur-md border-b border-white/5 flex items-center">
        <div className="w-full max-w-[1400px] mx-auto px-6 lg:px-10 flex items-center justify-between">
          
          {/* Logo */}
          <Link href="/" className="relative w-[140px] h-[40px]">
            <Image 
              src="/homepage/logo.png" 
              alt="Shoption" 
              fill 
              className="object-contain object-left" 
            />
          </Link>

          {/* Navigation */}
          <nav className="hidden lg:flex items-center gap-8">
            <Link href="/" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">Home</Link>
            <Link href="/#gbru" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">GBRU</Link>
            <Link href="/#dealer" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">Dealer Program</Link>
            <Link href="/#farmer" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">Farmer Program</Link>
            <Link href="/#nova" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">NOVA</Link>
            <Link href="/about" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">About</Link>
            <Link href="/gallery" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">Gallery</Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-4 lg:gap-6">
            <a href="/#download-app" className="hidden sm:block bg-[#00A63E] hover:bg-[#009035] text-white px-6 py-2.5 rounded-full text-[14px] font-medium transition-colors">
              Download App
            </a>
            {/* Mobile Menu Icon */}
            <button 
              className="lg:hidden text-white p-2"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-[100%] left-0 w-full bg-[#071a0e]/95 backdrop-blur-md border-b border-white/5 py-6 px-6 flex flex-col gap-5 z-[100]">
            <Link href="/" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Home</Link>
            <Link href="/#gbru" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>GBRU</Link>
            <Link href="/#dealer" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Dealer Program</Link>
            <Link href="/#farmer" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Farmer Program</Link>
            <Link href="/#nova" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>NOVA</Link>
            <Link href="/about" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>About</Link>
            <Link href="/gallery" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Gallery</Link>
            
            <div className="w-full h-[1px] bg-white/10 my-2" />
            
            <a
              href="/#download-app"
              className="bg-[#00A63E] text-center text-white font-semibold text-[15px] px-6 py-3 rounded-full hover:bg-[#009035] transition-colors mt-2"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              Download App
            </a>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative w-full h-screen min-h-[750px] flex items-center pt-[80px]">
        {/* Background Image */}
        <div className="absolute inset-0 w-full h-full z-0">
          <Image 
            src="/homepage/award_mask.png" 
            alt="Moments That Build Our Journey" 
            fill 
            className="object-cover object-[75%_center] lg:object-center brightness-125"
            priority 
          />
        </div>
        
        {/* Dark Gradient Overlay for Left Side */}
        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-[#050608]/60 via-[#050608]/20 to-transparent z-10 pointer-events-none" />

        {/* Content Container */}
        <div className="relative z-20 w-full max-w-[1400px] mx-auto px-6 lg:px-10 h-full flex flex-col justify-center">
          <div className="max-w-[600px] flex flex-col gap-5 sm:gap-6 mt-12 sm:mt-0">
            <span className="text-[#00A63E] font-bold text-[13px] sm:text-[15px] uppercase tracking-[0.25em]">
              GALLERY
            </span>
            
            <h1 className="text-white text-[32px] sm:text-[42px] lg:text-[48px] leading-[1.2] font-semibold">
              Moments That Build<br />Our Journey
            </h1>
            
            <p className="text-white/95 font-medium drop-shadow-md text-[15px] sm:text-[16px] leading-relaxed max-w-[500px]">
              Explore the people, innovation, technology, products and partnerships that define the future of sustainable precision agriculture across the landscape of India.
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-4 mt-6">
              <Link href="#" className="bg-white/5 hover:bg-white/10 backdrop-blur-xl border border-white/10 rounded-[20px] p-6 flex flex-col justify-center w-full sm:w-[220px] transition-all group shadow-2xl">
                <span className="text-[#00A63E] font-semibold text-[16px] mb-1 group-hover:text-[#00C248] transition-colors">Our Journey</span>
                <span className="text-white font-medium text-[15px] uppercase tracking-[0.1em]">PHOTOS</span>
              </Link>
              <Link href="#" className="bg-white/5 hover:bg-white/10 backdrop-blur-xl border border-white/10 rounded-[20px] p-6 flex flex-col justify-center w-full sm:w-[220px] transition-all group shadow-2xl">
                <span className="text-[#00A63E] font-semibold text-[16px] mb-1 group-hover:text-[#00C248] transition-colors">Across</span>
                <span className="text-white font-medium text-[15px] uppercase tracking-[0.1em]">INDIA</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <GalleryGridSection />

      <GalleryValuesSection />

      <GalleryCtaSection />

      <FooterSection />
    </main>
  );
}
