"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

const carouselItems = [
  {
    id: 1,
    title: "GBRU Mobile Auto",
    category: "AUTOMATION",
    description: "Manage your farm's pump sets remotely with precision and zero latency.",
    image: "/homepage/mobile_auto.png",
    link: "/products/mobile-auto",
  },
  {
    id: 2,
    title: "4G Solar Camera",
    category: "SECURITY",
    description: "24/7 autonomous surveillance powered by the sun and connected by 4G.",
    image: "/homepage/Solar_camera.jpg",
    link: "/products/solar-camera",
  },
  {
    id: 3,
    title: "Battery Spray Pump",
    category: "ESSENTIALS",
    description: "High-capacity battery powered sprayer for efficient and uniform crop protection.",
    image: "/homepage/spray_pump.png",
    link: "/products/spray-pump",
  },
  {
    id: 4,
    title: "Manual Seeder",
    category: "ESSENTIALS",
    description: "Ergonomic manual seeder designed for uniform seed distribution and reduced labor.",
    image: "/homepage/seeder.png",
    link: "/products/seeder",
  },
  {
    id: 5,
    title: "Agricultural Drone",
    category: "AUTOMATION",
    description: "Precision aerial spraying and crop monitoring for large scale farming efficiency.",
    image: "/homepage/drone.png",
    link: "/products/drone",
  }
];

