import type { Metadata } from "next";
import { Suspense } from "react";
import LoginClient from "./LoginClient";

export const metadata: Metadata = {
  title: "Sign In to Your Workspace | LeadLens",
  description:
    "Log in to your LeadLens organization workspace to manage dialer operations, call intelligence, and team licenses.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#030714]" />}>
      <LoginClient />
    </Suspense>
  );
}
