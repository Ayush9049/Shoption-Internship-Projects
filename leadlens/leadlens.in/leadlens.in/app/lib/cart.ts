"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Phone, MessageSquare, Calendar } from "lucide-react";

export function WhatsAppIcon({
  className = "",
  size = 18,
  ...props
}: {
  className?: string;
  size?: number | string;
  [key: string]: any;
}) {
  return React.createElement(
    "svg",
    {
      viewBox: "0 0 24 24",
      fill: "currentColor",
      width: size,
      height: size,
      className,
      ...props,
    },
    React.createElement("path", {
      d: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 00-3.48-8.413z",
    })
  );
}

export type BillingCycle = "monthly" | "yearly";

export interface PlanMeta {
  id: string;
  name: string;
  badge: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  icon: React.ComponentType<{ className?: string; size?: number | string; strokeWidth?: number }>;
  iconBg: string;
  iconBorder: string;
  iconColor: string;
  description: string;
  monthlyUnitPrice: number | null;
  yearlyUnitPrice: number | null;
  popular?: boolean;
  features: string[];
}

export interface SelectedPlanItem extends PlanMeta {
  id: string; // Unique cart item identifier (e.g. "connect_monthly", "connect_yearly", "whatsapp")
  planId: string; // Underlying catalog plan id (e.g. "connect", "insight", "intelligence", "whatsapp")
  billingCycle: BillingCycle;
  billingCycleLabel: "Monthly" | "Annual" | "Usage Based";
  quantity: number;
  unitPrice: number;
  total: number;
  isUsageBased: boolean;
}

export const CATALOG_PLANS: PlanMeta[] = [
  {
    id: "connect",
    name: "Connect",
    badge: "Basic",
    badgeBg: "bg-[#0E203C]",
    badgeBorder: "border-[#1D3E74]",
    badgeText: "text-[#60A5FA]",
    icon: Phone,
    iconBg: "bg-[#0D244D]",
    iconBorder: "border-[#1E4D99]",
    iconColor: "text-[#60A5FA]",
    description: "Manage calls and customer leads in one place.",
    monthlyUnitPrice: 499,
    yearlyUnitPrice: 399,
    features: ["Call Records", "Lead Management"],
  },
  {
    id: "insight",
    name: "Insight",
    badge: "Growth",
    badgeBg: "bg-[#0E2820]",
    badgeBorder: "border-[#1B563E]",
    badgeText: "text-[#34D399]",
    icon: MessageSquare,
    iconBg: "bg-[#0A261D]",
    iconBorder: "border-[#144F3A]",
    iconColor: "text-[#10B981]",
    description: "Everything to connect, plus WhatsApp communication.",
    monthlyUnitPrice: 1999,
    yearlyUnitPrice: 1599,
    features: ["Call Records", "Lead Management", "WhatsApp Plan"],
  },
  {
    id: "intelligence",
    name: "Intelligence",
    badge: "Advanced",
    badgeBg: "bg-[#132C5E]",
    badgeBorder: "border-[#3B82F6]/40",
    badgeText: "text-[#60A5FA]",
    icon: Calendar,
    iconBg: "bg-[#0D244D]",
    iconBorder: "border-[#1E4D99]",
    iconColor: "text-[#60A5FA]",
    description: "Connect and insight, with AI-powered conversation intelligence.",
    monthlyUnitPrice: 2999,
    yearlyUnitPrice: 2399,
    popular: true,
    features: [
      "Call Records",
      "Lead Management",
      "WhatsApp Plan",
      "AI Sentiment Analysis",
    ],
  },
  {
    id: "whatsapp",
    name: "WhatsApp Plan",
    badge: "Usage Based",
    badgeBg: "bg-[#03291E]",
    badgeBorder: "border-[#00C278]/40",
    badgeText: "text-[#00E599]",
    icon: WhatsAppIcon,
    iconBg: "bg-[#25D366]",
    iconBorder: "border-[#25D366]",
    iconColor: "text-white",
    description: "Run WhatsApp campaigns at your own scale.",
    monthlyUnitPrice: 500,
    yearlyUnitPrice: 400,
    features: [
      "Easy WhatsApp Campaign Management",
      "Custom Message Templates",
      "Bulk Message Broadcasting",
      "Scheduled Message Delivery",
      "Interactive Carousel Messages",
    ],
  },
];

export interface CartStorageState {
  quantities: Record<string, number>;
  isYearly: boolean;
  isWhatsAppSelected?: boolean;
}

const STORAGE_KEY = "leadlens_cart_state";

