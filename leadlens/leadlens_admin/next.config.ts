import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    ANALYSIS_BASE_URL: process.env.ANALYSIS_BASE_URL || process.env.NEXT_PUBLIC_ANALYSIS_BASE_URL || "http://localhost:8001",
  },
  async redirects() {
    return [
      {
        source: "/whatsapp",
        destination: "/whatsapp/dashboard",
        permanent: false,
      },
      {
        source: "/billing",
        destination: "/plans",
        permanent: false,
      },
      {
        source: "/live-monitor",
        destination: "/dashboard",
        permanent: false,
      },
      {
        source: "/workforce",
        destination: "/dashboard",
        permanent: false,
      },
      {
        source: "/org-data",
        destination: "/dashboard",
        permanent: false,
      },
      {
        source: "/auto-dialer/lead-history",
        destination: "/auto-dialer/leads",
        permanent: false,
      },
      {
        source: "/settings/break-schedule",
        destination: "/settings/organisation-settings",
        permanent: false,
      },
      {
        source: "/settings/integrations",
        destination: "/settings/organisation-settings",
        permanent: false,
      },
      {
        source: "/settings/general",
        destination: "/settings/organisation-settings",
        permanent: false,
      },
      {
        source: "/calling-analytics/campaigns",
        destination: "/calling-analytics/call-log",
        permanent: false,
      },
      {
        source: "/settings/phone-numbers",
        destination: "/settings/user-phone-numbers",
        permanent: false,
      },
      {
        source: "/settings/employee-phones",
        destination: "/settings/user-phone-numbers",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
