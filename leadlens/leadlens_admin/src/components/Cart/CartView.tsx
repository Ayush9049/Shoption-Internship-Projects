"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShoppingCart,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  Lock,
  Info,
  MessageSquare,
  Image as ImageIcon,
  Layers,
  Check,
  RefreshCw,
  Sun,
  Moon,
  Bell,
  ChevronDown,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { CartResponse, PlanRenewalPreviewResponse } from "@/types/auth";
import {
  ConnectPlanLogo,
  InsightPlanLogo,
  WhatsAppPlanLogo,
} from "@/components/PlanAssignment/PlanAssignmentUnderReviewView";

export interface CartItem {
  id: "connect" | "insight" | "whatsapp";
  planId?: number;
  name: string;
  badgeText: string;
  badgeStyle: string;
  description: string;
  users: number;
  unitPrice: number;
  isUsageBased?: boolean;
  messagePricing?: {
    text: string;
    media: string;
    carousel: string;
  };
}

const INITIAL_CART_ITEMS: CartItem[] = [
  {
    id: "connect",
    planId: 4,
    name: "Connect",
    badgeText: "Basic",
    badgeStyle: "bg-slate-800 text-slate-300 border border-slate-700/60",
    description: "Manage calls and customer leads in one place.",
    users: 10,
    unitPrice: 499,
  },
  {
    id: "insight",
    planId: 2,
    name: "Insight",
    badgeText: "Growth",
    badgeStyle: "bg-blue-950/80 text-blue-300 border border-blue-500/30",
    description: "Everything to connect, plus WhatsApp communication.",
    users: 5,
    unitPrice: 1999,
  },
  {
    id: "whatsapp",
    planId: 3,
    name: "WhatsApp Plan",
    badgeText: "Usage Based",
    badgeStyle: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
    description: "Run WhatsApp campaigns at your own scale.",
    users: 10,
    unitPrice: 0,
    isUsageBased: true,
    messagePricing: {
      text: "₹0.10",
      media: "₹0.25",
      carousel: "₹0.50",
    },
  },
];

interface CartViewProps {
  showHeaderBar?: boolean;
}