const DEFAULT_CART_STATE: CartStorageState = {
  quantities: {
    connect_monthly: 0,
    connect_yearly: 0,
    insight_monthly: 0,
    insight_yearly: 0,
    intelligence_monthly: 0,
    intelligence_yearly: 0,
    whatsapp_monthly: 0,
    whatsapp_yearly: 0,
    whatsapp: 0,
  },
  isYearly: false,
  isWhatsAppSelected: false,
};

/**
 * Resolves a planId and cycle into a standardized cart item key
 */
export function resolveCartKey(planIdOrKey: string, cycle?: BillingCycle): string {
  if (planIdOrKey.endsWith("_monthly") || planIdOrKey.endsWith("_yearly")) {
    return planIdOrKey;
  }
  return `${planIdOrKey}_${cycle || "monthly"}`;
}

/**
 * Parses a cart key into its planId and billing cycle
 */
export function parseCartKey(key: string): { planId: string; cycle: BillingCycle } {
  if (key === "whatsapp") {
    return { planId: "whatsapp", cycle: "monthly" };
  }
  if (key.endsWith("_yearly")) {
    return { planId: key.replace(/_yearly$/, ""), cycle: "yearly" };
  }
  if (key.endsWith("_monthly")) {
    return { planId: key.replace(/_monthly$/, ""), cycle: "monthly" };
  }
  return { planId: key, cycle: "monthly" };
}

export function getStoredCartState(): CartStorageState {
  if (typeof window === "undefined") {
    return DEFAULT_CART_STATE;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CART_STATE;
    const parsed = JSON.parse(raw);

    const initialQuantities: Record<string, number> = {
      connect_monthly: 0,
      connect_yearly: 0,
      insight_monthly: 0,
      insight_yearly: 0,
      intelligence_monthly: 0,
      intelligence_yearly: 0,
      whatsapp_monthly: 0,
      whatsapp_yearly: 0,
      whatsapp: 0,
    };

    const storedQuantities = parsed.quantities || {};
    const fallbackCycle: BillingCycle = parsed.isYearly ? "yearly" : "monthly";

    for (const [key, val] of Object.entries(storedQuantities)) {
      const numVal = typeof val === "number" ? Math.max(0, val) : 0;
      if (numVal <= 0) continue;

      if (key === "whatsapp") {
        initialQuantities.whatsapp = numVal;
        const targetKey = `whatsapp_${fallbackCycle}`;
        initialQuantities[targetKey] = Math.max(initialQuantities[targetKey] || 0, numVal);
      } else if (key === "autopilot") {
        initialQuantities.whatsapp_monthly = Math.max(initialQuantities.whatsapp_monthly || 0, numVal);
      } else if (key.endsWith("_monthly") || key.endsWith("_yearly")) {
        initialQuantities[key] = numVal;
      } else if (["connect", "insight", "intelligence"].includes(key)) {
        // Backwards compatibility migration from legacy unkeyed cart entries
        const targetKey = `${key}_${fallbackCycle}`;
        initialQuantities[targetKey] = Math.max(initialQuantities[targetKey] || 0, numVal);
      }
    }

    const isYearly = Boolean(parsed.isYearly);
    const isWhatsAppSelected =
      Boolean(parsed.isWhatsAppSelected) ||
      (initialQuantities.whatsapp || 0) > 0 ||
      (initialQuantities.whatsapp_monthly || 0) > 0 ||
      (initialQuantities.whatsapp_yearly || 0) > 0;

    return {
      quantities: initialQuantities,
      isYearly,
      isWhatsAppSelected,
    };
  } catch (err) {
    console.error("Failed to parse cart storage state:", err);
    return DEFAULT_CART_STATE;
  }
}

export function saveStoredCartState(state: CartStorageState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error("Failed to save cart storage state:", err);
  }
}

/**
 * Resets the cart to empty state and clears localStorage
 */
export function resetCartStorage(): void {
  updateStore(() => ({
    quantities: {
      connect_monthly: 0,
      connect_yearly: 0,
      insight_monthly: 0,
      insight_yearly: 0,
      intelligence_monthly: 0,
      intelligence_yearly: 0,
      whatsapp_monthly: 0,
      whatsapp_yearly: 0,
      whatsapp: 0,
    },
    isYearly: false,
    isWhatsAppSelected: false,
  }));
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem("leadlens_cart");
      localStorage.removeItem("leadlens_cart_whatsapp");
    } catch (err) {
      console.error("Failed to clear cart storage:", err);
    }
  }
}

