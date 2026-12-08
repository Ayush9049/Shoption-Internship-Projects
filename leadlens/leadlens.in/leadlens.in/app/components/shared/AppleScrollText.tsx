"use client";

import React, { useRef } from "react";
import { motion, useScroll, useTransform, MotionValue } from "framer-motion";

interface AppleScrollTextProps {
  children: string;
  className?: string;
}

export default function AppleScrollText({
  children,
  className = "",
}: AppleScrollTextProps) {
  const containerRef = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 0.92", "start 0.62"],
  });

  const words = children.split(" ");

  return (
    <p ref={containerRef} className={className}>
      {words.map((word, i) => {
        const start = i / words.length;
        const end = Math.min(1, start + 1.2 / words.length);
        return (
          <Word key={i} progress={scrollYProgress} range={[start, end]}>
            {word}
          </Word>
        );
      })}
    </p>
  );
}

function Word({
  children,
  progress,
  range,
}: {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.35, 1]);

  return (
    <span className="relative inline-block mr-[0.28em] last:mr-0 select-text">
      <motion.span
        style={{ opacity }}
        className="transition-colors duration-150 inline-block"
      >
        {children}
      </motion.span>
    </span>
  );
}

