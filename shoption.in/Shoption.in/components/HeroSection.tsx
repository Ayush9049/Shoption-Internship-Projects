"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export default function HeroSection() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-[100] w-full bg-[#071a0e]/90 backdrop-blur-md py-5 px-6 lg:px-16 border-b border-white/5">
        <div className="mx-auto w-full max-w-[1280px] flex flex-row justify-between items-center">
          <Link href="/" className="flex items-center gap-2" onClick={() => { window.scrollTo(0, 0); window.history.pushState(null, '', '/'); }}>
            <Image
              src="/homepage/logo.png"
              alt="Shoption Logo"
              width={140}
              height={40}
              className="object-contain w-[120px] lg:w-[160px]"
            />
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-8">
            <Link href="/" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors" onClick={() => { window.scrollTo(0, 0); window.history.pushState(null, '', '/'); }}>Home</Link>
            <a href="/#gbru" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">GBRU</a>
            <a href="/#dealer" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">Dealer Program</a>
            <a href="/#farmer" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">Farmer Program</a>
            <a href="/#nova" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">NOVA</a>
            <Link href="/about" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">About</Link>
            <Link href="/gallery" className="text-[#DDE5D899] font-sans font-medium text-[14px] leading-[14px] tracking-[0.28px] align-middle hover:text-white transition-colors">Gallery</Link>
          </nav>

          <div className="hidden lg:flex items-center gap-6">
            <a
              href="/#download-app"
              className="bg-[#009F2F] text-white font-sans font-normal text-[16px] leading-[24px] tracking-normal text-center align-middle px-6 py-2.5 rounded-full hover:bg-[#008f2a] transition-all shadow-[0_4px_20px_rgba(0,159,47,0.4)]"
            >
              Download App
            </a>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="lg:hidden text-white p-2"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-[100%] left-0 w-full bg-[#071a0e]/95 backdrop-blur-md border-b border-white/5 py-6 px-6 flex flex-col gap-5">
            <Link href="/" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => { setIsMobileMenuOpen(false); window.scrollTo(0, 0); window.history.pushState(null, '', '/'); }}>Home</Link>
            <a href="/#gbru" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>GBRU</a>
            <a href="/#dealer" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Dealer Program</a>
            <a href="/#farmer" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Farmer Program</a>
            <a href="/#nova" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>NOVA</a>
            <Link href="/about" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>About</Link>
            <Link href="/gallery" className="text-[#DDE5D899] font-sans font-medium text-[16px] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>Gallery</Link>

            <div className="w-full h-[1px] bg-white/10 my-2" />

            <a
              href="/#download-app"
              className="bg-[#009F2F] text-white font-sans font-normal text-[16px] leading-[24px] tracking-normal text-center align-middle px-6 py-3 rounded-full hover:bg-[#008f2a] transition-all shadow-[0_4px_20px_rgba(0,159,47,0.4)] mt-2"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              Download App
            </a>
          </div>
        )}
      </header>

      <section className="relative w-full min-h-screen lg:min-h-[834px] flex flex-col overflow-hidden bg-[#090b0d]">
        {/* Full Bleed Background Layers */}
        <Image
          src="/homepage/bg.jpg"
          alt="Farmland background"
          fill
          className="object-cover z-0"
          priority
        />
        <div
          className="absolute inset-0 z-10"
          style={{
            background:
              "linear-gradient(180deg, rgba(0, 159, 47, 0.5) 0%, rgba(9, 11, 13, 0.6) 40%, rgba(9, 11, 13, 0) 100%)",
          }}
        />

        {/* Content Wrapper Constrained to max-w-1280 */}
        <div className="relative z-20 mx-auto w-full max-w-[1280px] flex flex-col flex-1 px-6 lg:px-16 pt-[120px] pb-6">

          {/* Hero Main Area */}
          <div className="flex flex-col mt-8 lg:mt-12 mb-12">
            <h1 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-left align-middle w-full mb-6">
              <span className="text-white block">Empowering Farmers.</span>
              <span className="text-[#009F2F] block">Growing Businesses.</span>
            </h1>

            <p className="font-sans font-light text-[18px] leading-[29.25px] tracking-normal align-middle text-[#BCCBB8] mb-5 lg:mb-6">
              Shoption is a complete agricultural ecosystem connecting<br className="hidden sm:block" />
              farmers, dealers and businesses through trusted products,<br className="hidden sm:block" />
              innovative GBRU solutions, business programs and smart<br className="hidden sm:block" />
              digital experiences.
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-4">
              <Link
                href="/#products"
                className="w-full sm:w-auto text-center bg-[#009F2F] text-white font-sans font-semibold text-[16px] leading-[24px] tracking-normal align-middle px-6 py-3.5 sm:py-3 rounded-full hover:bg-[#008f2a] transition-colors"
              >
                Explore Products
              </Link>
              <Link
                href="/#dealer"
                className="w-full sm:w-auto text-center bg-transparent border border-white/30 text-white font-sans font-semibold text-[16px] leading-[24px] tracking-normal align-middle px-6 py-3.5 sm:py-3 rounded-full hover:bg-white/10 transition-colors backdrop-blur-sm"
              >
                Become a Dealer
              </Link>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="w-full bg-gradient-to-b from-[#1c2a1c]/40 to-[#0a0f0a]/40 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] backdrop-blur-2xl rounded-2xl p-6 lg:p-8 mb-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-4">
              <div className="flex flex-col items-center justify-center text-center gap-2">
                <div className="text-[#009F2F] font-sans font-extrabold text-[24px] leading-[24px] tracking-normal align-middle whitespace-nowrap">10 lac +</div>
                <div className="text-white/70 text-[12px] lg:text-[14px]">Registered Farmers</div>
              </div>
              <div className="flex flex-col items-center justify-center text-center gap-2">
                <div className="text-[#009F2F] font-sans font-extrabold text-[24px] leading-[24px] tracking-normal align-middle whitespace-nowrap">1.25 lac+</div>
                <div className="text-white/70 text-[12px] lg:text-[14px]">Active Dealer</div>
              </div>
              <div className="flex flex-col items-center justify-center text-center gap-2">
                <div className="text-[#009F2F] font-sans font-extrabold text-[24px] leading-[24px] tracking-normal align-middle">500+</div>
                <div className="text-white/70 text-[12px] lg:text-[14px]">Brands</div>
              </div>
              <div className="flex flex-col items-center justify-center text-center gap-2">
                <div className="text-[#009F2F] font-sans font-extrabold text-[24px] leading-[24px] tracking-normal align-middle">100+</div>
                <div className="text-white/70 text-[12px] lg:text-[14px]">Categories</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
