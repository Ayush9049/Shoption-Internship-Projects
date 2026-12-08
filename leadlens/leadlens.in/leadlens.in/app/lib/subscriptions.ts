"use client";

import { useState, useEffect, useCallback } from "react";

export interface CartSelectedPlan {
  id: string;
  name: string;
  quantity: number;
  [key: string]: any;
}

export interface SubscribedProduct {
  id: string;
  name: string;
  description: string;
  users: number;
  billingCycle: "Monthly" | "Annual";
  status: "Under Review" | "Active";
  purchasedAt: string;
  orderId?: string;
}

export const SUBSCRIPTIONS_STORAGE_KEY = "leadlens_subscribed_products";

export const PLAN_META: Record<
  string,
  {
    name: string;
    description: string;
    iconBg: string;
    features: string[];
  }
> = {
  connect: {
    name: "Connect",
    description: "Manage outbound & inbound calls with a powerful dialer.",
    iconBg: "bg-[#0E4FD1]",
    features: [
      "Call Records & Logs",
      "Lead Management CRM",
      "Click-to-Call Dialer",
      "Agent Activity Tracking",
    ],
  },
  insight: {
    name: "Insight",
    description: "Get call analytics, reporting and team performance insights.",
    iconBg: "bg-[#059669]",
    features: [
      "All Connect Features",
      "Call Intelligence Reports",
      "Sentiment & Keyword Analysis",
      "Team Performance Dashboards",
    ],
  },
  intelligence: {
    name: "Intelligence",
    description: "Connect and insight, with AI-powered conversation intelligence.",
    iconBg: "bg-[#1E4D99]",
    features: [
      "All Intelligence features",
      "AI Sentiment Analysis",
      "Conversation Intelligence",
      "Higher usage & team support",
    ],
  },
  whatsapp: {
    name: "WhatsApp Plan",
    description: "Engage leads and customers on WhatsApp at scale.",
    iconBg: "bg-[#25D366]",
    features: [
      "Easy WhatsApp Campaign Management",
      "Custom Message Templates",
      "Bulk Message Broadcasting",
      "Scheduled Message Delivery",
      "Interactive Carousel Messages",
    ],
  },
  gold: {
    name: "Gold",
    description: "Full enterprise access with conversation intelligence and priority routing.",
    iconBg: "bg-[#D97706]",
    features: [
      "All Features Included",
      "AI Sentiment & Intent Detection",
      "Custom Routing & Queues",
      "24/7 Priority Support",
    ],
  },
  silver: {
    name: "Silver",
    description: "Advanced team dialer and messaging capabilities.",
    iconBg: "bg-[#475569]",
    features: [
      "Multi-Line Dialer",
      "Team Management Dashboard",
      "Call Recording & Analytics",
      "Standard Integration Support",
    ],
  },
  bronze: {
    name: "Bronze",
    description: "Essential starter communication pack for lean teams.",
    iconBg: "bg-[#B45309]",
    features: [
      "Single-Line Dialer",
      "Basic Call Logging",
      "Email Support",
    ],
  },
};

/**
 * Default subscribed products - empty by default until user completes a plan checkout
 */
export const DEFAULT_SUBSCRIBED_PRODUCTS: SubscribedProduct[] = [];

/**
 * Retrieve subscribed products from storage or default
 */
export function getSubscribedProducts(): SubscribedProduct[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SUBSCRIPTIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error("Error reading subscribed products:", err);
  }

  return [];
}

/**
 * Persist subscribed products and dispatch live event across all windows and tabs
 */
export function saveSubscribedProducts(products: SubscribedProduct[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(products));
    window.dispatchEvent(new Event("leadlens_subscriptions_updated"));
  } catch (err) {
    console.error("Error saving subscribed products:", err);
  }
}

/**
 * Updates the verification status of all locally cached subscribed products
 */
export function setProductVerificationStatus(isVerified: boolean): void {
  if (typeof window === "undefined") return;
  try {
    const current = getSubscribedProducts();
    if (Array.isArray(current) && current.length > 0) {
      const updated = current.map((p) => ({
        ...p,
        status: isVerified ? ("Active" as const) : ("Under Review" as const),
      }));
      saveSubscribedProducts(updated);
    }
  } catch (_e) {}
}

/**
 * Record a purchase from checkout/cart items
 */
export function recordPurchaseFromCart(
  selectedPlans: CartSelectedPlan[],
  isYearly: boolean,
  orderId?: string,
  isAlreadyVerified: boolean = false
): SubscribedProduct[] {
  if (!selectedPlans || selectedPlans.length === 0) {
    return getSubscribedProducts();
  }

  const cycleText: "Monthly" | "Annual" = isYearly ? "Annual" : "Monthly";
  const now = new Date().toISOString();
  const targetStatus: "Active" | "Under Review" = isAlreadyVerified ? "Active" : "Under Review";

  const incomingProducts: SubscribedProduct[] = selectedPlans.map((plan) => {
    const baseId = plan.planId || (plan.id.includes("_") ? plan.id.split("_")[0] : plan.id);
    const meta = PLAN_META[baseId] || {
      name: plan.name,
      description: "Enterprise voice and conversation solution.",
      iconBg: "bg-[#0E4FD1]",
      features: ["Active License", "Team Access"],
    };

    const itemCycle: "Monthly" | "Annual" =
      plan.billingCycle === "yearly"
        ? "Annual"
        : plan.billingCycle === "monthly"
        ? "Monthly"
        : cycleText;

    return {
      id: plan.id,
      name: plan.name || meta.name,
      description: meta.description,
      users: Math.max(1, plan.quantity),
      billingCycle: itemCycle,
      status: targetStatus,
      purchasedAt: now,
      orderId,
    };
  });

  // If already verified, merge with existing plans rather than wiping them
  const existing = getSubscribedProducts();
  const existingFiltered = isAlreadyVerified ? existing.filter((p) => !incomingProducts.some((ip) => ip.id === p.id)) : [];
  const mergedProducts = [...existingFiltered, ...incomingProducts];

  saveSubscribedProducts(mergedProducts);
  return mergedProducts;
}

/**
 * Reactive hook to subscribe to live products across windows and tabs
 */
export function useSubscribedProducts() {
  const [products, setProducts] = useState<SubscribedProduct[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const refresh = useCallback(() => {
    setProducts(getSubscribedProducts());
  }, []);

  useEffect(() => {
    refresh();
    setIsLoaded(true);

    const handleUpdate = () => refresh();
    window.addEventListener("leadlens_subscriptions_updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener("leadlens_subscriptions_updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [refresh]);

  const totalUsers = products.reduce((acc, curr) => acc + (curr.users || 0), 0);
  const activePlansCount = products.length;
  const billingCycle = products[0]?.billingCycle || "Monthly";

  return {
    products,
    totalUsers,
    activePlansCount,
    billingCycle,
    isLoaded,
    refresh,
    saveProducts: saveSubscribedProducts,
  };
}
