"use client";

import React, { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseRadius: number;
  pulseSpeed: number;
  pulsePhase: number;
}

export default function PlexusParticles({
  className = "",
  particleCount = 55,
  maxDistance = 135,
}: {
  className?: string;
  particleCount?: number;
  maxDistance?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    // Mouse coordinates for gentle interactive parallax
    let mouseX = -1000;
    let mouseY = -1000;
    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };
    const handleMouseLeave = () => {
      mouseX = -1000;
      mouseY = -1000;
    };

    window.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleMouseLeave);

    // Initialize particles clustered in the bottom 70% of the canvas
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * (width || 800),
        y: (height || 300) * 0.35 + Math.random() * (height || 300) * 0.65,
        z: Math.random() * 0.8 + 0.2, // 3D depth scale: 0.2 to 1.0
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.3 - 0.08, // gentle upward drift
        vz: (Math.random() - 0.5) * 0.002,
        baseRadius: Math.random() * 1.8 + 1.2,
        pulseSpeed: Math.random() * 0.03 + 0.02,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }

    let time = 0;
    let isVisible = false;

    const render = () => {
      if (!isVisible) return;
      time += 1;
      ctx.clearRect(0, 0, width, height);

      // Update positions
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.pulsePhase += p.pulseSpeed;

        // Wave motion
        p.x += p.vx + Math.sin(time * 0.02 + p.pulsePhase) * 0.15;
        p.y += p.vy + Math.cos(time * 0.015 + p.pulsePhase) * 0.12;
        p.z += p.vz;

        if (p.z < 0.2) p.z = 1.0;
        if (p.z > 1.0) p.z = 0.2;

        // Mouse avoidance / gentle push
        const dx = p.x - mouseX;
        const dy = p.y - mouseY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120 && dist > 0) {
          const force = (120 - dist) / 120;
          p.x += (dx / dist) * force * 1.5;
          p.y += (dy / dist) * force * 1.5;
        }

        // Screen wrap
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;
        if (p.y < height * 0.2) p.y = height + 10;
        if (p.y > height + 20) p.y = height * 0.2;
      }

      // 1. Draw triangular polygon mesh facets between 3 close particles
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const p1 = particles[i];
          const p2 = particles[j];
          const d12 = Math.hypot(p1.x - p2.x, p1.y - p2.y);

          if (d12 < maxDistance * 0.85) {
            for (let k = j + 1; k < particles.length; k++) {
              const p3 = particles[k];
              const d23 = Math.hypot(p2.x - p3.x, p2.y - p3.y);
              const d31 = Math.hypot(p3.x - p1.x, p3.y - p1.y);

              if (d23 < maxDistance * 0.85 && d31 < maxDistance * 0.85) {
                const avgZ = (p1.z + p2.z + p3.z) / 3;
                const alpha = Math.min(
                  0.07,
                  (1 - Math.max(d12, d23, d31) / (maxDistance * 0.85)) * 0.08 * avgZ
                );
                ctx.fillStyle = `rgba(0, 112, 243, ${alpha})`;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.lineTo(p3.x, p3.y);
                ctx.closePath();
                ctx.fill();
              }
            }
          }
        }
      }

      // 2. Draw connecting plexus lines between close pairs
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const p1 = particles[i];
          const p2 = particles[j];
          const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);

          if (dist < maxDistance) {
            const avgZ = (p1.z + p2.z) / 2;
            const lineAlpha = (1 - dist / maxDistance) * 0.35 * avgZ;
            ctx.strokeStyle = `rgba(0, 180, 255, ${lineAlpha})`;
            ctx.lineWidth = 0.85 * avgZ;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }

      // 3. Draw glowing particle nodes
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const pulse = Math.sin(p.pulsePhase) * 0.4 + 1.0;
        const r = p.baseRadius * p.z * pulse;
        const alpha = 0.4 + p.z * 0.55;

        // Outer glow
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.8);
        gradient.addColorStop(0, `rgba(0, 210, 255, ${alpha})`);
        gradient.addColorStop(0.5, `rgba(0, 112, 243, ${alpha * 0.5})`);
        gradient.addColorStop(1, "rgba(0, 70, 200, 0)");

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Core bright center
        ctx.fillStyle = `rgba(230, 245, 255, ${alpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) {
          cancelAnimationFrame(animationFrameId);
          animationFrameId = requestAnimationFrame(render);
        } else {
          cancelAnimationFrame(animationFrameId);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [particleCount, maxDistance]);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full pointer-events-none select-none ${className}`}
    />
  );
}
