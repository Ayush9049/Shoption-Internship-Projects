"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Mail } from "lucide-react";
import PlexusParticles from "./PlexusParticles";
import LeadLensLogo from "./shared/LeadLensLogo";

// SVG Icons matching the clean modern rounded pills in the Figma reference
const FacebookIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

const InstagramIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
  </svg>
);

const XIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.742l7.73-8.835L2.012 2.25h6.962l4.265 5.637L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
  </svg>
);

const SocialPillButtons = () => (
  <div className="flex items-center gap-2">
    <a
      href="https://www.facebook.com/profile.php?id=61591398510490"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="LeadLens on Facebook"
      className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 hover:border-[#1877F2]/60 hover:bg-[#1877F2]/20 flex items-center justify-center text-[#94A3B8] hover:text-white transition-all duration-200"
    >
      <FacebookIcon />
    </a>
    <a
      href="https://www.instagram.com/leadlens.in?dlrf=MW1seW5hNHJubHhjbA=="
      target="_blank"
      rel="noopener noreferrer"
      aria-label="LeadLens on Instagram"
      className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 hover:border-[#E1306C]/60 hover:bg-[#E1306C]/20 flex items-center justify-center text-[#94A3B8] hover:text-white transition-all duration-200"
    >
      <InstagramIcon />
    </a>
    <a
      href="https://x.com/LeadLens26"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="LeadLens on X"
      className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 hover:border-white/40 hover:bg-white/15 flex items-center justify-center text-[#94A3B8] hover:text-white transition-all duration-200"
    >
      <XIcon />
    </a>
  </div>
);


export default function Footer() {
  return (
    <footer className="relative w-full bg-[#030611] overflow-hidden pt-16 sm:pt-20 pb-12 select-none">
      {/* ── Ambient Background & Flowing Plexus Particle Canvas ── */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Animated Plexus Particles Canvas (Running in the lower area of the footer) */}
        <PlexusParticles className="absolute inset-0 z-10" particleCount={50} maxDistance={140} />

        {/* Soft radial backdrop illumination */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-[280px] bg-gradient-to-t from-[#0055FF]/10 via-[#00C2FF]/5 to-transparent blur-3xl pointer-events-none" />

        {/* Top edge blend gradient */}
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#030714] to-transparent pointer-events-none" />
      </div>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full relative z-20">

        {/* ── Top Navigation Row: Horizontal 3-Column on Mobile, 12-Column on Desktop ── */}
        <div className="grid grid-cols-3 md:grid-cols-12 gap-x-4 sm:gap-x-6 md:gap-0 items-start">

          {/* Column 1: Brand & Contact (Full width on mobile, md:col-span-4 on desktop) */}
          <div className="col-span-3 md:col-span-4 md:pr-8 text-left pb-6 md:pb-0">
            <div className="flex flex-col justify-between">
              <div>
                <LeadLensLogo
                  height={36}
                  width={167}
                  imageClassName="h-8 sm:h-9 w-auto object-contain transition-transform group-hover:scale-105"
                />

                {/* Subtext under LeadLens */}
                <p className="text-[9.5px] xs:text-[10px] sm:text-[11px] font-bold tracking-[0.2em] sm:tracking-[0.22em] text-[#00C2FF] uppercase mt-1.5 sm:mt-2.5 select-none">
                  FROM CONVERSATION TO CONVERSION
                </p>
              </div>

              {/* Direct Contact Email */}
              <div className="mt-3 sm:mt-4">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200 font-medium"
                >
                  <Mail size={13} className="text-[#00C2FF]" />
                  <span>LeadLens.in@gmail.com</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Column 2: Product (1 col on mobile, md:col-span-2 on desktop) */}
          <div className="col-span-1 md:col-span-2 md:border-l md:border-white/10 md:pl-8 pt-5 md:pt-0 border-t md:border-t-0 border-white/[0.06]">
            <h4 className="text-xs sm:text-sm font-bold text-white tracking-wide mb-3 sm:mb-4">
              Product
            </h4>
            <ul className="space-y-2 sm:space-y-2.5 text-[11.5px] xs:text-xs sm:text-[13px]">
              <li>
                <Link
                  href="/#features"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  Features
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  Pricing
                </Link>
              </li>
              <li>
                <Link
                  href="/discover"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  Discover
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Resources (1 col on mobile, md:col-span-3 on desktop) */}
          <div className="col-span-1 md:col-span-3 md:border-l md:border-white/10 md:pl-8 pt-5 md:pt-0 border-t md:border-t-0 border-white/[0.06]">
            <h4 className="text-xs sm:text-sm font-bold text-white tracking-wide mb-3 sm:mb-4">
              Resources
            </h4>
            <ul className="space-y-2 sm:space-y-2.5 text-[11.5px] xs:text-xs sm:text-[13px]">
              <li>
                <Link
                  href="/pricing"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  FAQs
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  href="/contact?topic=sales"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  Contact Sales
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal (1 col on mobile, md:col-span-3 on desktop) */}
          <div className="col-span-1 md:col-span-3 md:border-l md:border-white/10 md:pl-8 pt-5 md:pt-0 border-t md:border-t-0 border-white/[0.06]">
            <h4 className="text-xs sm:text-sm font-bold text-white tracking-wide mb-3 sm:mb-4">
              Legal
            </h4>
            <ul className="space-y-2 sm:space-y-2.5 text-[11.5px] xs:text-xs sm:text-[13px]">
              <li>
                <Link
                  href="/privacy-policy"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link
                  href="/refund-policy"
                  className="text-[#94A3B8] hover:text-[#00C2FF] transition-colors duration-200"
                >
                  <span className="sm:hidden">Refund Policy</span>
                  <span className="hidden sm:inline">Refund &amp; Cancellation Policy</span>
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* ── Bottom Bar: Copyright & Social Icons (Horizontal on Mobile & Desktop) ── */}
        <div className="mt-10 sm:mt-16 pt-6 border-t border-white/[0.06] flex flex-row items-center justify-between gap-4">
          <p className="text-[11px] sm:text-xs text-[#64748B] tracking-tight">
            &copy; 2026 LeadLens. All rights reserved.
          </p>

          <div>
            <SocialPillButtons />
          </div>
        </div>

      </div>
    </footer>
  );
}
