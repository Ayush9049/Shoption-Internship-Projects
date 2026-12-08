import React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "eyebrow" | "cyan" | "blue" | "glass" | "success";
  children: React.ReactNode;
  className?: string;
}

export function Badge({
  variant = "eyebrow",
  children,
  className = "",
  ...props
}: BadgeProps) {
  const variantStyles = {
    // Exact Figma eyebrow badge
    eyebrow:
      "inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#00C2FF]/30 bg-[#00C2FF]/10 backdrop-blur-md text-[11px] sm:text-[12px] font-bold tracking-[0.25em] text-[#00C2FF] uppercase shadow-[0_0_24px_rgba(0,194,255,0.18)]",
    cyan:
      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00C2FF]/10 border border-[#00C2FF]/25 text-xs font-semibold text-[#00C2FF]",
    blue:
      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0066FF]/15 border border-[#0066FF]/30 text-xs font-semibold text-[#60A5FA]",
    glass:
      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-xs font-medium text-slate-300",
    success:
      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00E676]/10 border border-[#00E676]/30 text-xs font-semibold text-[#00E676]",
  }[variant];

  return (
    <div className={`${variantStyles} ${className}`} {...props}>
      {children}
    </div>
  );
}
