import Image from "next/image";
import Link from "next/link";
import { MoveRight } from "lucide-react";
import { getWhatsappLinkAction } from "@/app/actions/settings";

const FacebookIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M18.77 7.46H14.5v-1.9c0-.9.6-1.1 1-1.1h3V.5h-4.33C10.24.5 9.5 3.44 9.5 5.32v2.15h-3v4h3v12h5v-12h3.85l.42-4z" />
  </svg>
);

const InstagramIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92-.06-1.27-.07-1.64-.07-4.85s.01-3.58.07-4.85c.15-3.23 1.66-4.77 4.92-4.92 1.27-.06 1.64-.07 4.85-.07M12 0C8.74 0 8.33.01 7.05.07c-4.27.19-6.78 2.71-6.98 6.98C0 8.33 0 8.74 0 12s.01 3.67.07 4.95c.19 4.27 2.71 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.27-.19 6.78-2.71 6.98-6.98C23.99 15.67 24 15.26 24 12s-.01-3.67-.07-4.95c-.19-4.27-2.71-6.78-6.98-6.98C15.67.01 15.26 0 12 0zm0 5.84A6.16 6.16 0 1012 18.16a6.16 6.16 0 000-12.32zM12 16a4 4 0 110-8 4 4 0 010 8zm5.84-11.45a1.44 1.44 0 11-2.88 0 1.44 1.44 0 012.88 0z" />
  </svg>
);

const YoutubeIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M23.5 6.18a3 3 0 00-2.11-2.11C19.53 3.57 12 3.57 12 3.57s-7.53 0-9.39.5A3 3 0 00.5 6.18C0 8.04 0 12 0 12s0 3.96.5 5.82a3 3 0 002.11 2.11c1.86.5 9.39.5 9.39.5s7.53 0 9.39-.5a3 3 0 002.11-2.11c.5-1.86.5-5.82.5-5.82s0-3.96-.5-5.82zM9.54 15.57V8.43L15.82 12l-6.28 3.57z" />
  </svg>
);

const LinkedinIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 448 512" fill="currentColor" className={className}>
    <path d="M100.28 448H7.4V148.9h92.88zM53.79 108.1C24.09 108.1 0 83.5 0 53.8a53.79 53.79 0 0 1 107.58 0c0 29.7-24.1 54.3-53.79 54.3zM447.9 448h-92.68V302.4c0-34.7-.7-79.2-48.29-79.2-48.29 0-55.69 37.7-55.69 76.7V448h-92.78V148.9h89.08v40.8h1.3c12.4-23.5 42.69-48.3 87.88-48.3 94 0 111.28 61.9 111.28 142.3V448z" />
  </svg>
);

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const ThreadsIcon = ({ className }: { className?: string }) => (
  <Image src="/threads-icon.png" alt="Threads" width={20} height={20} className={`object-contain rounded-full ${className || ''}`} />
);

const NovaIcon = ({ className }: { className?: string }) => (
  <div className={`relative overflow-hidden rounded-full ${className || 'w-5 h-5'}`}>
    <Image 
      src="/homepage/nova.png" 
      alt="Nova Logo" 
      fill
      sizes="24px"
      className="object-cover scale-110" 
    />
  </div>
);

type SectionType = {
  title: string;
  subtitle: string;
  logo?: string;
  links: {
    name: string;
    url: string;
    icon: React.ReactNode;
  }[];
};

