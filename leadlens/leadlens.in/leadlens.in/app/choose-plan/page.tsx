import type { Metadata } from "next";
import ChoosePlanClient from "./ChoosePlanClient";

export const metadata: Metadata = {
  title: "Choose the Right Plan | LeadLens",
  description:
    "Add one or more plans, set the required quantity, and continue to your cart.",
};

export default function ChoosePlanPage() {
  return <ChoosePlanClient />;
}
