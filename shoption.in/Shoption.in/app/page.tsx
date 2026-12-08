import HeroSection from "@/components/HeroSection";
import AppShowcaseSection from "@/components/AppShowcaseSection";
import GbruSection from "@/components/GbruSection";
import DealerSection from "@/components/DealerSection";
import DealerCreditSection from "@/components/DealerCreditSection";
import FarmerSection from "@/components/FarmerSection";
import AmbassadorSection from "@/components/AmbassadorSection";
import NovaSection from "@/components/NovaSection";
import FeaturedProductsSection from "@/components/FeaturedProductsSection";
import BestSellersSection from "@/components/BestSellersSection";
import TrustAndImpactSection from "@/components/TrustAndImpactSection";
import IndustryRecognitionSection from "@/components/IndustryRecognitionSection";
import InsideShoptionSection from "@/components/InsideShoptionSection";
import OurImpactSection from "@/components/OurImpactSection";
import DownloadAppSection from "@/components/DownloadAppSection";
import CtaSection from "@/components/CtaSection";
import FooterSection from "@/components/FooterSection";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0C141C] relative">
      {/* Global Background Glows for Parallax Stack */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        {/* Hourglass Background Glow */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            background: "conic-gradient(from 315deg at 50% 40%, rgba(0, 159, 47, 0.8) 0deg 90deg, transparent 90deg 180deg, rgba(0, 159, 47, 0.8) 180deg 270deg, transparent 270deg 360deg)",
            filter: "blur(120px)",
          }}
        />

        {/* Bottom Cone Glow */}
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[800px] h-[300px] opacity-30"
          style={{
            background: "conic-gradient(from 135deg at 50% 0%, rgba(0, 159, 47, 0.7) 0deg 90deg, transparent 90deg 360deg)",
            filter: "blur(24px)",
          }}
        />
      </div>

      <div className="relative z-[100]">
        <HeroSection />

        <AppShowcaseSection />

        {/* GBRU pulls up against the card's sticky wrapper which is now inside AppShowcaseSection */}
        <section className="relative z-10 -mt-[500vh]">
          <GbruSection />
        </section>

        {/* Dealer section pulls up against GBRU's sticky wrapper */}
        <section className="relative z-20 -mt-[400vh]">
          <DealerSection />
        </section>

        {/* Dealer Credit section pulls up against Dealer's sticky wrapper */}
        <section className="relative z-30 -mt-[300vh]">
          <DealerCreditSection />
        </section>

        {/* Farmer section stacked over Dealer Credit */}
        <section className="relative z-40 -mt-[200vh]">
          <FarmerSection />
        </section>

        {/* Ambassador section stacked over Farmer */}
        <section className="relative z-50 -mt-[100vh]">
          <AmbassadorSection />
        </section>
      </div>

      {/* Static Sections */}
      <NovaSection />
      <FeaturedProductsSection />
      <BestSellersSection />
      <TrustAndImpactSection />
      <IndustryRecognitionSection />
      <InsideShoptionSection />
      <OurImpactSection />
      <DownloadAppSection />
      <CtaSection />
      <FooterSection />
    </main>
  );
}