export function CartView({ showHeaderBar = false }: CartViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, addToast } = useSession();
  const [cartItems, setCartItems] = useState<CartItem[]>(INITIAL_CART_ITEMS);
  const [cartData, setCartData] = useState<CartResponse | null>(null);
  const [isLoadingCart, setIsLoadingCart] = useState<boolean>(false);

  const queryCartToken = searchParams?.get("cart_token") || null;
  const [activeCartToken, setActiveCartToken] = useState<string | null>(null);
  const [isUpdatingPlan, setIsUpdatingPlan] = useState<string | null>(null);

  useEffect(() => {
    const tokenFromStorage =
      typeof window !== "undefined"
        ? localStorage.getItem("leadlens_cart_token")
        : null;
    const resolvedToken = queryCartToken || tokenFromStorage;
    setActiveCartToken(resolvedToken);
  }, [queryCartToken]);

  // Fetch live cart details from /public/cart/{cart_token} or /cart/{cart_token}
  useEffect(() => {
    if (!activeCartToken) return;

    let isCurrent = true;
    const fetchCart = async () => {
      setIsLoadingCart(true);
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
      const endpoints = [
        `${apiBase}/public/cart/${activeCartToken}`,
        `${apiBase}/cart/${activeCartToken}`,
      ];

      let fetched: CartResponse | null = null;
      for (const url of endpoints) {
        try {
          const res = await fetch(url, {
            method: "GET",
            headers: { accept: "application/json" },
          });
          if (res.ok) {
            const data: CartResponse = await res.json();
            if (data && data.cart_token) {
              fetched = data;
              break;
            }
          }
        } catch {
          // continue fallback
        }
      }

      if (isCurrent) {
        if (fetched) {
          setCartData(fetched);
          if (fetched.items && fetched.items.length > 0) {
            const mapped: CartItem[] = fetched.items.map((it) => {
              const lower = (it.name || "").toLowerCase();
              const planIdKey = lower.includes("insight")
                ? "insight"
                : lower.includes("whatsapp")
                ? "whatsapp"
                : "connect";

              return {
                id: planIdKey,
                planId: it.plan_id,
                name: it.name,
                badgeText:
                  it.tag ||
                  (planIdKey === "connect"
                    ? "Basic"
                    : planIdKey === "insight"
                    ? "Growth"
                    : "Usage Based"),
                badgeStyle:
                  planIdKey === "connect"
                    ? "bg-slate-800 text-slate-300 border border-slate-700/60"
                    : planIdKey === "insight"
                    ? "bg-blue-950/80 text-blue-300 border border-blue-500/30"
                    : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
                description:
                  planIdKey === "connect"
                    ? "Manage calls and customer leads in one place."
                    : planIdKey === "insight"
                    ? "Everything to connect, plus WhatsApp communication."
                    : "Run WhatsApp campaigns at your own scale.",
                users: it.quantity,
                unitPrice: it.unit_price,
                isUsageBased: it.is_usage_based || false,
                messagePricing: {
                  text: it.usage_rates?.text || "₹0.10",
                  media: it.usage_rates?.media || "₹0.25",
                  carousel: it.usage_rates?.carousel || "₹0.50",
                },
              };
            });
            setCartItems(mapped);
          }
        }
        setIsLoadingCart(false);
      }
    };

    fetchCart();
    return () => {
      isCurrent = false;
    };
  }, [activeCartToken]);

  // Update user count by hitting Renew Preview API: GET /admin/plans/{plan_id}/renew-preview?billing_cycle={billing_cycle}&seats={seats}
  const handleUpdateUsers = async (id: string, delta: number) => {
    const currentItem = cartItems.find((it) => it.id === id);
    if (!currentItem) return;

    const newUsers = Math.max(1, currentItem.users + delta);
    if (newUsers === currentItem.users) return;

    // 1. Optimistic update
    setCartItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, users: newUsers } : item))
    );

    // 2. Identify numeric plan_id & billing cycle
    const numericPlanId =
      currentItem.planId ||
      (id === "connect" ? 4 : id === "insight" ? 2 : id === "whatsapp" ? 3 : 4);

    const billingCycle = cartData?.billing_cycle || "yearly";

    setIsUpdatingPlan(id);

    const token =
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
          localStorage.getItem("token") ||
          localStorage.getItem("access_token")
        : null) ||
      (session as unknown as { token?: string })?.token ||
      (session?.user as { access_token?: string })?.access_token;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

    const candidatePlanIds = Array.from(
      new Set([numericPlanId, numericPlanId === 4 ? 1 : 4, 1])
    ).filter((pid): pid is number => typeof pid === "number" && pid > 0);

    let previewRes: PlanRenewalPreviewResponse | null = null;

    for (const pid of candidatePlanIds) {
      const endpoints = [
        `${apiBase}/admin/plans/${pid}/renew-preview?billing_cycle=${billingCycle}&seats=${newUsers}`,
        `${apiBase}/plans/${pid}/renew-preview?billing_cycle=${billingCycle}&seats=${newUsers}`,
      ];

      for (const url of endpoints) {
        try {
          const res = await fetch(url, {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token || ""}`,
              accept: "application/json",
            },
          });

          if (res.ok) {
            const data: PlanRenewalPreviewResponse = await res.json();
            if (data && data.total_payable !== undefined) {
              previewRes = data;
              break;
            }
          }
        } catch {
          // continue fallback
        }
      }
      if (previewRes) break;
    }

    if (previewRes) {
      const unitPrice = previewRes.price_per_user || currentItem.unitPrice;
      const subtotal = previewRes.base_subtotal ?? unitPrice * newUsers;
      const discount = previewRes.discount_amount ?? 0;
      const netTaxable = previewRes.net_taxable_amount ?? Math.max(0, subtotal - discount);
      const gst =
        previewRes.tax_amount > 0
          ? previewRes.tax_amount
          : Math.round(netTaxable * 0.18);
      const total = netTaxable + gst;

      // Update unit price on this item
      setCartItems((prev) =>
        prev.map((it) =>
          it.id === id
            ? {
                ...it,
                users: newUsers,
                unitPrice: unitPrice,
              }
            : it
        )
      );

      // Update cartData breakdown with fresh preview numbers
      setCartData((prev) => {
        if (prev) {
          return {
            ...prev,
            items: prev.items.map((pi) =>
              pi.plan_id === numericPlanId || pi.name.toLowerCase().includes(id)
                ? {
                    ...pi,
                    quantity: newUsers,
                    unit_price: unitPrice,
                    total: subtotal,
                    gst_amount: gst,
                  }
                : pi
            ),
            plan_subtotal: subtotal,
            total_discount: discount,
            net_taxable_amount: netTaxable,
            taxes_gst_18: gst,
            taxes_gst: gst,
            total_monthly: total,
            total_amount: total,
          };
        }
        return {
          cart_token: activeCartToken || "",
          billing_cycle: billingCycle,
          items: [
            {
              plan_id: numericPlanId,
              name: previewRes!.name || currentItem.name,
              quantity: newUsers,
              unit_price: unitPrice,
              total: subtotal,
              gst_rate: 18.0,
              gst_title: "GST 18%",
              gst_amount: gst,
            },
          ],
          plan_subtotal: subtotal,
          total_discount: discount,
          net_taxable_amount: netTaxable,
          taxes_gst_18: gst,
          taxes_gst: gst,
          total_monthly: total,
          total_amount: total,
        };
      });

      // Also sync persistent cart if activeCartToken exists
      if (activeCartToken) {
        try {
          await fetch(`${apiBase}/admin/plans/${numericPlanId}/renew`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token || ""}`,
              "Content-Type": "application/json",
              accept: "application/json",
            },
            body: JSON.stringify({
              billing_cycle: billingCycle,
              seats: newUsers,
              destination: "cart",
              cart_token: activeCartToken,
            }),
          });
        } catch {
          // ignore background sync failure
        }
      }
    }

    setIsUpdatingPlan(null);
  };

  // Remove single item
  const handleRemoveItem = (id: string) => {
    const itemToRemove = cartItems.find((item) => item.id === id);
    setCartItems((prev) => prev.filter((item) => item.id !== id));
    addToast(`Removed ${itemToRemove?.name || "item"} from cart.`, "info");
  };

  // Clear all items
  const handleClearCart = () => {
    if (cartItems.length === 0) return;
    setCartItems([]);
    setCartData(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("leadlens_cart_token");
    }
    setActiveCartToken(null);
    addToast("Cart has been cleared.", "info");
  };

  // Reset demo items if empty
  const handleResetCart = () => {
    setCartItems(INITIAL_CART_ITEMS);
    setCartData(null);
    addToast("Restored demo cart items.", "info");
  };

  // Calculations
  const calculatedSubtotal = cartItems.reduce((acc, item) => {
    if (item.isUsageBased) return acc;
    return acc + item.unitPrice * item.users;
  }, 0);

  const effectiveSubtotal = cartData ? cartData.plan_subtotal : calculatedSubtotal;
  const effectiveDiscount = cartData?.total_discount ?? 0;
  const effectiveNetTaxable =
    cartData?.net_taxable_amount ?? Math.max(0, effectiveSubtotal - effectiveDiscount);
  const calculatedGst = Math.round(effectiveNetTaxable * 0.18);
  const effectiveGst = cartData?.taxes_gst_18 ?? calculatedGst;
  const effectiveTotal = cartData?.total_amount ?? effectiveNetTaxable + effectiveGst;

  const billingCycleTitle =
    cartData?.billing_cycle === "yearly"
      ? "Annual"
      : cartData?.billing_cycle === "six_month"
      ? "Quarterly"
      : "Monthly";

  const handleProceedToCheckout = () => {
    if (cartItems.length === 0) {
      addToast("Your cart is empty. Please add a plan to proceed.", "error");
      return;
    }
    const tokenToPass =
      activeCartToken ||
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_cart_token")
        : null);
    addToast(
      `Proceeding to checkout with total ₹${effectiveTotal.toLocaleString("en-IN")}...`,
      "success"
    );
    router.push(
      tokenToPass
        ? `/checkout?cart_token=${encodeURIComponent(tokenToPass)}`
        : "/checkout"
    );
  };

  const userInitial = session?.user?.full_name
    ? session.user.full_name.charAt(0).toUpperCase()
    : "A";

  return (
    <div
      className={`w-full ${
        showHeaderBar ? "min-h-screen bg-[#030712]" : ""
      } text-slate-100 flex flex-col font-['Plus_Jakarta_Sans'] antialiased`}
    >
      {/* Top Header Bar (when accessed standalone) */}
      {showHeaderBar && (
        <header className="w-full border-b border-slate-800/80 bg-[#060B16] px-4 sm:px-8 py-3 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center space-x-1.5 mb-0.5">
              <span className="w-1 h-3 bg-blue-500 rounded-sm inline-block" />
              <span className="text-[10px] font-mono font-bold tracking-wider text-blue-400 uppercase">
                LEADLENS CONSOLE
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Cart & Checkout
            </h1>
          </div>

          <div className="flex items-center space-x-2.5 sm:space-x-3">
            <button
              type="button"
              onClick={() => addToast("Refreshed cart data", "info")}
              title="Refresh"
              className="p-2 rounded-xl bg-[#090F1E] border border-slate-800/90 hover:bg-[#101A33] text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            <div className="hidden sm:flex items-center p-1 rounded-full bg-[#090F1E] border border-slate-800 text-xs">
              <span className="p-1 text-slate-400">
                <Sun className="w-3.5 h-3.5" />
              </span>
              <span className="p-1 rounded-full bg-blue-600 text-white shadow-sm">
                <Moon className="w-3.5 h-3.5" />
              </span>
            </div>

            <button
              type="button"
              title="Notifications"
              className="relative p-2 rounded-xl bg-[#090F1E] border border-slate-800/90 hover:bg-[#101A33] text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-500 ring-2 ring-[#060B16]" />
            </button>

            <div className="flex items-center space-x-2 pl-1 sm:pl-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center font-bold text-white text-xs shadow-md shadow-blue-500/20 ring-1 ring-white/20">
                {userInitial}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area */}
      <main
        className={`flex-1 w-full max-w-7xl mx-auto ${
          showHeaderBar ? "px-4 sm:px-8 py-6 sm:py-8" : "px-0 py-2"
        } space-y-6`}
      >
        {/* Page Title & Clear Cart Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Your Cart
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Review your selected plans, quantities and pricing before you proceed to checkout.
            </p>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {cartItems.length === 0 ? (
              <button
                type="button"
                onClick={handleResetCart}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#090F1E] hover:bg-[#111C35] border border-slate-800 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors cursor-pointer shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restore Cart Items</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClearCart}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-[#090F1E] hover:bg-[#111C35] border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer shadow-sm group"
              >
                <Trash2 className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-400 transition-colors" />
                <span>Clear Cart</span>
              </button>
            )}
          </div>
        </div>

        {/* 2-COLUMN GRID LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT COLUMN: CART ITEMS LIST (8 COLS) */}
          <div className="lg:col-span-8 space-y-4">
            {cartItems.length === 0 ? (
              <div className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-8 text-center space-y-3 shadow-xl">
                <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mx-auto">
                  <ShoppingCart className="w-6 h-6 text-blue-400" />
                </div>
                <h4 className="text-base font-bold text-white">Your cart is currently empty</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Explore available plans and add them to your cart to configure your subscription.
                </p>
                <button
                  type="button"
                  onClick={handleResetCart}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
                >
                  Load Demo Cart Items
                </button>
              </div>
            ) : (
              cartItems.map((item) => {
                const totalItemPrice = item.unitPrice * item.users;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-4 sm:p-5 shadow-xl transition-all space-y-4"
                  >
                    {/* Item Top Row: Icon, Title, Badge, Stepper, Price & Delete */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      {/* Left: Icon, Name & Description */}
                      <div className="flex items-start space-x-3.5 min-w-0 flex-1">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md ${
                            item.id === "connect"
                              ? "bg-[#0167FF]"
                              : item.id === "insight"
                              ? "bg-[#06966A]"
                              : "bg-[#10B981]"
                          }`}
                        >
                          {item.id === "connect" && <ConnectPlanLogo className="w-5 h-5 text-white" />}
                          {item.id === "insight" && <InsightPlanLogo className="w-5 h-5 text-white" />}
                          {item.id === "whatsapp" && <WhatsAppPlanLogo className="w-5 h-5 text-white" />}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center space-x-2">
                            <h4 className="text-base font-bold text-white tracking-tight truncate">
                              {item.name}
                            </h4>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${item.badgeStyle}`}
                            >
                              {item.badgeText}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      {/* Right: Stepper, Price & Delete button */}
                      <div className="flex items-center space-x-4 self-end sm:self-center shrink-0">
                        {/* Stepper with "Users" label */}
                        <div className="flex items-center space-x-2">
                          <span className="text-[11px] text-slate-400 hidden sm:inline">Users</span>
                          <div className="inline-flex items-center rounded-xl bg-[#090F1E] border border-slate-800 px-2 py-1 space-x-2.5 shadow-inner">
                            <button
                              type="button"
                              onClick={() => handleUpdateUsers(item.id, -1)}
                              disabled={item.users <= 1 || isUpdatingPlan === item.id}
                              aria-label={`Decrease users for ${item.name}`}
                              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold text-xs text-white min-w-[20px] text-center flex items-center justify-center">
                              {isUpdatingPlan === item.id ? (
                                <RefreshCw className="w-3 h-3 text-blue-400 animate-spin" />
                              ) : (
                                item.users
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateUsers(item.id, 1)}
                              disabled={isUpdatingPlan === item.id}
                              aria-label={`Increase users for ${item.name}`}
                              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {/* Unit & Total Price (non-usage based) */}
                        {!item.isUsageBased ? (
                          <div className="flex items-center space-x-4 min-w-[140px] justify-end text-right">
                            <div>
                              <div className="text-xs font-bold text-white font-mono">
                                ₹{item.unitPrice.toLocaleString("en-IN")}
                              </div>
                              <div className="text-[9px] text-slate-500 font-mono">
                                {cartData?.billing_cycle === "yearly"
                                  ? "/user/year"
                                  : cartData?.billing_cycle === "six_month"
                                  ? "/user/quarter"
                                  : "/user/month"}
                              </div>
                            </div>

                            <div>
                              <div className="text-base font-black text-white font-mono">
                                ₹{totalItemPrice.toLocaleString("en-IN")}
                              </div>
                              <div className="text-[9px] text-slate-500 font-mono">
                                {cartData?.billing_cycle === "yearly"
                                  ? "/year"
                                  : cartData?.billing_cycle === "six_month"
                                  ? "/quarter"
                                  : "/month"}
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {/* Delete Item Button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          title={`Remove ${item.name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* WhatsApp Message Pricing Sub-Card */}
                    {item.isUsageBased && item.messagePricing && (
                      <div className="rounded-xl bg-[#060B16]/90 border border-slate-800/80 p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-7 h-7 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                            <Layers className="w-3.5 h-3.5 text-blue-400" />
                          </div>
                          <div>
                            <div className="font-bold text-white tracking-tight">
                              Message Pricing
                            </div>
                            <div className="text-[10px] text-slate-400">
                              (Pay as you use)
                            </div>
                          </div>
                        </div>

                        {/* Rates: Text, Media, Carousel */}
                        <div className="flex items-center space-x-4 sm:space-x-5 self-end sm:self-auto">
                          {/* Text */}
                          <div className="flex items-center space-x-1.5">
                            <div className="w-5 h-5 rounded bg-slate-800/80 flex items-center justify-center text-slate-400">
                              <MessageSquare className="w-3 h-3 text-slate-400" />
                            </div>
                            <div>
                              <div className="text-[9px] text-slate-400">Text</div>
                              <div className="font-bold text-white text-[11px] font-mono">
                                {item.messagePricing.text} <span className="text-[9px] text-slate-500 font-normal">/message</span>
                              </div>
                            </div>
                          </div>

                          {/* Media */}
                          <div className="flex items-center space-x-1.5">
                            <div className="w-5 h-5 rounded bg-slate-800/80 flex items-center justify-center text-slate-400">
                              <ImageIcon className="w-3 h-3 text-slate-400" />
                            </div>
                            <div>
                              <div className="text-[9px] text-slate-400">Media</div>
                              <div className="font-bold text-white text-[11px] font-mono">
                                {item.messagePricing.media} <span className="text-[9px] text-slate-500 font-normal">/message</span>
                              </div>
                            </div>
                          </div>

                          {/* Carousel */}
                          <div className="flex items-center space-x-1.5">
                            <div className="w-5 h-5 rounded bg-slate-800/80 flex items-center justify-center text-slate-400">
                              <Layers className="w-3 h-3 text-slate-400" />
                            </div>
                            <div>
                              <div className="text-[9px] text-slate-400">Carousel</div>
                              <div className="font-bold text-white text-[11px] font-mono">
                                {item.messagePricing.carousel} <span className="text-[9px] text-slate-500 font-normal">/message</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* "Add More Plans" Card */}
            <div
              onClick={() => {
                router.push("/plan-assignment");
                addToast("Navigating to plans catalog...", "info");
              }}
              className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-4 sm:p-5 flex items-center justify-between hover:border-slate-700/90 transition-all cursor-pointer group shadow-xl"
            >
              <div className="flex items-center space-x-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Plus className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white tracking-tight">
                    Add More Plans
                  </h4>
                  <p className="text-xs text-slate-400">
                    Explore other plans and add them to your cart.
                  </p>
                </div>
              </div>

              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-white group-hover:translate-x-1 transition-all" />
            </div>
          </div>

          {/* RIGHT COLUMN: ORDER SUMMARY CARD (4 COLS - COMPACT) */}
          <div className="lg:col-span-4 w-full">
            <div className="rounded-2xl bg-[#080E1C] border border-slate-800/90 p-4 sm:p-5 space-y-4 shadow-2xl sticky top-4">
              {/* Header */}
              <div className="flex items-center space-x-2.5 pb-2 border-b border-slate-800/70">
                <div className="w-8 h-8 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white tracking-tight">
                    Order Summary
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Subscription and estimated monthly cost.
                  </p>
                </div>
              </div>

              {/* Itemized list */}
              <div className="space-y-3 text-xs">
                {cartItems.map((item) => {
                  const itemTotal = item.unitPrice * item.users;

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-slate-300"
                    >
                      <div className="flex items-center space-x-2">
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center text-white shrink-0 ${
                            item.id === "connect"
                              ? "bg-[#0167FF]"
                              : item.id === "insight"
                              ? "bg-[#06966A]"
                              : "bg-[#10B981]"
                          }`}
                        >
                          {item.id === "connect" && <ConnectPlanLogo className="w-2.5 h-2.5 text-white" />}
                          {item.id === "insight" && <InsightPlanLogo className="w-2.5 h-2.5 text-white" />}
                          {item.id === "whatsapp" && <WhatsAppPlanLogo className="w-2.5 h-2.5 text-white" />}
                        </div>
                        <span className="font-medium text-white">{item.name}</span>
                        <span className="text-slate-400 text-[11px]">× {item.users} users</span>
                        {item.isUsageBased && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            Usage Based
                          </span>
                        )}
                      </div>

                      {!item.isUsageBased ? (
                        <span className="font-semibold text-white font-mono">
                          ₹{itemTotal.toLocaleString("en-IN")}
                        </span>
                      ) : null}
                    </div>
                  );
                })}

                {/* Subtotal & Taxes Divider */}
                <div className="pt-3 border-t border-slate-800/70 space-y-2">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Plan Subtotal</span>
                    <span className="font-semibold text-white font-mono">
                      ₹{effectiveSubtotal.toLocaleString("en-IN")}
                    </span>
                  </div>

                  {effectiveDiscount > 0 && (
                    <div className="flex items-center justify-between text-emerald-400">
                      <span>Discount</span>
                      <span className="font-semibold font-mono">
                        - ₹{effectiveDiscount.toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}

                  {effectiveDiscount > 0 && (
                    <div className="flex items-center justify-between text-slate-300 text-[11px]">
                      <span className="text-slate-400">Net Taxable Amount</span>
                      <span className="font-medium text-white font-mono">
                        ₹{effectiveNetTaxable.toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-slate-300">
                    <div className="flex items-center space-x-1.5 text-slate-400">
                      <span>Taxes (18% GST)</span>
                      <Info className="w-3 h-3 text-slate-500" />
                    </div>
                    <span className="font-semibold text-white font-mono">
                      ₹{effectiveGst.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Total Monthly / Annual Banner */}
              <div className="rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-blue-700 p-3.5 sm:p-4 flex items-center justify-between text-white shadow-lg shadow-blue-700/20">
                <span className="text-xs sm:text-sm font-semibold text-white/95">
                  Total ({billingCycleTitle})
                </span>
                <span className="text-xl sm:text-2xl font-black tracking-tight">
                  ₹{effectiveTotal.toLocaleString("en-IN")}
                </span>
              </div>

              {/* Informational WhatsApp Card */}
              <div className="rounded-xl bg-[#060B16] border border-slate-800/80 p-3.5 flex items-start space-x-2.5 text-xs text-slate-400 leading-relaxed">
                <Info className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="font-bold text-slate-200 text-xs">
                    About WhatsApp Plan
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Charges are usage-based, billed separately as per the message rates: ₹0.10 (Text), ₹0.25 (Media), ₹0.50 (Carousel).
                  </p>
                </div>
              </div>

              {/* Proceed to Checkout Button */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleProceedToCheckout}
                  className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/30 flex items-center justify-center space-x-2 transition-all cursor-pointer active:scale-98"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="flex items-center justify-center space-x-1.5 text-[11px] text-slate-500">
                  <Lock className="w-3 h-3" />
                  <span>Secure and encrypted checkout.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
