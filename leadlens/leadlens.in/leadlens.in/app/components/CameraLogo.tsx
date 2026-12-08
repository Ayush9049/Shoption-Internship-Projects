import React from "react";
import styles from "./CameraLogo.module.css";

interface CameraLogoProps {
  className?: string;
  size?: number | string;
}

export default function CameraLogo({ className = "", size = "100%" }: CameraLogoProps) {
  return (
    <div 
      className={`${styles.logoContainer} ${className}`} 
      style={{ width: size, height: size }}
      role="img"
      aria-label="LeadLens Logo"
    >
      {/* Layer 1: Static Outer Brackets (Blue) */}
      <svg
        viewBox="0 0 100 100"
        className={styles.staticOuter}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Top-Left Bracket */}
        <path
          d="M 32 15 H 20 C 17.238 15 15 17.238 15 20 V 32"
          stroke="#1F8FFF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Top-Right Bracket */}
        <path
          d="M 68 15 H 80 C 82.762 15 85 17.238 85 20 V 32"
          stroke="#1F8FFF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Bottom-Left Bracket */}
        <path
          d="M 15 68 V 80 C 15 82.762 17.238 85 20 85 H 32"
          stroke="#1F8FFF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Bottom-Right Bracket */}
        <path
          d="M 85 68 V 80 C 85 82.762 82.762 85 80 85 H 68"
          stroke="#1F8FFF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Layer 2: Rotating Inner Shutter/Aperture (Green) */}
      <svg
        viewBox="0 0 100 100"
        className={styles.rotatingInner}
        xmlns="http://www.w3.org/2000/svg"
      >
        <g transform="translate(50, 50)">
          {/* 6 Overlapping Shutter Blades rotated around the center (0, 0) */}
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <path
              key={angle}
              transform={`rotate(${angle})`}
              d="M 0 -22 C -6 -22 -11.5 -19.5 -15.5 -15.5 L -5 -6 A 8 8 0 0 1 0 -11 Z"
              fill="#10B981"
            />
          ))}
          {/* Central circular element to tie the blades together */}
          <circle cx="0" cy="0" r="4" fill="#050816" />
        </g>
      </svg>
    </div>
  );
}
