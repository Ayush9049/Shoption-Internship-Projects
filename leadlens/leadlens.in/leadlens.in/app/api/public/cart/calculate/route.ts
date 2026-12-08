import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../register/backendHelper";

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    const backendRes = await proxyToBackend("/public/cart/calculate", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend offline / not yet running, use client-compatible fallback
  }

  // Graceful local calculation fallback matching documentation schema
  const cycle = body.billing_cycle || "monthly";
  const items = Array.isArray(body.items) ? body.items : [];
  const couponCode = (body.coupon_code || "").trim().toUpperCase();
  const referralCode = (body.referral_code || "").trim().toUpperCase();

  // Price catalog lookup for fallback
  const catalogPrices: Record<number | string, { name: string; tag: string; icon: string; price: number; gst: number }> = {
    1: { name: "Connect", tag: "Basic", icon: "phone", price: cycle === "yearly" ? 4990 : 499, gst: 18.0 },
    2: { name: "Insight", tag: "Growth", icon: "message-square", price: cycle === "yearly" ? 15990 : 1999, gst: 18.0 },
    3: { name: "Intelligence", tag: "Advanced", icon: "calendar", price: cycle === "yearly" ? 23990 : 2999, gst: 18.0 },
    4: { name: "WhatsApp Plan", tag: "Usage Based", icon: "message-circle", price: cycle === "yearly" ? 4000 : 500, gst: 18.0 },
  };

  let planSubtotal = 0;
  const calculatedItems = items.map((item: any) => {
    const planId = Number(item.plan_id) || item.plan_id;
    const info = catalogPrices[planId] || {
      name: `Plan ${planId}`,
      tag: "Custom",
      icon: "zap",
      price: 499,
      gst: 18.0,
    };
    const qty = Math.max(1, Number(item.quantity) || 1);
    const total = info.price * qty;
    planSubtotal += total;

    return {
      plan_id: planId,
      name: info.name,
      tag: info.tag,
      icon: info.icon,
      quantity: qty,
      unit_price: info.price,
      total,
      is_usage_based: planId === 4,
      gst_rate: info.gst,
      gst_title: `GST ${info.gst}%`,
      gst_amount: Number(((total * info.gst) / 100).toFixed(2)),
    };
  });

  // Calculate discounts
  let couponDiscount = 0;
  let couponMessage = "";
  if (couponCode === "LEAD20") {
    couponDiscount = Math.min(planSubtotal * 0.2, 3000);
    couponMessage = "20% discount applied (up to ₹3,000)";
  }

  let referralDiscount = 0;
  let referralMessage = "";
  if (referralCode === "REF123") {
    referralDiscount = 500.0;
    referralMessage = "Referral benefit: ₹500 off";
  }

  const taxableAmount = Math.max(0, planSubtotal - couponDiscount - referralDiscount);
  const taxesGst = Number((taxableAmount * 0.18).toFixed(2));
  const totalAmount = Number((taxableAmount + taxesGst).toFixed(2));

  return NextResponse.json({
    billing_cycle: cycle,
    plan_subtotal: planSubtotal,
    coupon_discount: couponDiscount,
    referral_discount: referralDiscount,
    taxes_gst: taxesGst,
    total_monthly: cycle === "monthly" ? totalAmount : Number((totalAmount / 12).toFixed(2)),
    total_amount: totalAmount,
    coupon_message: couponMessage,
    referral_message: referralMessage,
    items: calculatedItems,
  });
}