export default async function SocialMediaPage() {
  const whatsappLink = await getWhatsappLinkAction();

  const sections: SectionType[] = [
    {
      title: "Shoption",
      subtitle: "India's Largest B2B Platform",
      links: [
        { name: "Facebook", url: "https://www.facebook.com/shoption.India/", icon: <FacebookIcon className="w-5 h-5 text-white" /> },
        { name: "Instagram", url: "https://www.instagram.com/shoption.in/", icon: <InstagramIcon className="w-5 h-5 text-white" /> },
        { name: "YouTube", url: "https://www.youtube.com/channel/UCVEKwvqrkFvLzlabOyJ-8Fw/featured", icon: <YoutubeIcon className="w-5 h-5 text-white" /> },
        { name: "LinkedIn", url: "https://www.linkedin.com/company/shoption/", icon: <LinkedinIcon className="w-5 h-5 text-white" /> },
        { name: "X (Twitter)", url: "https://x.com/shoption18207", icon: <XIcon className="w-5 h-5 text-white" /> },
      ]
    },
    {
      title: "GBRU",
      subtitle: "In-House Innovation",
      links: [
        { name: "Facebook", url: "https://www.facebook.com/profile.php?id=100094068407263", icon: <FacebookIcon className="w-5 h-5 text-white" /> },
        { name: "Instagram", url: "https://www.instagram.com/gbru.in/", icon: <InstagramIcon className="w-5 h-5 text-white" /> },
        { name: "YouTube", url: "https://www.youtube.com/@GBRUIndustries", icon: <YoutubeIcon className="w-5 h-5 text-white" /> },
        { name: "LinkedIn", url: "https://www.linkedin.com/company/96407160/", icon: <LinkedinIcon className="w-5 h-5 text-white" /> },
        { name: "X (Twitter)", url: "https://x.com/GbruIndustries", icon: <XIcon className="w-5 h-5 text-white" /> },
        { name: "Threads", url: "https://www.threads.com/@gbru.in", icon: <ThreadsIcon className="w-5 h-5 text-white" /> },
      ]
    },
    {
      title: "Nova",
      subtitle: "AI Assistant",
      logo: "/homepage/nova.png",
      links: [
        { name: "Chat with Nova", url: whatsappLink, icon: <NovaIcon className="w-5 h-5" /> },
      ]
    },
    {
      title: "Sharad Kale",
      subtitle: "Founder & CEO",
      links: [
        { name: "LinkedIn", url: "https://www.linkedin.com/in/sharadkale/", icon: <LinkedinIcon className="w-5 h-5 text-white" /> },
        { name: "Instagram", url: "https://www.instagram.com/sharad.kale_real/", icon: <InstagramIcon className="w-5 h-5 text-white" /> },
        { name: "Facebook", url: "https://www.facebook.com/sharad501kale", icon: <FacebookIcon className="w-5 h-5 text-white" /> },
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-[#06080A] text-white flex flex-col items-center py-20 px-4 relative overflow-hidden">
      
      {/* Background Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[800px] h-[500px] bg-[#009F2F]/20 blur-[120px] rounded-full pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 w-full max-w-2xl text-center mb-16">
        <Link href="/" className="inline-block mb-8 hover:scale-105 transition-transform">
          <div className="relative w-40 h-12 mx-auto">
            <Image 
              src="/homepage/logo.png" 
              alt="Shoption Logo" 
              fill 
              sizes="160px"
              className="object-contain"
            />
          </div>
        </Link>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">Connect With Us</h1>
        <p className="text-[#8e95a0] text-lg max-w-md mx-auto">
          Follow our journey across platforms and stay updated with the latest in agritech innovation.
        </p>
      </div>

      {/* Links Sections */}
      <div className="relative z-10 w-full max-w-2xl flex flex-col gap-12 mb-16">
        {sections.map((section, idx) => (
          <div key={idx} className="flex flex-col gap-4">
            <div className="text-center mb-2 flex flex-col items-center">
              {section.logo && (
                <div className="w-12 h-12 rounded-full overflow-hidden relative mb-2 border border-[#009F2F]/30 shadow-[0_0_15px_rgba(0,159,47,0.3)]">
                  <Image 
                    src={section.logo} 
                    alt={`${section.title} Logo`} 
                    fill 
                    sizes="48px"
                    className="object-cover" 
                  />
                </div>
              )}
              <h2 className="text-2xl font-bold text-white">{section.title}</h2>
              <p className="text-[#009F2F] font-medium tracking-widest uppercase text-xs mt-1">{section.subtitle}</p>
            </div>
            
            <div className="flex flex-col gap-3">
              {section.links.map((link, linkIdx) => (
                <Link 
                  key={linkIdx} 
                  href={link.url}
                  target="_blank"
                  className="group relative flex items-center justify-between p-4 px-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#009F2F]/50 transition-all duration-300 overflow-hidden shadow-lg"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-[#009F2F]/0 via-[#009F2F]/10 to-[#009F2F]/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 ease-in-out" />
                  
                  <div className="flex items-center gap-4 relative z-10">
                    <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#009F2F] group-hover:border-[#009F2F] transition-all duration-300">
                      {link.icon}
                    </div>
                    <span className="font-semibold text-lg">{link.name}</span>
                  </div>
                  
                  <MoveRight className="w-5 h-5 text-white/40 group-hover:text-white group-hover:translate-x-1 transition-all duration-300 relative z-10" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}

