"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import Footer from "./components/Footer";
import HeroSection from "./components/home/HeroSection";
import ConversationsViewSection from "./components/home/ConversationsViewSection";
import AiSentimentSection from "./components/home/AiSentimentSection";
import LeadManagementSection from "./components/home/LeadManagementSection";
import WhatsAppCampaignsSection from "./components/home/WhatsAppCampaignsSection";
import CustomerInteractionsSection from "./components/home/CustomerInteractionsSection";
import BookDemoCtaSection from "./components/home/BookDemoCtaSection";
import { Navbar } from "./components/shared/Navbar";
import ScrollStack, { ScrollStackItem } from "@/components/ScrollStack";

export default function Home() {
  // Always start at the top on load/reload unless navigating to an anchor hash
  useEffect(() => {
    if (typeof window !== 'undefined') {
      history.scrollRestoration = 'manual';
      if (window.location.hash) {
        const hash = window.location.hash;
        setTimeout(() => {
          const el = document.querySelector(hash);
          if (el) {
            if ((window as any).__lenis) {
              (window as any).__lenis.scrollTo(el, { offset: -20 });
            } else {
              el.scrollIntoView({ behavior: "smooth" });
            }
          }
        }, 150);
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
    }
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#060606]">
      {/* ── Modern Navigation ── */}
      <Navbar />

      {/* ── New Hero Section (Figma 1:1) ── */}
      <HeroSection />

      {/* ── Section 2: Conversations View (Figma 1:1) ── */}
      <div id="features">
        <ConversationsViewSection />
      </div>

      {/* ── Section 3: AI Sentiment Analysis (Figma 1:1) ── */}
      <div id="ai-sentiment">
        <AiSentimentSection />
      </div>

      {/* ── Scroll Stack (Lead Management & WhatsApp Campaigns - Solutions Section) ── */}
      <div id="solutions" className="w-full scroll-mt-20">
        <ScrollStack
          useWindowScroll={true}
          itemDistance={80}
          itemStackDistance={20}
          stackPosition="80px"
          itemScale={0.04}
          baseScale={0.93}
          dimAmount={0.25}
          holdDistance={120}
          className="w-full"
        >
          {/* Card 1: Lead Management & Assignment */}
          <ScrollStackItem
            id="lead-management"
            itemClassName="h-[calc(100dvh-90px)] min-h-[560px] xs:min-h-[590px] sm:min-h-[620px] max-h-[920px] bg-[#060606] border border-white/[0.12] rounded-[24px] sm:rounded-[32px] overflow-hidden shadow-[0_-8px_32px_rgba(0,0,0,0.7),0_24px_48px_rgba(0,0,0,0.9)]"
          >
            <LeadManagementSection />
          </ScrollStackItem>

          {/* Card 2: WhatsApp Campaigns */}
          <ScrollStackItem
            id="whatsapp-campaigns"
            itemClassName="h-[calc(100dvh-90px)] min-h-[560px] xs:min-h-[590px] sm:min-h-[620px] max-h-[920px] bg-[#060606] border border-white/[0.12] rounded-[24px] sm:rounded-[32px] overflow-hidden shadow-[0_-8px_32px_rgba(0,0,0,0.7),0_24px_48px_rgba(0,0,0,0.9)]"
          >
            <WhatsAppCampaignsSection />
          </ScrollStackItem>
        </ScrollStack>
      </div>

      {/* ── Section 6: All Customer Interactions in One Place (Figma 1:1) ── */}
      <CustomerInteractionsSection />

      {/* ── Pre-Footer Platform Experience ── */}
      <BookDemoCtaSection />

      {/* Footer */}
      <Footer />
    </div>
  );
}
