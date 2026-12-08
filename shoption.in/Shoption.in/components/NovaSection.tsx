import Image from "next/image";
import Link from "next/link";
import { MessageCircle, ShoppingCart, AlertCircle, Truck, PlayCircle, Percent, Globe } from "lucide-react";
import { getWhatsappLinkAction } from "@/app/actions/settings";

export default async function NovaSection() {
  const whatsappLink = await getWhatsappLinkAction();

  const features = [
    {
      icon: <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={2} />,
      title: "Available on WhatsApp",
      desc: "For seamless direct communication."
    },
    {
      icon: <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={2} />,
      title: "Place Orders & Payments",
      desc: "Direct transactions within the chat."
    },
    {
      icon: <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={2} />,
      title: "Raise & track Complaints",
      desc: "Swift issue resolution and status updates."
    },
    {
      icon: <Truck className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={2} />,
      title: "Track Your Order",
      desc: "Real-time visibility on your deliveries."
    },
    {
      icon: <PlayCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={2} />,
      title: "Iot Product Installation Videos",
      desc: "Access detailed devices setup guides."
    },
    {
      icon: <Percent className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={2} />,
      title: "Check Personalized offers",
      desc: "Exclusive details designed just for you."
    }
  ];

  const fullWidthFeature = {
    icon: <Globe className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={2} />,
    title: "Available in All Languages",
    desc: "Multi-lingual support for global users."
  };

  return (
    <section id="nova" className="relative w-full text-white bg-[#030508] py-16 lg:py-24 overflow-hidden border-t border-white/5">
      {/* Background Image and Overlays */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <Image
          src="/homepage/parllax_image2_bg.jpg"
          alt="Nova Background"
          fill
          className="object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 bg-[#030508]/60 backdrop-blur-[2px]" />

        {/* Green Glow Backgrounds */}
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[70%] bg-[#009F2F]/15 blur-[160px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[60%] bg-[#009F2F]/15 blur-[160px] rounded-full" />
      </div>

      <div className="relative w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 z-10 flex flex-col lg:flex-row items-center justify-between gap-12 lg:gap-16">

        {/* Left Column - Image */}
        <div className="w-full lg:w-[45%] flex items-center justify-center relative order-2 lg:order-1">
          <div className="relative w-full max-w-[500px] lg:max-w-[600px] aspect-[4/3] sm:aspect-square drop-shadow-[0_0_80px_rgba(0,159,47,0.15)]">
            <Image
              src="/homepage/nova_new.png"
              alt="Shoption Nova"
              fill
              sizes="(max-width: 768px) 100vw, 600px"
              className="object-contain object-center scale-110 lg:scale-[1.15]"
              priority
            />
          </div>
        </div>

        {/* Right Column - Text & Features */}
        <div className="w-full lg:w-[55%] flex flex-col items-center justify-center order-1 lg:order-2">

          <div className="w-full max-w-[640px] flex flex-col">

            {/* Centered Headers */}
            <div className="w-full flex flex-col items-center text-center mb-8 sm:mb-10">
              <span className="text-[#009F2F] font-bold text-[11px] sm:text-[13px] uppercase tracking-[0.15em] mb-4">
                SMART COMMUNICATION PARTNER
              </span>

              <h2 className="font-sans font-bold text-[36px] sm:text-[45px] leading-[1.1] sm:leading-[1.15] tracking-[-1.5px]">
                <span className="text-white">Simplify your shopping</span><br className="hidden sm:block" />
                <span className="text-white">experience with </span>
                <span className="text-[#009F2F]">Nova</span>
              </h2>
            </div>

            {/* Left-aligned Subtitle & Features */}
            <div className="w-full flex flex-col items-start text-left">
              <p className="text-white/50 font-medium text-[12px] sm:text-[13px] leading-relaxed mb-4">
                AI-Powered Commerce & Customer Assistant
              </p>

              {/* Features Grid */}
              <div className="grid grid-cols-2 gap-2 sm:gap-4 w-full mb-8 sm:mb-12">
                {features.map((feature, idx) => (
                  <div key={idx} className="flex items-center gap-2 sm:gap-4 p-2.5 sm:p-4 rounded-xl bg-[#080B0F]/60 border border-white/5 backdrop-blur-xl hover:bg-white/5 hover:border-white/10 transition-all shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
                    <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg bg-[#009F2F] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(0,159,47,0.3)]">
                      {feature.icon}
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-white font-semibold text-[10px] min-[400px]:text-[11px] sm:text-[14px] leading-tight mb-0.5 sm:mb-1">{feature.title}</span>
                      <span className="text-white/50 text-[8px] min-[400px]:text-[9px] sm:text-[11px] leading-snug pr-1 sm:pr-2">{feature.desc}</span>
                    </div>
                  </div>
                ))}

                {/* Full Width Feature */}
                <div className="col-span-2 flex items-center gap-2 sm:gap-4 p-2.5 sm:p-4 rounded-xl bg-[#080B0F]/60 border border-white/5 backdrop-blur-xl hover:bg-white/5 hover:border-white/10 transition-all shadow-[0_8px_30px_rgba(0,0,0,0.5)] w-full">
                  <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg bg-[#009F2F] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(0,159,47,0.3)]">
                    {fullWidthFeature.icon}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-white font-semibold text-[10px] min-[400px]:text-[11px] sm:text-[14px] leading-tight mb-0.5 sm:mb-1">{fullWidthFeature.title}</span>
                    <span className="text-white/50 text-[8px] min-[400px]:text-[9px] sm:text-[11px] leading-snug">{fullWidthFeature.desc}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chat with Nova Button */}
            <div className="w-full flex justify-center mt-2">
              <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="bg-[#009F2F] hover:bg-[#008f2a] transition-all rounded-full flex items-center gap-3 pl-1.5 pr-8 py-1.5 shadow-[0_8px_30px_rgba(0,159,47,0.4)] hover:shadow-[0_12px_40px_rgba(0,159,47,0.6)] hover:scale-105 transform duration-300">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white rounded-full flex items-center justify-center shrink-0 shadow-inner overflow-hidden relative">
                  <Image
                    src="/homepage/nova.png"
                    alt="Nova"
                    fill
                    className="object-cover"
                  />
                </div>
                <span className="text-white font-bold text-[14px] sm:text-[16px] tracking-wide">
                  Chat With Nova
                </span>
              </a>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
