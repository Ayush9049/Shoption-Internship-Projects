"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "pill" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  href?: string;
  showArrow?: boolean;
  showPlayIcon?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      href,
      showArrow = false,
      showPlayIcon = false,
      children,
      className = "",
      ...props
    },
    ref
  ) => {
    // Base styles
    const baseStyles =
      "inline-flex items-center justify-center font-semibold transition-all duration-200 cursor-pointer select-none active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100";

    // Size variants
    const sizeStyles = {
      sm: "h-9 px-4 text-xs rounded-[10px] gap-2",
      md: "h-11 px-5 text-sm rounded-[12px] gap-2.5",
      lg: "h-[52px] min-w-[168px] px-6 text-[15px] rounded-[12px] gap-3",
    }[size];

    // Style variants matching Figma
    const variantStyles = {
      // Primary: #0066FF with double-drop-shadow glow
      primary:
        "bg-[#0066FF] text-white shadow-[0_8px_16px_rgba(0,102,255,0.35),0_20px_35px_rgba(0,102,255,0.25)] hover:bg-[#0055EE] hover:shadow-[0_10px_24px_rgba(0,102,255,0.5),0_24px_45px_rgba(0,102,255,0.35)] hover:-translate-y-0.5",
      // Secondary: Dark glass with circular cyan play badge
      secondary:
        "bg-[#0F172A]/60 text-[#CBD5E1] border border-[#334155]/60 hover:bg-[#0F172A]/90 hover:border-slate-500 hover:text-white backdrop-blur-md",
      // Pill: Floating header style gradient
      pill:
        "rounded-full bg-gradient-to-r from-[#0066FF] to-[#0099FF] text-white shadow-[0_4px_16px_rgba(0,102,255,0.35)] hover:opacity-95 hover:scale-105",
      // Outline: Subtle glass border
      outline:
        "border border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08] hover:border-white/30 backdrop-blur-sm",
      // Ghost: Minimal transparent
      ghost:
        "text-slate-300 hover:text-white hover:bg-white/5",
    }[variant];

    const content = (
      <>
        {showPlayIcon && (
          <span className="w-6 h-6 rounded-full bg-[#2563EB]/25 flex items-center justify-center shrink-0">
            <Play size={10} className="fill-[#00C2FF] text-[#00C2FF]" />
          </span>
        )}
        <span>{children}</span>
        {showArrow && (
          <ArrowRight
            size={size === "sm" ? 14 : 16}
            className="transition-transform group-hover:translate-x-1"
          />
        )}
      </>
    );

    if (href) {
      return (
        <Link
          href={href}
          className={`group ${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        ref={ref}
        className={`group ${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
        {...props}
      >
        {content}
      </button>
    );
  }
);

Button.displayName = "Button";
