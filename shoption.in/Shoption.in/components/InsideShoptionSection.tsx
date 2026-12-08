"use client";

import Image from "next/image";

export default function InsideShoptionSection() {
  const cards = [
    { title: "Warehouse", image: "/homepage/warehouse.jpg" },
    { title: "Dispatch Operations", image: "/homepage/dispatch.jpg" },
    { title: "Packaging Team", image: "/homepage/packaging.jpg" },
    { title: "Customer Support", image: "/homepage/support.jpg" },
    { title: "Engineering Team", image: "/homepage/engineering_team.jpg" },
    { title: "Quality Inspection", image: "/homepage/quality_inspection.jpg" },
    { title: "Dealer Training", image: "/homepage/dealer_training.jpg" },
    { title: "Logistics & Delivery", image: "/homepage/delivery (1).jpg" },
  ];

  return (
    <section className="relative w-full bg-[#090b0e] py-24 lg:py-32 z-10">
      <div className="max-w-[1280px] mx-auto px-4 lg:px-8">
        {/* Header */}
        <div className="mb-16">
          <h3 className="text-[#009F2F] text-[13px] font-bold tracking-[0.1em] mb-4 flex items-center gap-2">
            03 <span className="uppercase text-[#009F2F]">INSIDE SHOPTION</span>
          </h3>
          
          <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-left text-white mb-6">
            Built by Passionate People
          </h2>

          <p className="text-white/60 text-[16px] leading-[26px] max-w-[600px]">
            Behind every product is a dedicated team working across engineering,
            operations, customer support, warehousing, and logistics to deliver the best
            experience.
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {cards.map((card, index) => (
            <div 
              key={index} 
              className="relative w-full aspect-[4/3] rounded-[32px] overflow-hidden group border border-white/5"
            >
              <Image 
                src={card.image} 
                alt={card.title} 
                fill 
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              {/* Gradient Overlay for Text Readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
              
              {/* Text */}
              <div className="absolute bottom-0 left-0 p-6 lg:p-8 w-full">
                <h4 className="text-white font-medium text-[15px] lg:text-[16px]">
                  {card.title}
                </h4>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
