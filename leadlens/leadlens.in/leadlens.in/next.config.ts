import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "192.168.1.35",
    "192.168.1.6",
    "192.168.1.*",
    "192.168.*.*",
    "10.*.*.*",
    "172.*.*.*",
    "localhost",
    "127.0.0.1",
  ],
  output: "standalone",
  serverExternalPackages: ["firebase-admin"],
  images: {
    qualities: [75, 95, 100],
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    return [
      {
        source: "/api/register",
        destination: `${backendUrl}/register`,
      },
      {
        source: "/web-auth/:path*",
        destination: `${backendUrl}/web-auth/:path*`,
      },
    ];
  },
};

export default nextConfig;
