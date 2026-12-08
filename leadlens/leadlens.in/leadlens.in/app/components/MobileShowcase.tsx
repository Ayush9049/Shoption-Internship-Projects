"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import BlurText from "./BlurText";

interface MobileShowcaseProps {
  subtitle: string;
  title: string;
  description: string;
}

export default function MobileShowcase({
  subtitle,
  title,
  description,
}: MobileShowcaseProps) {
  return (
    <section className="w-full bg-[#050816] py-[120px] overflow-hidden relative">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-[45%_55%] gap-20 lg:gap-[90px] items-center relative z-10">
        
        {/* Left Content (Visual Showcase) */}
        <div className="relative w-full h-[500px] sm:h-[600px] lg:h-[700px] flex items-center justify-center">
          
          {/* Background removed as requested */}

          {/* Layer 2 (Front): Phone with Entrance (Pop) Effect */}
          <motion.div 
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            style={{
              boxShadow: "0 25px 50px rgba(0,0,0,0.35)",
              rotate: -12, // Fixed static rotation
            }}
            className="relative z-10 w-[280px] sm:w-[320px] lg:w-[340px] rounded-[38px]"
          >
            <Image
              src="/floating_phone.png"
              alt="LeadLens Mobile App Showcase"
              width={340}
              height={680}
              className="w-full h-auto object-contain rounded-[38px]"
              priority
              unoptimized
            />
          </motion.div>

        </div>

        {/* Right Content (Text) */}
        <div className="space-y-6 max-w-[650px] relative z-20">
          <span className="section-label">
            {subtitle}
          </span>
          <BlurText
            className="text-3xl md:text-4xl font-bold text-[#F8FAFC]"
            animateBy="words"
            direction="top"
            delay={120}
            stepDuration={0.35}
          >
            {title}
          </BlurText>
          <p className="text-[#94A3B8] leading-relaxed max-w-[540px]">
            {description}
          </p>
        </div>

      </div>
    </section>
  );
}
