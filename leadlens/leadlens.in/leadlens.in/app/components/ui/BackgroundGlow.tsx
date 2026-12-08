import React from "react";

export interface BackgroundGlowProps {
  showCurves?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export function BackgroundGlow({
  showCurves = true,
  className = "",
  children,
}: BackgroundGlowProps) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* 1. Linear dark gradient: #000000 -> #0B232B -> #060606 */}
      <div
        className="absolute inset-0 pointer-events-none -z-20"
        style={{
          background:
            "linear-gradient(180deg, #000000 2.4%, rgba(11, 35, 43, 0.15) 47%, #060606 100%)",
        }}
      />

      {/* 2. Radial spotlight glow */}
      <div
        className="absolute inset-0 pointer-events-none -z-10"
        style={{
          background:
            "radial-gradient(ellipse 75% 60% at 60% 25%, rgba(0, 102, 255, 0.18) 0%, rgba(0, 194, 255, 0.08) 35%, transparent 70%)",
        }}
      />

      {/* 3. Decorative luminous curves matching Figma */}
      {showCurves && (
        <svg
          className="absolute top-10 right-0 w-[600px] md:w-[900px] h-auto pointer-events-none opacity-40 -z-10"
          viewBox="0 0 1000 600"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M300 0 C 600 150, 900 350, 1000 600"
            stroke="url(#bg-curve-grad-1)"
            strokeWidth="2.5"
          />
          <path
            d="M400 0 C 700 180, 850 420, 950 600"
            stroke="url(#bg-curve-grad-2)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <defs>
            <linearGradient id="bg-curve-grad-1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00C2FF" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#0055FF" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="bg-curve-grad-2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#1E40AF" stopOpacity="0.05" />
            </linearGradient>
          </defs>
        </svg>
      )}

      {children}
    </div>
  );
}
