import Image from "next/image";
import BlurText from "./BlurText";

interface CentralisedControlSectionProps {
  subtitle: string;
  title: string;
  description: string;
  image: string;
}

export default function CentralisedControlSection({
  subtitle,
  title,
  description,
  image,
}: CentralisedControlSectionProps) {
  return (
    <section className="w-full bg-[#050816] py-[120px]">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-16 items-center">
        {/* Left Content */}
        <div className="space-y-6">
          <span className="section-label">
            {subtitle}
          </span>
          <BlurText
            className="text-3xl md:text-4xl font-bold text-[#F8FAFC]"
            animateBy="words"
            direction="top"
            delay={120}
            stepDuration={0.35}
          >
            {title}
          </BlurText>
          <p className="text-[#94A3B8] leading-relaxed">
            {description}
          </p>
        </div>

        {/* Right Content - Dashboard Preview */}
        <div className="flex justify-center lg:justify-end w-full">
          <div 
            className="group w-full sm:w-[90%] lg:w-[580px] xl:w-[650px] bg-[#0E1528] rounded-[20px] p-[16px] transition-all duration-500 hover:scale-[1.02]"
            style={{ 
              border: "1px solid rgba(31,143,255,0.25)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.45)" 
            }}
          >
            {/* The hover class here adds the slight glow increase requested */}
            <div className="w-full h-full relative overflow-hidden rounded-[18px] transition-all duration-500 group-hover:shadow-[0_0_40px_rgba(31,143,255,0.20)]">
              <Image
                src={image}
                alt="Dashboard Preview"
                width={1200}
                height={800}
                className="w-full h-auto object-contain rounded-[18px]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
