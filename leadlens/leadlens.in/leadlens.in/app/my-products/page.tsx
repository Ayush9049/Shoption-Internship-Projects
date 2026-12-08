import type { Metadata } from "next";
import { Suspense } from "react";
import MyProductsClient from "./MyProductsClient";

export const metadata: Metadata = {
  title: "My Products & Subscriptions | LeadLens",
  description:
    "Manage your subscribed LeadLens products, license details, team seats, and verification status.",
};

export default function MyProductsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#030714]" />}>
      <MyProductsClient />
    </Suspense>
  );
}
