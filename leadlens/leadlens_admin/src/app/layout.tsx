import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/lib/session";
import { ThemeProvider } from "@/context/ThemeContext";
import { MaintenanceProvider } from "@/context/MaintenanceContext";

export const metadata: Metadata = {
  title: "LeadLens Console | Enterprise Admin Portal",
  description: "Monitor organization calling performance and lead engagement.",
  icons: {
    icon: [
      { url: "/LeadLens Icon BlueAsset 7.png?v=2", type: "image/png" },
      { url: "/favicon.ico?v=2", sizes: "any" },
    ],
    shortcut: "/LeadLens Icon BlueAsset 7.png?v=2",
    apple: "/LeadLens Icon BlueAsset 7.png?v=2",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/LeadLens Icon BlueAsset 7.png?v=2" type="image/png" />
        <link rel="shortcut icon" href="/LeadLens Icon BlueAsset 7.png?v=2" type="image/png" />
        <link rel="apple-touch-icon" href="/LeadLens Icon BlueAsset 7.png?v=2" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=(window.location.pathname||'').toLowerCase();var isExcluded=/^\\/(login|onboarding|getting-started|setup|change-password|inactive)(\\/|$)/.test(p);var t=localStorage.getItem('leadlens_theme');if(!isExcluded&&t==='light'){document.documentElement.classList.remove('dark');document.documentElement.classList.add('light');document.documentElement.setAttribute('data-theme','light');}else{document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');document.documentElement.setAttribute('data-theme','dark');}}catch(e){}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-[#030712] text-slate-100 font-sans selection:bg-blue-600 selection:text-white transition-colors duration-200">
        <ThemeProvider>
          <MaintenanceProvider>
            <SessionProvider>{children}</SessionProvider>
          </MaintenanceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
