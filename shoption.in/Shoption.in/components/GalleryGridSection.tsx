"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import Image from "next/image"; 

// Mock data based on the provided directories and some general homepage images.
// The user can swap these out or add more as needed.
const GALLERY_IMAGES = [
  { id: 1, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5091.JPG', alt: 'Event' },
  { id: 2, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5092.JPG', alt: 'Event' },
  { id: 3, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5100.JPG', alt: 'Event' },
  { id: 4, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5179.JPG', alt: 'Event' },
  { id: 5, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5201.JPG', alt: 'Event' },
  { id: 6, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5214.JPG', alt: 'Event' },
  { id: 7, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5262.JPG', alt: 'Event' },
  { id: 8, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5286.JPG', alt: 'Event' },
  { id: 9, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5358.JPG', alt: 'Event' },
  { id: 10, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5387.JPG', alt: 'Event' },
  { id: 11, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5430.JPG', alt: 'Event' },
  { id: 12, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5444.JPG', alt: 'Event' },
  { id: 13, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5450.JPG', alt: 'Event' },
  { id: 14, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5479.JPG', alt: 'Event' },
  { id: 15, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5561.JPG', alt: 'Event' },
  { id: 16, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5562.JPG', alt: 'Event' },
  { id: 17, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5563.JPG', alt: 'Event' },
  { id: 18, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5575.JPG', alt: 'Event' },
  { id: 19, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5576.JPG', alt: 'Event' },
  { id: 20, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5577.JPG', alt: 'Event' },
  { id: 21, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5595.JPG', alt: 'Event' },
  { id: 22, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5596.JPG', alt: 'Event' },
  { id: 23, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5611.JPG', alt: 'Event' },
  { id: 24, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5612.JPG', alt: 'Event' },
  { id: 25, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5626.JPG', alt: 'Event' },
  { id: 26, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5812.JPG', alt: 'Event' },
  { id: 27, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5842.JPG', alt: 'Event' },
  { id: 28, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5843.JPG', alt: 'Event' },
  { id: 29, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_5844.JPG', alt: 'Event' },
  { id: 30, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_6063.JPG', alt: 'Event' },
  { id: 31, category: 'Events', src: '/homepage/Shoption website gallery(new)/Event/Event/_MG_6064.JPG', alt: 'Event' },
  { id: 32, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0075.JPG', alt: 'Dealer Network' },
  { id: 33, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0131.JPG', alt: 'Dealer Network' },
  { id: 34, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0134.JPG', alt: 'Dealer Network' },
  { id: 35, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0150.JPG', alt: 'Dealer Network' },
  { id: 36, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0266.JPG', alt: 'Dealer Network' },
  { id: 37, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0510.JPG', alt: 'Dealer Network' },
  { id: 38, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0513.JPG', alt: 'Dealer Network' },
  { id: 39, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0514.JPG', alt: 'Dealer Network' },
  { id: 40, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0515.JPG', alt: 'Dealer Network' },
  { id: 41, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0516.JPG', alt: 'Dealer Network' },
  { id: 42, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0517.JPG', alt: 'Dealer Network' },
  { id: 43, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0518.JPG', alt: 'Dealer Network' },
  { id: 44, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0519.JPG', alt: 'Dealer Network' },
  { id: 45, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0661.JPG', alt: 'Dealer Network' },
  { id: 46, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0675.JPG', alt: 'Dealer Network' },
  { id: 47, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0703.JPG', alt: 'Dealer Network' },
  { id: 48, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A0826.JPG', alt: 'Dealer Network' },
  { id: 49, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A3612.JPG', alt: 'Dealer Network' },
  { id: 50, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A3950.JPG', alt: 'Dealer Network' },
  { id: 51, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A3964.JPG', alt: 'Dealer Network' },
  { id: 52, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A4035.JPG', alt: 'Dealer Network' },
  { id: 53, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A4061.JPG', alt: 'Dealer Network' },
  { id: 54, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A4107.JPG', alt: 'Dealer Network' },
  { id: 55, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A4190.JPG', alt: 'Dealer Network' },
  { id: 56, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/0T8A4285.JPG', alt: 'Dealer Network' },
  { id: 57, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_092218.jpg', alt: 'Dealer Network' },
  { id: 58, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_092229.jpg', alt: 'Dealer Network' },
  { id: 59, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_092233.jpg', alt: 'Dealer Network' },
  { id: 60, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_092252.jpg', alt: 'Dealer Network' },
  { id: 61, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_094644.jpg', alt: 'Dealer Network' },
  { id: 62, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121705.jpg', alt: 'Dealer Network' },
  { id: 63, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121719.jpg', alt: 'Dealer Network' },
  { id: 64, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121740.jpg', alt: 'Dealer Network' },
  { id: 65, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121829_001.jpg', alt: 'Dealer Network' },
  { id: 66, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121829_027.jpg', alt: 'Dealer Network' },
  { id: 67, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121829_028.jpg', alt: 'Dealer Network' },
  { id: 68, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121840_001.jpg', alt: 'Dealer Network' },
  { id: 69, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251011_121920.jpg', alt: 'Dealer Network' },
  { id: 70, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/20251012_122742.jpg', alt: 'Dealer Network' },
  { id: 71, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/DSC04473.JPG', alt: 'Dealer Network' },
  { id: 72, category: 'Dealer Network', src: '/homepage/Shoption website gallery(new)/Delaer meet/DSC04531.JPG', alt: 'Dealer Network' }
];

const CATEGORIES = ['All', 'Dealer Network', 'Events'];

export default function GalleryGridSection() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);
  const [columnCount, setColumnCount] = useState(4);

  useEffect(() => {
    const updateColumns = () => {
      if (window.innerWidth >= 1280) setColumnCount(4);
      else if (window.innerWidth >= 1024) setColumnCount(3);
      else if (window.innerWidth >= 640) setColumnCount(2);
      else setColumnCount(1);
    };
    
    updateColumns();
    window.addEventListener('resize', updateColumns);
    return () => window.removeEventListener('resize', updateColumns);
  }, []);

  const handleTabChange = (category: string) => {
    setActiveCategory(category);
    setVisibleCount(12);
  };

  const filteredImages = activeCategory === "All" 
    ? GALLERY_IMAGES 
    : GALLERY_IMAGES.filter(img => img.category === activeCategory);

  const displayedImages = filteredImages.slice(0, visibleCount);

  // Distribute images into columns
  const columns: typeof GALLERY_IMAGES[] = Array.from({ length: columnCount }, () => []);
  displayedImages.forEach((img, i) => {
    columns[i % columnCount].push(img);
  });

  return (
    <section className="w-full bg-[#050608] py-16 lg:py-24 px-6 lg:px-10">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Categories Tab Row */}
        <div className="flex flex-wrap items-center gap-3 mb-12">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              onClick={() => handleTabChange(category)}
              className={`px-6 py-2.5 rounded-full text-[14px] font-medium transition-all duration-300 border ${
                activeCategory === category
                  ? "bg-[#00A63E] border-[#00A63E] text-white"
                  : "bg-transparent border-white/10 text-[#8e95a0] hover:border-white/30 hover:text-white"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Masonry Image Grid using Flex Columns */}
        <div className="flex gap-6 items-start w-full">
          {columns.map((column, colIndex) => (
            <div key={colIndex} className="flex flex-col gap-6 w-full">
              {column.map((image) => (
                <div 
                  key={image.id} 
                  className="relative w-full rounded-2xl overflow-hidden cursor-pointer group shadow-lg border border-white/5 bg-white/5"
                  onClick={() => setSelectedImage(image.src)}
                >
                  <img 
                    src={image.src} 
                    alt={image.alt}
                    loading="lazy"
                    className="w-full h-auto object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                  />
                  {/* Subtle hover overlay */}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300" />
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Load More Button */}
        {visibleCount < filteredImages.length && (
          <div className="flex justify-center mt-12">
            <button
              onClick={() => setVisibleCount(prev => prev + 12)}
              className="bg-[#1b251d] border border-[#00A63E] text-white hover:bg-[#253227] transition-colors px-8 py-3 rounded-full text-[14px] font-medium"
            >
              Load More Moments
            </button>
          </div>
        )}
      </div>

      {/* Full-screen Lightbox Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          onClick={() => setSelectedImage(null)}
        >
          <button 
            className="absolute top-6 right-6 sm:top-10 sm:right-10 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 p-3 rounded-full transition-all z-[210]"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedImage(null);
            }}
          >
            <X className="w-6 h-6 sm:w-8 sm:h-8" />
          </button>
          <div 
            className="relative w-full h-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image 
              src={selectedImage}
              alt="Expanded view"
              fill
              className="object-contain"
              sizes="100vw"
            />
          </div>
        </div>
      )}
    </section>
  );
}
