"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";

interface PlanCardProps {
  title: string;
  description: string;
  price: string;
  features: string[];
  isPopular?: boolean;
  buttonText: string;
  isSelected: boolean;
  onSelect: () => void;
}

export default function PlanCard({
  title,
  description,
  price,
  features,
  isPopular,
  buttonText,
  isSelected,
  onSelect,
}: PlanCardProps) {
  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      onClick={onSelect}
      className={`relative p-5 rounded-2xl cursor-pointer transition-all duration-300 border backdrop-blur-md flex flex-col h-full ${
        isSelected
          ? "border-[#00C583] bg-[#0E1528] shadow-[0_8px_32px_rgba(0,197,131,0.25)] ring-1 ring-[#00C583]"
          : "border-white/10 bg-[#0B1021] hover:bg-[#0E1528] hover:border-white/20 hover:shadow-xl"
      }`}
    >
      {/* Background glow when selected */}
      {isSelected && (
        <div
          className="absolute inset-0 opacity-20 pointer-events-none rounded-2xl"
          style={{ background: "linear-gradient(135deg, rgba(0,197,131,0.4) 0%, transparent 100%)" }}
        />
      )}

      {/* Popular Badge */}
      {isPopular && (
        <div className="absolute -top-3 right-4 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-white shadow-lg z-20"
             style={{ background: "linear-gradient(90deg, #8B5CF6 0%, #6D28D9 100%)" }}>
          Popular
        </div>
      )}

      {/* Checkmark in corner when selected */}
      {isSelected && (
        <div className="absolute top-4 right-4 w-6 h-6 rounded-full bg-[#00C583] flex items-center justify-center shadow-lg z-20">
          <Check size={14} className="text-[#050816] stroke-[3]" />
        </div>
      )}

      <div className="relative z-10 flex-1 flex flex-col">
        <h4 className="font-bold text-xl mb-1 text-white pr-8">{title}</h4>
        <p className="text-xs text-[#94A3B8] leading-relaxed mb-4 min-h-[36px]">
          {description}
        </p>

        <div className="mb-6">
          <span className="text-3xl font-bold text-white">{price}</span>
          {price !== "Custom Pricing" && <span className="text-sm text-[#94A3B8]"> / mo</span>}
        </div>

        <ul className="space-y-3 mb-8 flex-1">
          {features.map((feature, idx) => (
            <li key={idx} className="flex items-start gap-2 text-xs text-[#94A3B8]">
              <Check size={14} className="text-[#0076FF] shrink-0 mt-0.5" />
              <span className="leading-tight">{feature}</span>
            </li>
          ))}
        </ul>

        {/* Action Button inside card */}
        <div
          className={`w-full py-2.5 rounded-xl text-xs font-bold text-center transition-all ${
            isSelected
              ? "bg-[#00C583]/20 text-[#00C583] border border-[#00C583]/30"
              : "bg-white/5 text-white border border-white/10 hover:bg-white/10"
          }`}
        >
          {buttonText}
        </div>
      </div>
    </motion.div>
  );
}
