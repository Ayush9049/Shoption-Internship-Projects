import type { Metadata } from "next";
import { Suspense } from "react";
import DiscoverClient from "./DiscoverClient";

export const metadata: Metadata = {
  title: "Discover What LeadLens Can Do | Video Hub & Customer Stories",
  description:
    "Watch product walkthrough videos, explore key features and hear from our customers on how LeadLens transforms their business conversations.",
};

export default function DiscoverPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#030714]" />}>
      <DiscoverClient />
    </Suspense>
  );
}
