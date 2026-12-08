import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "dark" | "interactive" | "subtle" | "outline";
  children: React.ReactNode;
  className?: string;
}

export function Card({
  variant = "dark",
  children,
  className = "",
  ...props
}: CardProps) {
  const variantStyles = {
    dark: "bg-[#0A1020]/75 backdrop-blur-xl border border-white/10 shadow-xl",
    interactive:
      "bg-[#0A1228]/70 backdrop-blur-xl border border-[#00C2FF]/15 hover:border-[#00C2FF]/40 hover:shadow-[0_12px_36px_-8px_rgba(0,102,255,0.25)] hover:-translate-y-1 transition-all duration-300",
    subtle: "bg-white/[0.03] backdrop-blur-md border border-white/5",
    outline: "border border-white/15 bg-transparent",
  }[variant];

  return (
    <div className={`rounded-2xl ${variantStyles} ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-6 pb-3 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={`text-xl sm:text-2xl font-bold text-white tracking-tight ${className}`}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={`text-sm text-[#94A3B8] leading-relaxed mt-1.5 ${className}`} {...props}>
      {children}
    </p>
  );
}

export function CardContent({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-6 pt-0 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-6 pt-0 flex items-center ${className}`} {...props}>
      {children}
    </div>
  );
}
