"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function MaintenanceWrapper({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Skip check for maintenance and API routes to avoid loops
    if (pathname === "/maintenance" || pathname.startsWith("/api")) {
      return;
    }

    async function checkStatus() {
      try {
        const res = await fetch("/api/maintenance-status");
        if (res.ok) {
          const data = await res.json();
          if (data.maintenance === true) {
            router.push("/maintenance");
          }
        }
      } catch (error) {
        console.error("Failed to check maintenance status client-side:", error);
      }
    }

    void checkStatus();
  }, [pathname, router]);

  return <>{children}</>;
}
