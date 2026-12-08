"use client";

import { ReactLenis, useLenis } from "lenis/react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

function ScrollHandler() {
  const pathname = usePathname();
  const lenis = useLenis();

  useEffect(() => {
    if (window.location.hash && lenis) {
      const id = window.location.hash.substring(1);
      
      const scrollToHash = () => {
        const element = document.getElementById(id);
        if (element) {
          lenis.scrollTo(element, { offset: 0, immediate: true });
        }
      };

      scrollToHash();
      setTimeout(scrollToHash, 100);
      setTimeout(scrollToHash, 500);
    } else if (!window.location.hash) {
      if (lenis) {
        lenis.scrollTo(0, { immediate: true });
        setTimeout(() => lenis.scrollTo(0, { immediate: true }), 100);
      } else {
        window.scrollTo(0, 0);
      }
    }
  }, [pathname, lenis]);

  useEffect(() => {
    const handleHashClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const anchor = target.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href) return;

      if (href.includes("#")) {
        const [path, hash] = href.split("#");
        if (!hash) return;

        const isCurrentPage = !path || path === pathname || (path === "/" && pathname === "/");

        if (isCurrentPage) {
          const element = document.getElementById(hash);
          if (element && lenis) {
            e.preventDefault();
            lenis.scrollTo(element, { offset: 0 });
            window.history.pushState(null, "", pathname);
          }
        }
      }
    };

    document.addEventListener("click", handleHashClick, { capture: true });
    return () => document.removeEventListener("click", handleHashClick, { capture: true });
  }, [pathname, lenis]);

  return null;
}

export default function SmoothScrolling({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    if (window.location.hash) {
      const id = window.location.hash.substring(1);
      setTimeout(() => {
        const element = document.getElementById(id);
        if (element) {
          element.scrollIntoView();
        }
      }, 50);
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  return (
    <ReactLenis root options={{ lerp: 0.05, duration: 1.5, smoothWheel: true }}>
      <ScrollHandler />
      {children}
    </ReactLenis>
  );
}
