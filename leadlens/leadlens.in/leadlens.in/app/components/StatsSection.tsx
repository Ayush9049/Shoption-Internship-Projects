"use client";

import { Phone, PhoneCall, ShieldCheck, IndianRupee } from "lucide-react";
import { LucideIcon } from "lucide-react";

interface Stat {
  value: string;
  label: string;
  icon: LucideIcon;
  valueColor: string;
  iconBg: string;
  iconColor: string;
}

const stats: Stat[] = [
  {
    value: "18%",
    label: "Lead\nConversation",
    icon: Phone,
    valueColor: "#00E676",
    iconBg: "rgba(0, 230, 118, 0.10)",
    iconColor: "#00B8FF",
  },
  {
    value: "32K",
    label: "Call Tracked",
    icon: PhoneCall,
    valueColor: "#3DD9FF",
    iconBg: "rgba(61, 217, 255, 0.10)",
    iconColor: "#00B8FF",
  },
  {
    value: "95%",
    label: "Recording\nAccuracy",
    icon: ShieldCheck,
    valueColor: "#00B8FF",
    iconBg: "rgba(0, 184, 255, 0.10)",
    iconColor: "#00B8FF",
  },
  {
    value: "₹123k",
    label: "Revenue\nGenerated",
    icon: IndianRupee,
    valueColor: "#3DD9FF",
    iconBg: "rgba(61, 217, 255, 0.10)",
    iconColor: "#00B8FF",
  },
];

export default function StatsSection() {
  return (
    <section className="w-full flex justify-center px-4 sm:px-6 pt-16 pb-4 bg-[#050816]">
      {/* Outer glow wrapper */}
      <div
        className="w-full max-w-[1200px] rounded-2xl"
        style={{
          boxShadow: "0 0 40px rgba(0, 184, 255, 0.12), 0 4px 32px rgba(0,0,0,0.4)",
        }}
      >
        {/* Stats Card */}
        <div
          className="w-full rounded-2xl overflow-hidden group transition-all duration-300 hover:-translate-y-1"
          style={{
            background: "linear-gradient(135deg, #101827 0%, #0d1520 100%)",
            border: "1px solid rgba(0, 184, 255, 0.25)",
          }}
        >
          {/* Subtle top highlight line */}
          <div
            className="w-full h-[1px]"
            style={{
              background: "linear-gradient(90deg, transparent, rgba(0,184,255,0.4), rgba(61,217,255,0.4), transparent)",
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat, i) => {
              const Icon = stat.icon;
              const isLast = i === stats.length - 1;

              return (
                <div
                  key={i}
                  className={`relative flex items-center gap-4 px-6 py-7 transition-all duration-300 group/item ${
                    !isLast ? "border-b sm:border-b-0 sm:border-r border-white/[0.06]" : ""
                  } ${i === 1 ? "sm:border-b lg:border-b-0" : ""} ${i === 0 ? "sm:border-b lg:border-b-0" : ""}`}
                  style={{
                    ...(i < 2 && { borderBottomColor: "rgba(255,255,255,0.06)" }),
                  }}
                >
                  {/* Vertical divider overlay — always visible on lg */}
                  {!isLast && (
                    <div
                      className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2 w-px"
                      style={{
                        height: "60%",
                        background: "linear-gradient(180deg, transparent, rgba(0,184,255,0.3), transparent)",
                      }}
                    />
                  )}

                  {/* Icon circle */}
                  <div
                    className="shrink-0 w-14 h-14 rounded-full flex items-center justify-center transition-transform duration-300 group-hover/item:scale-110"
                    style={{
                      background: stat.iconBg,
                      border: `1px solid rgba(0, 184, 255, 0.2)`,
                      boxShadow: "0 0 16px rgba(0, 184, 255, 0.08)",
                    }}
                  >
                    <Icon
                      size={26}
                      strokeWidth={1.8}
                      style={{ color: stat.iconColor }}
                    />
                  </div>

                  {/* Text */}
                  <div className="min-w-0">
                    <p
                      className="text-[34px] font-extrabold leading-none tracking-tight transition-all duration-300 group-hover/item:brightness-110"
                      style={{ color: stat.valueColor }}
                    >
                      {stat.value}
                    </p>
                    <p className="text-sm font-medium text-[#94A3B8] mt-1 whitespace-pre-line leading-snug">
                      {stat.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Subtle bottom highlight line */}
          <div
            className="w-full h-[1px]"
            style={{
              background: "linear-gradient(90deg, transparent, rgba(0,184,255,0.15), transparent)",
            }}
          />
        </div>
      </div>
    </section>
  );
}
