"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function DownloadQRPage() {
  const [downloadUrl, setDownloadUrl] = useState("");

  useEffect(() => {
    // Dynamically get the current origin to create the full /download URL
    setDownloadUrl(`${window.location.origin}/download`);
  }, []);

  return (
    <main className="min-h-screen bg-[#050608] flex flex-col items-center justify-center p-6 relative">
      <div className="absolute top-8 left-8">
        <Link href="/" className="flex items-center gap-2 text-white/70 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Home</span>
        </Link>
      </div>

      <div className="bg-[#0e1015] border border-white/10 rounded-[32px] p-8 md:p-12 flex flex-col items-center max-w-[500px] w-full shadow-2xl">
        <div className="relative w-[180px] h-[50px] mb-8">
          <Image
            src="/homepage/logo.png"
            alt="Shoption Logo"
            fill
            className="object-contain"
          />
        </div>

        <h1 className="text-white text-[28px] font-bold text-center mb-4 leading-tight">
          Download the Shoption App
        </h1>
        
        <p className="text-[#8e95a0] text-center text-[16px] mb-8 leading-relaxed">
          Scan the QR code below with your phone's camera to download the app for Android or iOS.
        </p>

        <div className="bg-white p-6 rounded-2xl mb-8 flex items-center justify-center shadow-[0_0_40px_rgba(0,166,62,0.15)]">
          {downloadUrl ? (
            <QRCodeSVG
              value={downloadUrl}
              size={220}
              level="H"
              includeMargin={false}
              fgColor="#000000"
              bgColor="#ffffff"
            />
          ) : (
            <div className="w-[220px] h-[220px] bg-gray-200 animate-pulse rounded-lg flex items-center justify-center text-gray-400">
              Loading...
            </div>
          )}
        </div>

        <div className="flex items-center gap-8 opacity-80">
          <div className="flex flex-col items-center gap-2">
            <Image src="/playstore.svg" alt="Android" width={32} height={32} />
            <span className="text-white/70 text-sm font-medium">Android</span>
          </div>
          <div className="w-px h-8 bg-white/10" />
          <div className="flex flex-col items-center gap-2">
            <Image src="/appstore.svg" alt="iOS" width={32} height={32} />
            <span className="text-white/70 text-sm font-medium">iOS</span>
          </div>
        </div>
      </div>
    </main>
  );
}