export default function BestSellersSection() {
  const [currentIndex, setCurrentIndex] = useState(0);

  const isLastItem = currentIndex === carouselItems.length - 1;

  const handleNext = () => {
    if (currentIndex < carouselItems.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setCurrentIndex(0); // loop back to start
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    } else {
      setCurrentIndex(carouselItems.length - 1); // loop back to end
    }
  };

  return (
    <section className="relative w-full bg-[#06080A] py-24 z-10 flex flex-col items-center overflow-hidden">
      {/* Header */}
      <div className="relative z-20 flex flex-col items-center text-center px-6 lg:px-16 w-full max-w-[1280px] mx-auto mb-16">
        <h3 className="text-[#009F2F] uppercase text-[13px] font-semibold tracking-[0.15em] mb-4">
          BEST SELLERS
        </h3>

        <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full lg: text-white">
          Trusted by Farmers. <br className="hidden sm:block" />
          Built for <span className="text-[#009F2F]">Every Field.</span>
        </h2>
      </div>

      {/* Sliding Carousel Track */}
      <div className="w-full max-w-[1280px] mx-auto px-4 lg:px-8">
        <div className="flex w-full">
          {carouselItems.map((item, idx) => {
            const isActive = idx === currentIndex;
            const isPreview = idx === currentIndex + 1;
            const isVisible = isActive || isPreview;

            // Width and Margin logic to drive the sliding animation
            let widthClass = "w-0";
            let marginClass = "mr-0";

            if (isActive) {
              widthClass = isLastItem ? "w-full" : "w-[84%] sm:w-[85%] lg:w-[65%]";
              marginClass = isLastItem ? "mr-0" : "mr-3 lg:mr-6";
            } else if (isPreview) {
              widthClass = "w-[13%] sm:w-[15%] lg:w-[35%]";
              marginClass = "mr-0";
            }

            return (
              <div
                key={item.id}
                onClick={isPreview ? handleNext : undefined}
                className={`relative h-[420px] sm:h-[500px] lg:h-[600px] shrink-0 overflow-hidden transition-all duration-700 ease-in-out rounded-[24px] sm:rounded-[32px] group ${widthClass} ${marginClass} ${isVisible ? 'opacity-100 border border-white/10 shadow-lg' : 'opacity-0 border-0'} ${isPreview ? 'cursor-pointer' : ''}`}
              >
                {/* Background Image & Gradients */}
                <div className="absolute inset-0 z-0 bg-black">
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    className={`object-cover transition-all duration-700 ease-out ${isActive ? 'opacity-100 group-hover:scale-105' : 'opacity-50 group-hover:opacity-60'}`}
                  />

                  {/* Active Card Gradients */}
                  <div className={`absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent transition-opacity duration-700 ${isActive ? 'opacity-100' : 'opacity-0'}`} />
                  <div className={`absolute inset-0 bg-gradient-to-r from-black/50 via-transparent to-transparent transition-opacity duration-700 ${isActive ? 'opacity-100' : 'opacity-0'}`} />

                  {/* Preview Card Gradients */}
                  <div className={`absolute inset-0 bg-gradient-to-b from-[#06080A]/80 via-transparent to-transparent h-[40%] transition-opacity duration-700 ${isPreview ? 'opacity-100' : 'opacity-0'}`} />
                  <div className={`absolute inset-0 bg-gradient-to-t from-[#06080A]/90 via-[#06080A]/40 to-transparent mt-auto h-[50%] transition-opacity duration-700 ${isPreview ? 'opacity-100' : 'opacity-0'}`} />
                </div>

                {/* --- ACTIVE CONTENT LAYER --- */}
                <div className={`absolute inset-0 p-5 sm:p-8 lg:p-12 h-full flex ${isLastItem ? 'flex-col lg:flex-row justify-end lg:justify-between items-start lg:items-end gap-4 lg:gap-6' : 'flex-col justify-end'} transition-all duration-700 z-10 ${isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>

                  <div className={`flex flex-col ${isLastItem ? 'max-w-[600px]' : ''}`}>
                    <div className="bg-black/40 backdrop-blur-md border border-white/10 text-[#009F2F] px-3 py-1 sm:px-4 sm:py-1.5 rounded-full text-[10px] sm:text-[11px] font-bold tracking-widest uppercase w-fit mb-2 sm:mb-4">
                      {item.category}
                    </div>
                    <h3 className="text-white font-bold text-[22px] sm:text-[32px] lg:text-[36px] leading-[1.1] tracking-[-0.5px] mb-2 sm:mb-4">
                      {item.title}
                    </h3>
                    <p className="text-white/70 text-[13px] sm:text-[15px] leading-[18px] sm:leading-[24px] mb-4 sm:mb-6 max-w-[400px]">
                      {item.description}
                    </p>
                    <Link href="https://gbru.shoption.in/" target="_blank" className={`text-[#009F2F] text-[12px] sm:text-[14px] font-semibold flex items-center gap-2 hover:gap-3 transition-all w-fit ${isActive ? 'pointer-events-auto' : 'pointer-events-none'}`}>
                      Explore Product <span className="text-base sm:text-lg">→</span>
                    </Link>
                  </div>

                  {/* If last item, render controls on the active card itself for desktop */}
                  {isLastItem && isActive && (
                    <div className="hidden lg:flex flex-col items-end gap-6 pointer-events-auto">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePrev();
                          }}
                          className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors z-20 cursor-pointer"
                        >
                          <ChevronLeft className="w-6 h-6 text-white/70" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNext();
                          }}
                          className="w-12 h-12 rounded-full bg-[#009F2F] border border-white/10 flex items-center justify-center hover:bg-[#008f2a] transition-colors z-20 cursor-pointer"
                        >
                          <ChevronRight className="w-6 h-6 text-white" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        {carouselItems.map((_, dotIdx) => (
                          <div
                            key={dotIdx}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCurrentIndex(dotIdx);
                            }}
                            className={`h-1.5 rounded-full transition-all duration-500 cursor-pointer ${dotIdx === currentIndex ? "w-8 bg-[#009F2F]" : "w-4 bg-white/40"}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* --- PREVIEW CONTENT LAYER (DESKTOP ONLY FOR TEXT/BUTTONS) --- */}
                <div className={`absolute inset-0 p-8 h-full flex flex-col justify-between transition-all duration-700 z-10 ${isPreview ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>

                  {/* Top Text (Desktop only) */}
                  <div className="hidden lg:block">
                    <span className="text-white/60 text-[13px] font-medium mb-1 block">Next Up</span>
                    <h4 className="text-white text-[18px] font-semibold">{item.title}</h4>
                  </div>

                  {/* Bottom Controls (Desktop only preview card controls) */}
                  <div className={`hidden lg:flex items-center justify-between mt-auto ${isPreview ? 'pointer-events-auto' : 'pointer-events-none'}`}>

                    <div className="flex items-center gap-2">
                      {carouselItems.map((_, dotIdx) => (
                        <div
                          key={dotIdx}
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentIndex(dotIdx);
                          }}
                          className={`h-1 rounded-full transition-all duration-500 cursor-pointer ${dotIdx === currentIndex ? "w-8 bg-[#009F2F]" : "w-4 bg-white/20"}`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePrev();
                        }}
                        className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors z-20 cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5 text-white/70" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNext();
                        }}
                        className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors z-20 cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5 text-white/70" />
                      </button>
                    </div>

                  </div>
                </div>

              </div>
            );
          })}
        </div>

        {/* Dedicated Mobile Navigation Row (< lg) */}
        <div className="flex lg:hidden items-center justify-between mt-4 px-2">
          {/* Mobile Progress Dots */}
          <div className="flex items-center gap-1.5">
            {carouselItems.map((_, dotIdx) => (
              <button
                key={dotIdx}
                onClick={() => setCurrentIndex(dotIdx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${dotIdx === currentIndex ? "w-7 bg-[#009F2F]" : "w-3 bg-white/30"}`}
                aria-label={`Go to slide ${dotIdx + 1}`}
              />
            ))}
          </div>

          {/* Mobile Previous / Next Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              className="w-10 h-10 rounded-full bg-[#12161A] border border-white/15 flex items-center justify-center text-white/80 active:scale-95 transition-all shadow-md"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNext}
              className="w-10 h-10 rounded-full bg-[#009F2F] border border-white/20 flex items-center justify-center text-white active:scale-95 transition-all shadow-md"
              aria-label="Next slide"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
