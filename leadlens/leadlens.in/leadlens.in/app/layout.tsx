import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { checkMaintenanceMode } from "../lib/firebaseAdmin";
import { cn } from "@/lib/utils";
import { SmoothScrollProvider } from "./components/shared/SmoothScrollProvider";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "LeadLens - Call Tracking & Analytics",
  description: "Track, record, and analyze your team's calls to optimize sales performance and increase conversions.",
  icons: {
    icon: [
      { url: "/leadlens_icon.svg", type: "image/svg+xml" },
      { url: "/leadlens_icon.png", type: "image/png" },
    ],
    shortcut: "/leadlens_icon.png",
    apple: "/leadlens_icon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Get the current path to avoid redirect loop on /maintenance
  const headersList = await headers();
  const pathname = headersList.get("x-invoke-path") || headersList.get("x-pathname") || "";
  const isMaintenancePage = pathname.startsWith("/maintenance") || pathname.startsWith("/api");

  if (pathname && !isMaintenancePage) {
    const isActive = await checkMaintenanceMode();
    if (isActive) {
      redirect("/maintenance");
    }
  }

  return (
    <html lang="en" className={cn("h-full", "antialiased", plusJakartaSans.variable, plusJakartaSans.className)}>
      <body className={cn("min-h-full flex flex-col bg-[#050816] text-[#001f3f] font-sans", plusJakartaSans.className)}>
        <SmoothScrollProvider>
          {children}
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
