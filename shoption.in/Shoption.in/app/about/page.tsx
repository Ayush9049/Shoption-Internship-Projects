"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, Zap, ArrowRight, ShieldCheck, Truck, Headphones, Menu, X } from "lucide-react";
import CtaSection from "@/components/CtaSection";
import FooterSection from "@/components/FooterSection";

export default function AboutPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className="min-h-screen bg-[#050608] flex flex-col overflow-x-hidden">
      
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
          <div className="lg:hidden absolute top-[100%] left-0 w-full bg-[#071a0e]/95 backdrop-blur-md border-b border-white/5 py-6 px-6 flex flex-col gap-5">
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
      <section id="about-shoption" className="relative w-full h-[90vh] min-h-[700px] flex items-center pt-[80px]">
        {/* Background Image */}
        <div className="absolute inset-0 w-full h-full z-0">
          <Image 
            src="/homepage/about_us_home.png" 
            alt="Indian Farmer at Sunrise" 
            fill 
            className="object-cover object-right"
            priority
          />
          {/* Fades */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent pointer-events-none" />
          <div className="absolute bottom-0 inset-x-0 h-1/3 bg-gradient-to-t from-[#050608] to-transparent pointer-events-none" />
        </div>

        <div className="relative z-10 w-full max-w-[1400px] mx-auto px-6 lg:px-10">
          <div className="max-w-[700px]">
            <span className="text-[#00A63E] text-[14px] font-bold tracking-[0.1em] uppercase mb-4 block">
              ABOUT US
            </span>
            <h1 className="text-white font-sans font-bold text-[40px] md:text-[56px] lg:text-[72px] leading-[1.05] tracking-[-1.5px] mb-8">
              Powering the <br />
              Future of <span className="text-[#00A63E]">Indian</span> <br />
              <span className="text-[#00A63E]">Agriculture</span>
            </h1>
            
            <p className="text-white text-[18px] lg:text-[20px] font-medium leading-[1.6] mb-6">
              Founded with a clear purpose to modernize Indian agriculture and make advanced farming solutions accessible to every farmer.
            </p>
            
            <p className="text-[#8e95a0] text-[15px] lg:text-[16px] leading-[1.8] max-w-[600px]">
              As a forward-thinking agri-tech company, we design and deliver innovative, technology-driven products that enhance crop productivity, simplify operations, and strengthen the agricultural supply chain creating long-term value for farmers and the nation.
            </p>
          </div>
        </div>
      </section>

      {/* Vision & Mission Cards Section */}
      <section id="our-story" className="relative w-full bg-[#050608] z-20 mt-8 pb-24 scroll-mt-[100px]">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 flex flex-col md:flex-row gap-6">
          
          {/* Vision Card */}
          <div className="flex-1 relative rounded-[32px] overflow-hidden border border-white/10 bg-black group cursor-pointer h-[380px]">
            {/* Card Background - Swirl Net */}
            <div className="absolute inset-0 bg-[url('/homepage/swirl_net.jpg')] bg-cover bg-center opacity-70 mix-blend-screen z-0 transition-opacity group-hover:opacity-100" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#050608]/40 to-[#050608]/80 z-0" />
            
            <div className="relative z-10 p-10 h-full flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-full border border-[#00A63E]/30 flex items-center justify-center mb-8">
                  <Eye className="w-5 h-5 text-[#00A63E]" />
                </div>
                <h3 className="text-white font-bold text-[32px] tracking-[-0.5px] mb-4">
                  Our Vision
                </h3>
                <p className="text-[#8e95a0] text-[15px] leading-[1.8] max-w-[450px]">
                  To be a global leader in modern agricultural solutions, trusted by farmers across the world. We strive to create a future where technology and sustainability go hand in hand, ensuring food security and economic growth for generations to come.
                </p>
              </div>
              
              <div className="self-end">
                <ArrowRight className="w-6 h-6 text-[#8e95a0] group-hover:text-white transition-colors" />
              </div>
            </div>
          </div>

          {/* Mission Card */}
          <div className="flex-1 relative rounded-[32px] overflow-hidden border border-white/10 bg-black group cursor-pointer h-[380px]">
            {/* Card Background - Crop Image */}
            <div className="absolute inset-0 bg-[url('/homepage/crop.jpg')] bg-cover bg-center opacity-70 mix-blend-screen z-0 transition-opacity group-hover:opacity-100" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#050608]/40 to-[#050608]/80 z-0" />

            <div className="relative z-10 p-10 h-full flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-full border border-[#00A63E]/30 flex items-center justify-center mb-8">
                  <Zap className="w-5 h-5 text-[#00A63E]" />
                </div>
                <h3 className="text-white font-bold text-[32px] tracking-[-0.5px] mb-4">
                  Our Mission
                </h3>
                <p className="text-[#8e95a0] text-[15px] leading-[1.8] max-w-[450px]">
                  To revolutionize agriculture by providing high-quality, efficient and sustainable farming equipment. We aim to empower farmers with innovative tools that increase productivity, reduce labour challenges and support long-term environmental balance.
                </p>
              </div>
              
              <div className="self-end">
                <ArrowRight className="w-6 h-6 text-[#8e95a0] group-hover:text-white transition-colors" />
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Our Core Values Section */}
      <section id="success-stories" className="relative w-full bg-[#050608] py-24 z-20 scroll-mt-[100px]">
        <div className="max-w-[1200px] mx-auto px-6 lg:px-10">
          <h2 className="text-white text-[40px] font-bold text-center mb-16 tracking-tight">
            Our Core Values
          </h2>
          
          <div className="flex flex-wrap justify-center gap-12 lg:gap-24">
            
            {/* Value 1 */}
            <div className="flex flex-col items-center text-center max-w-[180px]">
              <div className="w-[100px] h-[100px] relative mb-6">
                <Image src="/homepage/our_values (1).png" alt="Farmer Empowerment" fill className="object-contain" />
              </div>
              <h4 className="text-white text-[18px] font-medium leading-[1.3]">
                Farmer <br/> Empowerment
              </h4>
            </div>

            {/* Value 2 */}
            <div className="flex flex-col items-center text-center max-w-[180px]">
              <div className="w-[100px] h-[100px] relative mb-6">
                <Image src="/homepage/our_values (2).png" alt="Sustainable Innovation" fill className="object-contain" />
              </div>
              <h4 className="text-white text-[18px] font-medium leading-[1.3]">
                Sustainable <br/> Innovation
              </h4>
            </div>

            {/* Value 3 */}
            <div className="flex flex-col items-center text-center max-w-[180px]">
              <div className="w-[100px] h-[100px] relative mb-6">
                <Image src="/homepage/product_quality_icon.png" alt="Product Quality" fill className="object-contain" />
              </div>
              <h4 className="text-white text-[18px] font-medium leading-[1.3]">
                Product Quality <br/> & Reliability
              </h4>
            </div>

            {/* Value 4 */}
            <div className="flex flex-col items-center text-center max-w-[180px]">
              <div className="w-[100px] h-[100px] relative mb-6">
                <Image src="/homepage/our_values (4).png" alt="Global Vision" fill className="object-contain" />
              </div>
              <h4 className="text-white text-[18px] font-medium leading-[1.3]">
                Global Vision & <br/> Local Focus
              </h4>
            </div>

          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="relative w-full bg-[#050608] py-24 z-20">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
          
          <div className="text-center max-w-[800px] mx-auto mb-20">
            <h2 className="text-white text-[40px] font-bold tracking-tight mb-4">
              Why Choose Us?
            </h2>
            <h3 className="text-white/90 text-[24px] font-medium mb-6">
              Our Commitment to Quality and Service
            </h3>
            <p className="text-[#8e95a0] text-[16px] leading-[1.6]">
              At Shoption we are dedicated to providing fine-quality agricultural equipment and exceptional customer service to support your farming success.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            
            {/* Card 1 */}
            <div className="bg-[#0e1015] rounded-[24px] overflow-hidden border border-white/5 flex flex-col h-full group">
              <div className="relative w-full h-[220px]">
                <Image src="/homepage/quality_inspection.jpg" alt="Quality Assurance" fill className="object-cover" />
                <div className="absolute -bottom-5 left-8 w-[46px] h-[46px] bg-[#00A63E] rounded-xl flex items-center justify-center z-10">
                  <ShieldCheck className="w-6 h-6 text-black" />
                </div>
              </div>
              <div className="pt-12 px-8 pb-10 flex-1">
                <h4 className="text-white text-[20px] font-bold mb-4">
                  Quality Assurance
                </h4>
                <p className="text-[#8e95a0] text-[14px] leading-[1.6]">
                  All our products undergo rigorous quality checks to ensure durability and performance.
                </p>
              </div>
            </div>

            {/* Card 2 */}
            <div className="bg-[#0e1015] rounded-[24px] overflow-hidden border border-white/5 flex flex-col h-full group">
              <div className="relative w-full h-[220px]">
                <Image src="/homepage/delivery.jpg" alt="Fast Delivery" fill className="object-cover" />
                <div className="absolute -bottom-5 left-8 w-[46px] h-[46px] bg-[#00A63E] rounded-xl flex items-center justify-center z-10">
                  <Truck className="w-6 h-6 text-black" />
                </div>
              </div>
              <div className="pt-12 px-8 pb-10 flex-1">
                <h4 className="text-white text-[20px] font-bold mb-4">
                  Fast and Reliable Delivery
                </h4>
                <p className="text-[#8e95a0] text-[14px] leading-[1.6]">
                  We offer fast and reliable delivery across India, ensuring your equipment arrives on time.
                </p>
              </div>
            </div>

            {/* Card 3 */}
            <div className="bg-[#0e1015] rounded-[24px] overflow-hidden border border-white/5 flex flex-col h-full group">
              <div className="relative w-full h-[220px]">
                <Image src="/homepage/support.jpg" alt="Warranty and Support" fill className="object-cover" />
                <div className="absolute -bottom-5 left-8 w-[46px] h-[46px] bg-[#00A63E] rounded-xl flex items-center justify-center z-10">
                  <Headphones className="w-6 h-6 text-black" />
                </div>
              </div>
              <div className="pt-12 px-8 pb-10 flex-1">
                <h4 className="text-white text-[20px] font-bold mb-4">
                  Warranty and Support
                </h4>
                <p className="text-[#8e95a0] text-[14px] leading-[1.6]">
                  Our products come with comprehensive warranty and dedicated support to address any issues.
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* From The Founders Section */}
      <section className="relative w-full bg-[#050608] py-32 z-20">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
          
          {/* Section Header */}
          <div className="text-center max-w-[800px] mx-auto mb-32">
            <h2 className="text-white text-[40px] font-bold tracking-tight mb-4">
              From The Founders
            </h2>
            <div className="w-[60px] h-[2px] bg-[#00A63E] mx-auto mb-6" />
            <p className="text-[#8e95a0] text-[16px] leading-[1.6]">
              The vision behind Shoption & GBRU
            </p>
          </div>

          {/* Founder 1: Sharad Sir */}
          <div className="relative w-full max-w-[1100px] mx-auto bg-[#0C1D2D] rounded-[32px] mt-24 mb-32 flex flex-col md:flex-row">
            {/* Background Mask */}
            <div className="absolute inset-0 overflow-hidden rounded-[32px] z-0">
              <div className="absolute left-0 top-0 bottom-0 w-full md:w-1/2">
                <Image src="/homepage/Mask group (3).png" alt="Mask" fill className="object-cover object-left" />
              </div>
            </div>

            {/* Left Image */}
            <div className="w-full md:w-[45%] relative z-10 flex items-end justify-center h-[300px] md:h-auto">
              <div 
                className="absolute bottom-0 z-10 pointer-events-none"
                style={{ width: '100%', maxWidth: '450px', aspectRatio: '450/435' }}
              >
                <Image src="/homepage/sharad_sir.png" alt="Sharad R. Kale" fill className="object-contain object-bottom origin-bottom scale-[1.50]" />
              </div>
            </div>

            {/* Right Content */}
            <div className="w-full md:w-[55%] relative z-10 p-10 md:p-16 flex flex-col justify-center">
              <h3 className="text-white font-bold text-[32px] mb-2">Sharad R. Kale</h3>
              <p className="text-[#00A63E] font-medium text-[15px] mb-8">Founder & CEO</p>
              
              <p className="text-[#8e95a0] text-[15px] leading-[1.8] mb-8">
                I am deeply honored to be recognized as the Best Entrepreneur of the Year in Agritech. This milestone reflects the trust of farmers and the relentless dedication of our team at Shoption & GBRU. Our mission has always been to revolutionize agriculture through smarter, tech-driven solutions that empower farmers and drive sustainable growth.
              </p>
              
              <blockquote className="relative italic font-medium text-white text-[16px] leading-[1.6] pl-6 pr-6">
                <span className="absolute top-0 left-0 text-[#00A63E] text-[24px]">“</span>
                Together, we are shaping a future of efficient, innovative and resilient farming.
                <span className="absolute bottom-0 right-0 text-[#00A63E] text-[24px]">”</span>
              </blockquote>
            </div>
          </div>

          {/* Founder 2: Somnath Sir */}
          <div className="relative w-full max-w-[1100px] mx-auto bg-[#0C1D2D] rounded-[32px] flex flex-col-reverse md:flex-row">
            {/* Background Mask */}
            <div className="absolute inset-0 overflow-hidden rounded-[32px] z-0">
              <div className="absolute right-0 top-0 bottom-0 w-full md:w-1/2">
                <Image src="/homepage/Mask group (4).png" alt="Mask" fill className="object-cover object-right" />
              </div>
            </div>

            {/* Left Content */}
            <div className="w-full md:w-[55%] relative z-10 p-10 md:p-16 flex flex-col justify-center">
              <h3 className="text-white font-bold text-[32px] mb-2">Somnath Shendge</h3>
              <p className="text-[#00A63E] font-medium text-[15px] mb-8">Co-Founder</p>
              
              <p className="text-[#8e95a0] text-[15px] leading-[1.8] mb-8">
                At Shoption & GBRU, our vision of innovation goes beyond technology, it is about solving real problems faced by farmers every day. True innovation happens when technology and belief continues to drive every farm forward.
              </p>
              
              <blockquote className="relative italic font-medium text-white text-[16px] leading-[1.6] pl-6 pr-6">
                <span className="absolute top-0 left-0 text-[#00A63E] text-[24px]">“</span>
                From IOT to automation, we are focused on delivering affordable, reliable and practical solutions that create measurable impact in lives of farmers.
                <span className="absolute bottom-0 right-0 text-[#00A63E] text-[24px]">”</span>
              </blockquote>
            </div>

            {/* Right Image */}
            <div className="w-full md:w-[45%] relative z-10 flex items-end justify-center h-[300px] md:h-auto">
              <div 
                className="absolute bottom-0 z-10 pointer-events-none"
                style={{ width: '100%', maxWidth: '450px', aspectRatio: '450/435' }}
              >
                <Image src="/homepage/somnath_sir.png" alt="Somnath Shendge" fill className="object-contain object-bottom origin-bottom scale-[1.50]" />
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Reused Home Page Sections */}
      <CtaSection />
      <FooterSection />

    </main>
  );
}
