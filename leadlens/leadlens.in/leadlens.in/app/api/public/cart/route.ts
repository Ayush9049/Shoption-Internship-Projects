import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../register/backendHelper";
import crypto from "crypto";

// In-memory fallback session store for local dev when backend is offline
const inMemoryCartSessions = new Map<string, any>();

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    const backendRes = await proxyToBackend("/public/cart", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend offline / not yet running
  }

  // Fallback: create or update cart session
  const cartToken = body.cart_token || `cart_${crypto.randomBytes(16).toString("hex")}`;
  const session = {
    cart_token: cartToken,
    email: body.email || null,
    billing_cycle: body.billing_cycle || "monthly",
    items: body.items || [],
    coupon_code: body.coupon_code || null,
    referral_code: body.referral_code || null,
    updated_at: new Date().toISOString(),
  };

  inMemoryCartSessions.set(cartToken, session);

  return NextResponse.json({
    status: "success",
    cart_token: cartToken,
    email: session.email,
    billing_cycle: session.billing_cycle,
    items: session.items,
    updated_at: session.updated_at,
  });
}
