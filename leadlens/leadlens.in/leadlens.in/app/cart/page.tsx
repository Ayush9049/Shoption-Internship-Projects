import type { Metadata } from "next";
import CartClient from "./CartClient";

export const metadata: Metadata = {
  title: "Your Cart | LeadLens",
  description:
    "Review your selected plans, quantities and pricing before you proceed to checkout.",
};

export default function CartPage() {
  return <CartClient />;
}
