import React from 'react';

const VALUES = [
  {
    title: "People",
    description: "Prioritizing human potential\nthrough meaningful support\nand community\nengagement."
  },
  {
    title: "Innovation",
    description: "Developing precision tools\nthat redefine efficiency\nand sustainability in\nevery field."
  },
  {
    title: "Partnership",
    description: "Building a resilient\nnetwork of dealers and\nfarmers focused on\nshared prosperity."
  },
  {
    title: "Impact",
    description: "Measuring success by the\ntangible growth and\nsecurity of India's\nagricultural ecosystem."
  }
];

export default function GalleryValuesSection() {
  return (
    <section className="w-full bg-[#050608] py-16 lg:py-24 px-6 lg:px-10 border-t border-white/5">
      <div className="max-w-[1400px] mx-auto flex flex-col items-center">
        
        {/* Header */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-white text-[24px] sm:text-[28px] font-semibold">
            Values That Drive Us
          </h2>
          <p className="text-[#8e95a0] text-[14px] sm:text-[16px] max-w-[600px] mx-auto">
            The pillars of our agritech revolution, reflected in every image and every handshake.
          </p>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
          {VALUES.map((value, index) => (
            <div 
              key={index} 
              className="bg-[#111316] border border-white/5 rounded-[20px] p-8 min-h-[320px] flex flex-col justify-start hover:border-white/10 transition-colors"
            >
              <h3 className="text-white text-[18px] font-semibold mb-6">
                {value.title}
              </h3>
              <p className="text-[#8e95a0] text-[16px] sm:text-[17px] leading-[1.6] whitespace-pre-line">
                {value.description}
              </p>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
