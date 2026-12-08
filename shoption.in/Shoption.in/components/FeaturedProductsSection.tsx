import Image from "next/image";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";

export default function FeaturedProductsSection() {
  return (
    <section id="products" className="relative w-full bg-[#06080A] py-24 z-10 flex flex-col items-center">
      {/* Header */}
      <div className="relative z-20 flex flex-col items-center text-center px-6 lg:px-16 w-full max-w-[1280px] mx-auto mb-16">
        <h3 className="text-[#009F2F] uppercase text-[14px] sm:text-[16px] font-semibold tracking-[0.15em] mb-4">
          FEATURED PRODUCTS
        </h3>
        
        <h2 className="font-sans font-bold text-[45px] leading-[50px] tracking-[-1.5px] text-center align-middle w-full lg: mb-6 text-white">
          Solutions Engineered for <br />
          <span className="text-[#009F2F]">Every Farm</span>
        </h2>
        
        <p className="text-[17px] leading-[28px] text-white/65 max-w-[600px] mx-auto">
          From irrigation and automation to security and solar, discover premium GBRU solutions built for modern agriculture.
        </p>
      </div>

      {/* Grid */}
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-6 lg:auto-rows-[320px]">
          
          {/* Card 1: Irrigation Solutions (Wide) */}
          <Link href="https://gbru.shoption.in/" target="_blank" className="group relative rounded-[24px] sm:rounded-[32px] overflow-hidden col-span-2 lg:col-span-2 lg:row-span-1 h-[220px] sm:h-[280px] lg:h-auto border border-white/10 shadow-lg">
            <div className="absolute inset-0 z-0">
              <Image 
                src="/homepage/farm_pump.jpg" 
                alt="Irrigation Solutions" 
                fill 
                className="object-cover transition-transform duration-700 group-hover:scale-105" 
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/40 to-transparent" />
            </div>
            <div className="relative z-10 p-5 sm:p-8 lg:p-12 h-full flex flex-col justify-center w-full lg:w-2/3">
              <h3 className="text-white font-bold text-[22px] sm:text-[32px] leading-[1.1] tracking-[-0.5px] mb-2 sm:mb-3">
                Irrigation <br /> Solutions
              </h3>
              <p className="text-white/70 text-[12px] sm:text-[14px] leading-[18px] sm:leading-[22px] mb-3 sm:mb-6 line-clamp-2">
                Efficient water management for higher yield and lower costs.
              </p>
              <span className="text-[#009F2F] text-[11px] sm:text-[13px] font-semibold flex items-center gap-2 group-hover:gap-3 transition-all">
                Explore Category <span className="text-base sm:text-lg">→</span>
              </span>
            </div>
          </Link>

          {/* Card 2: Smart Automation (Tall) */}
          <Link href="https://gbru.shoption.in/" target="_blank" className="group relative rounded-[24px] sm:rounded-[32px] overflow-hidden col-span-2 sm:col-span-1 lg:col-span-1 lg:row-span-2 h-[240px] sm:h-[340px] lg:h-auto border border-white/10 shadow-lg">
            <div className="absolute inset-0 z-0">
              <Image 
                src="/homepage/farmer_with_phone (1).jpg" 
                alt="Smart Automation" 
                fill 
                className="object-cover transition-transform duration-700 group-hover:scale-105" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
            </div>
            <div className="relative z-10 p-5 sm:p-8 lg:p-10 h-full flex flex-col justify-end">
              <h3 className="text-white font-bold text-[20px] sm:text-[30px] leading-[1.1] tracking-[-0.5px] mb-2 sm:mb-3">
                Smart <br /> Automation
              </h3>
              <p className="text-white/70 text-[12px] sm:text-[14px] leading-[18px] sm:leading-[22px] mb-3 sm:mb-6 line-clamp-2 sm:line-clamp-3">
                Automate your farm operations and maximize efficiency.
              </p>
              <span className="text-[#009F2F] text-[11px] sm:text-[13px] font-semibold flex items-center gap-2 group-hover:gap-3 transition-all">
                Explore <span className="text-base sm:text-lg">→</span>
              </span>
            </div>
          </Link>

          {/* Card 3: Solar Solutions */}
          <Link href="https://gbru.shoption.in/" target="_blank" className="group relative rounded-[24px] sm:rounded-[32px] overflow-hidden col-span-1 lg:col-span-1 lg:row-span-1 h-[210px] sm:h-[260px] lg:h-auto border border-white/10 shadow-lg">
            <div className="absolute inset-0 z-0">
              <Image 
                src="/homepage/Solar_camera.jpg" 
                alt="Solar Solutions" 
                fill 
                className="object-cover transition-transform duration-700 group-hover:scale-105" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
            </div>
            <div className="relative z-10 p-4 sm:p-8 h-full flex flex-col justify-end">
              <h3 className="text-white font-bold text-[18px] sm:text-[24px] leading-[1.1] tracking-[-0.5px] mb-1.5 sm:mb-2">
                Solar <br /> Solutions
              </h3>
              <p className="text-white/70 text-[11px] sm:text-[14px] leading-[16px] sm:leading-[22px] mb-3 sm:mb-5 line-clamp-2">
                Reliable solar energy for a sustainable tomorrow.
              </p>
              <span className="text-[#009F2F] text-[11px] sm:text-[13px] font-semibold flex items-center gap-1.5 sm:gap-2 group-hover:gap-3 transition-all">
                Explore <span className="text-base sm:text-lg">→</span>
              </span>
            </div>
          </Link>

          {/* Card 4: Farm Security */}
          <Link href="https://gbru.shoption.in/" target="_blank" className="group relative rounded-[24px] sm:rounded-[32px] overflow-hidden col-span-1 lg:col-span-1 lg:row-span-1 h-[210px] sm:h-[260px] lg:h-auto border border-white/10 shadow-lg">
            <div className="absolute inset-0 z-0">
              <Image 
                src="/homepage/security_camera.jpg" 
                alt="Farm Security" 
                fill 
                className="object-cover transition-transform duration-700 group-hover:scale-105" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
            </div>
            <div className="relative z-10 p-4 sm:p-8 h-full flex flex-col justify-end">
              <h3 className="text-white font-bold text-[18px] sm:text-[24px] leading-[1.1] tracking-[-0.5px] mb-1.5 sm:mb-2">
                Farm <br /> Security
              </h3>
              <p className="text-white/70 text-[11px] sm:text-[14px] leading-[16px] sm:leading-[22px] mb-3 sm:mb-5 line-clamp-2">
                360° protection for your farm, day and night.
              </p>
              <span className="text-[#009F2F] text-[11px] sm:text-[13px] font-semibold flex items-center gap-1.5 sm:gap-2 group-hover:gap-3 transition-all">
                Explore <span className="text-base sm:text-lg">→</span>
              </span>
            </div>
          </Link>

          {/* Card 5: Farm Essentials */}
          <Link href="https://gbru.shoption.in/" target="_blank" className="group relative rounded-[24px] sm:rounded-[32px] overflow-hidden col-span-2 sm:col-span-1 lg:col-span-1 lg:row-span-1 h-[210px] sm:h-[260px] lg:h-auto border border-white/10 shadow-lg">
            <div className="absolute inset-0 z-0 bg-[#E8EEF2]">
              <Image 
                src="/homepage/gbru_products.png" 
                alt="Farm Essentials" 
                fill 
                className="object-cover transition-transform duration-700 group-hover:scale-105" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
            </div>
            <div className="relative z-10 p-4 sm:p-8 h-full flex flex-col justify-end">
              <h3 className="text-white font-bold text-[18px] sm:text-[24px] leading-[1.1] tracking-[-0.5px] mb-1.5 sm:mb-2">
                Farm <br /> Essentials
              </h3>
              <p className="text-white/70 text-[11px] sm:text-[14px] leading-[16px] sm:leading-[22px] mb-3 sm:mb-5 line-clamp-2">
                Quality tools and essentials for everyday farming.
              </p>
              <span className="text-[#009F2F] text-[11px] sm:text-[13px] font-semibold flex items-center gap-1.5 sm:gap-2 group-hover:gap-3 transition-all">
                Explore <span className="text-base sm:text-lg">→</span>
              </span>
            </div>
          </Link>

          {/* Card 6: View All Products (Wide, Green with black fade) */}
          <Link href="https://gbru.shoption.in/" target="_blank" className="group relative rounded-[24px] sm:rounded-[32px] overflow-hidden col-span-2 lg:col-span-2 lg:row-span-1 h-[180px] sm:h-[220px] lg:h-auto shadow-lg border border-white/5">
            <div className="absolute inset-0 z-0 bg-gradient-to-r from-[#031c0a] via-[#009F2F] to-[#009F2F]" />
            
            <div className="relative z-10 p-5 sm:p-8 lg:p-12 h-full flex flex-col justify-center">
              <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-black/20 flex items-center justify-center mb-2.5 sm:mb-4 border border-white/10">
                <LayoutGrid className="w-4 h-4 sm:w-5 sm:h-5 text-[#009F2F]" />
              </div>
              <h3 className="text-white font-bold text-[22px] sm:text-[32px] lg:text-[36px] leading-[1.1] tracking-[-0.5px] mb-2 sm:mb-3">
                View All <br /> Products
              </h3>
              <p className="text-white/80 text-[12px] sm:text-[15px] leading-[18px] sm:leading-[24px] mb-3 sm:mb-6 max-w-[360px]">
                Explore our complete range of premium farm solutions.
              </p>
              <span className="text-[#009F2F] text-[11px] sm:text-[13px] font-semibold flex items-center gap-1.5 sm:gap-2 group-hover:gap-3 transition-all">
                Explore All <span className="text-base sm:text-lg">→</span>
              </span>
            </div>
          </Link>
          
        </div>
      </div>
    </section>
  );
}