// ── Global State Store: Guarantees 1:1 increments without React StrictMode double-execution ──
let memoryCartState: CartStorageState | null = null;
let isAppHydrated = false;
const subscribers = new Set<() => void>();

function getSnapshot(): CartStorageState {
  if (memoryCartState === null) {
    memoryCartState = getStoredCartState();
  }
  return memoryCartState;
}

function updateStore(updater: (current: CartStorageState) => CartStorageState) {
  const current = getSnapshot();
  const next = updater(current);
  memoryCartState = next;
  saveStoredCartState(next);
  subscribers.forEach((cb) => {
    try {
      cb();
    } catch (e) {
      console.error(e);
    }
  });
}

export function useCart() {
  const [cartState, setCartState] = useState<CartStorageState>(() => {
    if (typeof window === "undefined" || !isAppHydrated) {
      return DEFAULT_CART_STATE;
    }
    return getSnapshot();
  });
  const [isLoaded, setIsLoaded] = useState(isAppHydrated);

  useEffect(() => {
    isAppHydrated = true;
    // Initial mount sync from localStorage
    memoryCartState = getStoredCartState();
    setCartState({ ...memoryCartState });
    setIsLoaded(true);

    const onStoreChange = () => {
      setCartState({ ...getSnapshot() });
    };

    subscribers.add(onStoreChange);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        memoryCartState = getStoredCartState();
        setCartState({ ...memoryCartState });
        subscribers.forEach((cb) => cb());
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      subscribers.delete(onStoreChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  /**
   * Set explicit quantity for a plan.
   * If cycle is omitted and planId is not already suffixed, uses active view cycle.
   */
  const setQuantity = useCallback((planIdOrKey: string, qty: number, cycle?: BillingCycle) => {
    updateStore((prev) => {
      const activeCycle = cycle || (prev.isYearly ? "yearly" : "monthly");
      const key = resolveCartKey(planIdOrKey, activeCycle);
      const safeQty = Math.max(0, qty);
      const isWa = planIdOrKey === "whatsapp" || planIdOrKey.startsWith("whatsapp") || key.startsWith("whatsapp");

      const nextQuantities = {
        ...prev.quantities,
        [key]: safeQty,
      };

      let nextIsWhatsApp = prev.isWhatsAppSelected;
      if (isWa) {
        if (safeQty === 0) {
          nextQuantities.whatsapp = 0;
          nextQuantities.whatsapp_monthly = 0;
          nextQuantities.whatsapp_yearly = 0;
          nextIsWhatsApp = false;
        } else {
          nextQuantities.whatsapp = 0;
          nextQuantities[key] = safeQty;
          nextIsWhatsApp = true;
        }
      }

      return {
        ...prev,
        quantities: nextQuantities,
        isWhatsAppSelected: nextIsWhatsApp,
      };
    });
  }, []);

  /**
   * Adjust quantity by delta (+1 / -1).
   * If cycle is omitted and planId is not already suffixed, uses active view cycle.
   */
  const changeQuantity = useCallback((planIdOrKey: string, delta: number, cycle?: BillingCycle) => {
    updateStore((prev) => {
      const activeCycle = cycle || (prev.isYearly ? "yearly" : "monthly");
      const key = resolveCartKey(planIdOrKey, activeCycle);
      const isWa = planIdOrKey === "whatsapp" || planIdOrKey.startsWith("whatsapp") || key.startsWith("whatsapp");
      const current = isWa
        ? (prev.quantities[key] || 0) || (prev.quantities.whatsapp || 0)
        : prev.quantities[key] || 0;

      const next = Math.max(0, current + delta);

      const nextQuantities = {
        ...prev.quantities,
        [key]: next,
      };

      let nextIsWhatsApp = prev.isWhatsAppSelected;
      if (isWa) {
        if (next === 0) {
          nextQuantities.whatsapp = 0;
          nextQuantities.whatsapp_monthly = 0;
          nextQuantities.whatsapp_yearly = 0;
          nextIsWhatsApp = false;
        } else {
          nextQuantities.whatsapp = 0;
          nextQuantities[key] = next;
          nextIsWhatsApp = true;
        }
      }

      return {
        ...prev,
        quantities: nextQuantities,
        isWhatsAppSelected: nextIsWhatsApp,
      };
    });
  }, []);

  /**
   * Toggle plan selection on/off (0 or 1 user) for the given cycle
   */
  const togglePlan = useCallback((planIdOrKey: string, cycle?: BillingCycle) => {
    updateStore((prev) => {
      const activeCycle = cycle || (prev.isYearly ? "yearly" : "monthly");
      const isWa = planIdOrKey === "whatsapp" || planIdOrKey.startsWith("whatsapp");

      if (isWa) {
        const isCurrentlySelected =
          Boolean(prev.isWhatsAppSelected) ||
          (prev.quantities.whatsapp || 0) > 0 ||
          (prev.quantities.whatsapp_monthly || 0) > 0 ||
          (prev.quantities.whatsapp_yearly || 0) > 0;

        const nextSelected = !isCurrentlySelected;
        const targetKey = `whatsapp_${activeCycle}`;

        return {
          ...prev,
          isWhatsAppSelected: nextSelected,
          quantities: {
            ...prev.quantities,
            whatsapp: 0,
            whatsapp_monthly: 0,
            whatsapp_yearly: 0,
            [targetKey]: nextSelected ? 1 : 0,
          },
        };
      }

      const key = resolveCartKey(planIdOrKey, activeCycle);
      const current = prev.quantities[key] || 0;
      const next = current > 0 ? 0 : 1;

      return {
        ...prev,
        quantities: {
          ...prev.quantities,
          [key]: next,
        },
      };
    });
  }, []);

  /**
   * Toggle WhatsApp add-on selection
   */
  const toggleWhatsApp = useCallback((cycle?: BillingCycle) => {
    updateStore((prev) => {
      const activeCycle = cycle || (prev.isYearly ? "yearly" : "monthly");
      const targetKey = `whatsapp_${activeCycle}`;

      const isCurrentlySelected =
        Boolean(prev.isWhatsAppSelected) ||
        (prev.quantities.whatsapp || 0) > 0 ||
        (prev.quantities.whatsapp_monthly || 0) > 0 ||
        (prev.quantities.whatsapp_yearly || 0) > 0;

      const nextSelected = !isCurrentlySelected;

      return {
        ...prev,
        isWhatsAppSelected: nextSelected,
        quantities: {
          ...prev.quantities,
          whatsapp: 0,
          whatsapp_monthly: 0,
          whatsapp_yearly: 0,
          [targetKey]: nextSelected ? 1 : 0,
        },
      };
    });
  }, []);

  /**
   * Sets the active view billing cycle (Monthly vs Annually)
   */
  const setIsYearly = useCallback((isYearly: boolean) => {
    updateStore((prev) => ({
      ...prev,
      isYearly,
    }));
  }, []);

  /**
   * Switch the billing cycle of a specific cart item between Monthly and Annual.
   * Seamlessly transfers the user quantity to the new cycle.
   */
  const switchBillingCycle = useCallback((cartKey: string, targetCycle: BillingCycle) => {
    updateStore((prev) => {
      const { planId, cycle } = parseCartKey(cartKey);
      if (cycle === targetCycle && !cartKey.endsWith(`_${targetCycle}`)) return prev;

      const oldKey = cartKey === "whatsapp" ? "whatsapp" : `${planId}_${cycle}`;
      const newKey = `${planId}_${targetCycle}`;
      const qtyToMove = prev.quantities[oldKey] || prev.quantities[cartKey] || 0;
      if (qtyToMove <= 0) return prev;

      const existingInTarget = prev.quantities[newKey] || 0;

      return {
        ...prev,
        quantities: {
          ...prev.quantities,
          [oldKey]: 0,
          [cartKey]: 0,
          [newKey]: existingInTarget + qtyToMove,
        },
      };
    });
  }, []);

  /**
   * Remove an item from the cart.
   * If cartKey is suffixed (e.g. "connect_monthly"), removes only that variant.
   * If cartKey is a base id (e.g. "connect"), removes both monthly and yearly variants.
   */
  const removeItem = useCallback((planIdOrKey: string) => {
    updateStore((prev) => {
      if (planIdOrKey.endsWith("_monthly") || planIdOrKey.endsWith("_yearly") || planIdOrKey === "whatsapp") {
        const isWa = planIdOrKey.startsWith("whatsapp");
        return {
          ...prev,
          quantities: {
            ...prev.quantities,
            [planIdOrKey]: 0,
            ...(planIdOrKey === "whatsapp" ? { whatsapp_monthly: 0, whatsapp_yearly: 0 } : {}),
          },
          isWhatsAppSelected: isWa ? false : prev.isWhatsAppSelected,
        };
      }

      // Base ID passed: clear both variants
      const isWa = planIdOrKey === "whatsapp";
      return {
        ...prev,
        quantities: {
          ...prev.quantities,
          [`${planIdOrKey}_monthly`]: 0,
          [`${planIdOrKey}_yearly`]: 0,
          [planIdOrKey]: 0,
        },
        isWhatsAppSelected: isWa ? false : prev.isWhatsAppSelected,
      };
    });
  }, []);

  /**
   * Clear all items in the cart
   */
  const clearCart = useCallback(() => {
    updateStore(() => ({
      quantities: {
        connect_monthly: 0,
        connect_yearly: 0,
        insight_monthly: 0,
        insight_yearly: 0,
        intelligence_monthly: 0,
        intelligence_yearly: 0,
        whatsapp_monthly: 0,
        whatsapp_yearly: 0,
        whatsapp: 0,
      },
      isYearly: false,
      isWhatsAppSelected: false,
    }));
  }, []);

  /**
   * Get quantity of a plan for a specific cycle
   */
  const getPlanQuantity = useCallback(
    (planId: string, cycle?: BillingCycle): number => {
      const activeCycle = cycle || (cartState.isYearly ? "yearly" : "monthly");
      if (planId === "whatsapp") {
        const cycleQty = cartState.quantities[`whatsapp_${activeCycle}`] || 0;
        if (cycleQty > 0) return cycleQty;
        return cartState.quantities.whatsapp || 0;
      }
      return cartState.quantities[`${planId}_${activeCycle}`] || 0;
    },
    [cartState]
  );

  // ── Selected Plans List: populated with distinct Monthly and Annual items ──
  const selectedPlans: SelectedPlanItem[] = [];
  const planOrder = ["connect", "insight", "intelligence", "whatsapp"];

  for (const planId of planOrder) {
    const meta = CATALOG_PLANS.find((p) => p.id === planId);
    if (!meta) continue;

    const isWhatsApp = planId === "whatsapp";

    // Monthly variant (also includes legacy whatsapp key if any)
    const monthlyQty =
      (cartState.quantities[`${planId}_monthly`] || 0) +
      (isWhatsApp && !cartState.quantities.whatsapp_yearly ? (cartState.quantities.whatsapp || 0) : 0);

    if (monthlyQty > 0) {
      const unitPrice = meta.monthlyUnitPrice || 0;
      selectedPlans.push({
        ...meta,
        id: `${planId}_monthly`,
        planId,
        billingCycle: "monthly",
        billingCycleLabel: "Monthly",
        quantity: monthlyQty,
        unitPrice,
        total: monthlyQty * unitPrice,
        isUsageBased: isWhatsApp,
      });
    }

    // Yearly variant
    const yearlyQty = cartState.quantities[`${planId}_yearly`] || 0;
    if (yearlyQty > 0) {
      const unitPrice = meta.yearlyUnitPrice || 0;
      selectedPlans.push({
        ...meta,
        id: `${planId}_yearly`,
        planId,
        billingCycle: "yearly",
        billingCycleLabel: "Annual",
        quantity: yearlyQty,
        unitPrice,
        total: yearlyQty * unitPrice,
        isUsageBased: isWhatsApp,
      });
    }
  }

  const isWhatsAppSelected =
    cartState.isWhatsAppSelected ||
    (cartState.quantities.whatsapp || 0) > 0 ||
    (cartState.quantities.whatsapp_monthly || 0) > 0 ||
    (cartState.quantities.whatsapp_yearly || 0) > 0;

  const planSubtotal = selectedPlans.reduce((sum, item) => sum + item.total, 0);
  const gstTax = Math.round(planSubtotal * 0.18);
  const grandTotal = planSubtotal + gstTax;

  // Convenient mapping exposing both specific keys and active cycle aliases
  const activeCycle = cartState.isYearly ? "yearly" : "monthly";
  const computedQuantities: Record<string, number> = {
    ...cartState.quantities,
    connect: cartState.quantities[`connect_${activeCycle}`] || 0,
    insight: cartState.quantities[`insight_${activeCycle}`] || 0,
    intelligence: cartState.quantities[`intelligence_${activeCycle}`] || 0,
    whatsapp:
      (cartState.quantities[`whatsapp_${activeCycle}`] || 0) ||
      (cartState.quantities.whatsapp || 0),
  };

  return {
    isLoaded,
    quantities: computedQuantities,
    isYearly: cartState.isYearly,
    isWhatsAppSelected,
    selectedPlans,
    planSubtotal,
    gstTax,
    grandTotal,
    getPlanQuantity,
    setQuantity,
    changeQuantity,
    togglePlan,
    toggleWhatsApp,
    setIsYearly,
    switchBillingCycle,
    removeItem,
    clearCart,
  };
}
