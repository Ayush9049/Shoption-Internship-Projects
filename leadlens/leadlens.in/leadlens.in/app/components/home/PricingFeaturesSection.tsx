"use client";

import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Settings, Users, BarChart3, LifeBuoy } from "lucide-react";

interface PricingFeature {
  id: string;
  imageSrc: string;
  icon: React.ElementType;
  title: string;
  description?: string;
}

const pricingFeatures: PricingFeature[] = [
  {
    id: "core-features",
    imageSrc: "/figma_assets/pricing_card_1_features.png",
    icon: Settings,
    title: "All core features included",
    description: "Everything you need to manage calling campaigns and customer operations from day one.",
  },
  {
    id: "team-sizes",
    imageSrc: "/figma_assets/pricing_card_2_teams.png",
    icon: Users,
    title: "Flexible for different team sizes",
    description: "Seamlessly supports small sales teams up to enterprise call centers with custom permissions.",
  },
  {
    id: "scale",
    imageSrc: "/figma_assets/pricing_card_3_scale.png",
    icon: BarChart3,
    title: "Scale as your business grows",
    description: "Easily upgrade your tier or adjust messaging capacity with on-demand scalability.",
  },
  {
    id: "support",
    imageSrc: "/figma_assets/pricing_card_4_support.png",
    icon: LifeBuoy,
    title: "Get help from our team anytime",
    description: "Dedicated onboarding, priority email and live assistance for uninterrupted workflows.",
  },
];

export default function PricingFeaturesSection() {
  return (
    <section
      id="pricing-features"
      className="relative w-full min-h-screen xl:h-screen xl:max-h-screen bg-[#030714] overflow-visible xl:overflow-hidden flex flex-col justify-center py-16 sm:py-24 xl:py-0"
    >
      {/* ── Ambient Background Lighting ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {/* Soft center-blue ambient glow */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[450px] bg-gradient-to-b from-[#0066FF]/10 via-[#00C2FF]/6 to-transparent rounded-full blur-[140px] pointer-events-none" />

        {/* Ambient top & bottom stage blend gradients */}
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#060606] to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#060606] to-transparent pointer-events-none" />
      </div>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full z-10 relative">
        {/* 4 Feature Cards Grid (Vertical Stack on iPad Pro / Mobile, 4 in a row on Desktop) */}
        <div className="grid grid-cols-1 max-w-lg mx-auto xl:max-w-none xl:grid-cols-4 gap-6 sm:gap-7 xl:gap-7 items-stretch">
          {pricingFeatures.map((feat, idx) => {
            const Icon = feat.icon;

            return (
              <motion.div
                key={feat.id}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: idx * 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="group relative rounded-[22px] bg-[#070D1B] border border-[#16243E] hover:border-[#0070F3] hover:shadow-[0_0_35px_rgba(0,112,243,0.3)] hover:-translate-y-2 transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer min-h-[300px] sm:min-h-[340px] xl:min-h-[350px] backdrop-blur-md"
              >
                {/* Top Image Graphic with Soft Ambient Fade */}
                <div className="relative w-full h-44 sm:h-56 xl:h-52 overflow-hidden">
                  <Image
                    src={feat.imageSrc}
                    alt={feat.title}
                    fill
                    quality={95}
                    className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-108"
                    sizes="(max-width: 1280px) 100vw, 25vw"
                  />
                  {/* Seamless Dark Gradient Overlay to ensure text readability */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#070D1B] via-[#070D1B]/40 to-transparent pointer-events-none" />
                </div>

                {/* Bottom Info: Blue Icon Badge & Title */}
                <div className="relative z-10 px-5 sm:px-6 pb-6 pt-2">
                  <div className="w-9 h-9 rounded-xl bg-[#0D1E3E] border border-[#1E3B75] text-[#3B82F6] shadow-[0_0_12px_rgba(59,130,246,0.35)] group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:border-[#60A5FA] group-hover:text-[#60A5FA] group-hover:shadow-[0_0_20px_rgba(96,165,250,0.5)] flex items-center justify-center transition-all duration-300 mb-3.5">
                    <Icon size={18} strokeWidth={2} />
                  </div>
                  <h3 className="text-[16px] sm:text-[18px] xl:text-[17px] font-bold text-white tracking-tight leading-snug group-hover:text-[#F8FAFC] transition-colors duration-200">
                    {feat.title}
                  </h3>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

