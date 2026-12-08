import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  async rewrites() {
    return [
      {
        source: "/owner/coupons/:id",
        destination: "/api/owner/coupons/:id",
      },
      {
        source: "/owner/coupon/:id",
        destination: "/api/owner/coupons/:id",
      },
      {
        source: "/api/v1/owner/coupons/:id",
        destination: "/api/owner/coupons/:id",
      },
      {
        source: "/admin/coupons/:id",
        destination: "/api/owner/coupons/:id",
      },
      {
        source: "/owner/coupons/:id/status",
        destination: "/api/owner/coupons/:id/status",
      },
      {
        source: "/owner/coupon/:id/status",
        destination: "/api/owner/coupons/:id/status",
      },
      {
        source: "/api/v1/owner/coupons/:id/status",
        destination: "/api/owner/coupons/:id/status",
      },
      {
        source: "/owner/coupons",
        destination: "/api/owner/coupons",
      },
      {
        source: "/owner/coupon",
        destination: "/api/owner/coupons",
      },
      {
        source: "/api/v1/owner/coupons",
        destination: "/api/owner/coupons",
      },
      {
        source: "/owner/referrals/:path*",
        destination: "/api/owner/referrals/:path*",
      },
      {
        source: "/owner/referral/:path*",
        destination: "/api/owner/referrals/:path*",
      },
      {
        source: "/api/v1/owner/referrals/:path*",
        destination: "/api/owner/referrals/:path*",
      },
      {
        source: "/admin/referrals/:path*",
        destination: "/api/owner/referrals/:path*",
      },
      {
        source: "/owner/referrals",
        destination: "/api/owner/referrals",
      },
      {
        source: "/owner/referral",
        destination: "/api/owner/referrals",
      },
      {
        source: "/api/v1/owner/referrals",
        destination: "/api/owner/referrals",
      },
      {
        source: "/admin/referrals",
        destination: "/api/owner/referrals",
      },
    ];
  },
};

export default nextConfig;
