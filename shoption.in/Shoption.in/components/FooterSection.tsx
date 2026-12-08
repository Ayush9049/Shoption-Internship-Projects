"use client";

import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Phone, Mail, MapPin } from "lucide-react";

export default function FooterSection() {
  const footerLinks = [
    {
      title: "PROGRAMS",
      links: [
        { name: "For Farmers", href: "/#farmer" },
        { name: "Dealer Program", href: "/#dealer" },
        { name: "Brand Ambassador Program", href: "/#ambassador" },
        { name: "Dealer Credit Facility", href: "/#credit" },
        { name: "GBRU Innovations", href: "/#gbru" },
      ],
    },
    {
      title: "SUPPORT",
      links: [
        { name: "Help Center", href: "/support" },
        { name: "Terms of Use", href: "/terms-of-use" },
        { name: "Privacy Policy", href: "/privacy-policy" },
      ],
    },
    {
      title: "COMPANY",
      links: [
        { name: "About Shoption", href: "/about#about-shoption" },
        { name: "Our Story", href: "/about#our-story" },
        { name: "Success Stories", href: "/about#success-stories" },
        { name: "Careers", href: "https://proderp.gbru.in/jobs" },
      ],
    },
  ];

  return (
    <footer className="relative w-full bg-[#050608] pt-10 pb-8 overflow-hidden z-10 border-t border-white/5">
      
      <div className="max-w-[1280px] mx-auto px-4 lg:px-8 relative z-20">
        
        {/* Top Section - Columns */}
        <div className="flex flex-col lg:flex-row justify-between gap-16 lg:gap-8 mb-24">
          
          {/* Left Column - Brand */}
          <div className="w-full lg:w-[30%] xl:w-1/3 flex flex-col">
            <div className="relative w-[180px] h-[50px] mb-8">
              <Image 
                src="/homepage/logo.png" 
                alt="Shoption Logo" 
                fill 
                className="object-contain object-left" 
              />
            </div>
            
            <p className="text-[#8e95a0] text-[16px] leading-[26px] max-w-[360px] mb-8">
              Building smarter agriculture through innovation, technology and trusted farming solutions for farmers and dealers across India.
            </p>

            {/* Social Media Link */}
            <Link href="/social_media" className="mt-6 inline-flex items-center justify-center px-6 py-2.5 bg-white/5 border border-white/10 hover:border-[#00A63E] hover:bg-[#00A63E]/10 rounded-xl text-white text-sm font-semibold transition-all w-max gap-2 group">
              Social Media
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-[#00A63E] group-hover:translate-x-1 transition-transform">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </Link>
          </div>

          {/* Right Columns - Links */}
          <div className="w-full lg:w-[65%] flex flex-wrap xl:flex-nowrap gap-x-8 gap-y-12 justify-between">
            {footerLinks.map((section, index) => (
              <div key={index} className="flex flex-col flex-1 min-w-[150px]">
                <h4 className="text-[#00A63E] text-[14px] font-bold tracking-[0.1em] uppercase mb-8">
                  {section.title}
                </h4>
                <ul className="flex flex-col gap-5">
                  {section.links.map((link, linkIndex) => (
                    <li key={linkIndex}>
                      {link.href === "#" ? (
                        <span className="text-[#8e95a0] text-[15px] cursor-default">
                          {link.name}
                        </span>
                      ) : link.href.startsWith("http") ? (
                        <a 
                          href={link.href} 
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#8e95a0] hover:text-white text-[15px] transition-colors"
                        >
                          {link.name}
                        </a>
                      ) : (
                        <Link 
                          href={link.href} 
                          className="text-[#8e95a0] hover:text-white text-[15px] transition-colors"
                        >
                          {link.name}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            
            {/* Contact Us Section */}
            <div className="flex flex-col flex-[2] min-w-[250px]">
              <h4 className="text-[#00A63E] text-[14px] font-bold tracking-[0.1em] uppercase mb-8">
                Contact Us
              </h4>
              <div className="flex flex-col gap-5">
                <a href="tel:+919114151617" className="flex items-center gap-3 text-[#8e95a0] hover:text-white transition-colors group">
                  <Phone className="w-5 h-5 text-[#00A63E] group-hover:scale-110 transition-transform" />
                  <span className="text-[15px]">+91 9114151617</span>
                </a>
                
                <a href="mailto:contact@Shoption.in" className="flex items-center gap-3 text-[#8e95a0] hover:text-white transition-colors group">
                  <Mail className="w-5 h-5 text-[#00A63E] group-hover:scale-110 transition-transform" />
                  <span className="text-[15px]">contact@Shoption.in</span>
                </a>
                
                <div className="flex items-start gap-3 text-[#8e95a0] mt-2">
                  <MapPin className="w-5 h-5 text-[#00A63E] shrink-0 mt-1" />
                  <div className="flex flex-col gap-4 text-[14px] leading-[1.6]">
                    <p>
                      <strong className="text-white font-medium">Corporate Office:</strong> City Vista, A Wing, Floor "7th", Office No. 10 to 12A, Kharadi, Pune 411014.
                    </p>
                    <p>
                      <strong className="text-white font-medium">Registered Address:</strong> Sr. No.-133/3/9, Saswad Rd, Uruli Devachi, Haveli, Pune 412308.
                    </p>
                    <p>
                      <strong className="text-white font-medium">Head Office:</strong> World Trade Center, Tower 4, Level 2, Knowledge Park, Kharadi, Pune 411014.
                    </p>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Divider */}
        <div className="w-full h-[1px] bg-white/5 mb-8" />

        {/* Bottom Section - Copyright */}
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#00A63E]" />
          <span className="text-[#8e95a0] text-[14px]">
            © 2026 Shoption. All Rights Reserved.
          </span>
        </div>

      </div>

      {/* Massive Mask Logo in the Background (Centered at the Bottom) */}
      <div className="absolute bottom-[90px] left-1/2 -translate-x-1/2 w-full max-w-[600px] h-[150px] pointer-events-none z-0 opacity-50">
        <Image 
          src="/homepage/mask_shoption.png" 
          alt="Shoption Watermark" 
          fill 
          className="object-contain object-bottom"
        />
      </div>

    </footer>
  );
}
