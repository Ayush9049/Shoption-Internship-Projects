"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Circle } from "lucide-react";

interface ProgressBarProps {
  currentStep: number;
}

export default function ProgressBar({ currentStep }: ProgressBarProps) {
  const steps = [
    { id: 1, label: "Personal Details" },
    { id: 2, label: "Business Info" },
    { id: 3, label: "Choose Plan" },
  ];

  return (
    <div className="w-full flex items-center justify-between mb-8 relative">
      {/* Background connector line */}
      <div className="absolute left-[15%] right-[15%] top-3 -translate-y-1/2 h-[2px] bg-white/10 -z-10" />

      {/* Animated progress connector */}
      <motion.div
        className="absolute left-[15%] top-3 -translate-y-1/2 h-[2px] bg-gradient-to-r from-[#0076FF] to-[#00C583] -z-10"
        initial={{ width: "0%" }}
        animate={{
          width: currentStep === 1 ? "0%" : currentStep === 2 ? "35%" : "70%",
        }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
      />

      {steps.map((step) => {
        const isCompleted = currentStep > step.id;
        const isActive = currentStep === step.id;
        const isPending = currentStep < step.id;

        return (
          <div key={step.id} className="flex flex-col items-center gap-2 relative z-10 bg-[#0E1528] px-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-full bg-[#0E1528]">
              {isCompleted && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="text-[#00C583]"
                >
                  <CheckCircle2 size={20} className="fill-[#00C583]/20" />
                </motion.div>
              )}
              {isActive && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="w-4 h-4 rounded-full bg-[#00C583] shadow-[0_0_10px_rgba(0,197,131,0.5)] border-2 border-[#0E1528] ring-2 ring-[#00C583]/50"
                />
              )}
              {isPending && (
                <Circle size={16} className="text-[#94A3B8]/40" />
              )}
            </div>
            <span
              className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors duration-300 ${
                isActive ? "text-white" : isCompleted ? "text-[#00C583]" : "text-[#94A3B8]/50"
              }`}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
