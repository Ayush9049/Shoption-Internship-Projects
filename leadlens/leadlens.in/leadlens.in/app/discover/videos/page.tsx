import type { Metadata } from "next";
import { Suspense } from "react";
import DiscoverVideosClient from "./DiscoverVideosClient";

export const metadata: Metadata = {
  title: "All Videos & Feature Walkthroughs | LeadLens Discover",
  description:
    "Explore our complete collection of product videos, feature walk-throughs, and tutorials on how LeadLens transforms business calling intelligence.",
};

export default function DiscoverVideosPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#030714]" />}>
      <DiscoverVideosClient />
    </Suspense>
  );
}
