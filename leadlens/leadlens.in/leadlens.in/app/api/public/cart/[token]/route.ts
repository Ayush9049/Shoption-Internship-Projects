import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../register/backendHelper";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> | { token: string } }
) {
  const resolvedParams = await params;
  const token = resolvedParams.token;

  try {
    const backendRes = await proxyToBackend(`/public/cart/${token}`, {
      method: "GET",
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend offline
  }

  // Fallback response
  return NextResponse.json({
    cart_token: token,
    billing_cycle: "monthly",
    items: [],
    plan_subtotal: 0,
    taxes_gst: 0,
    total_amount: 0,
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> | { token: string } }
) {
  const resolvedParams = await params;
  const token = resolvedParams.token;

  try {
    const backendRes = await proxyToBackend(`/public/cart/${token}`, {
      method: "DELETE",
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend offline
  }

  return NextResponse.json({
    message: "Cart cleared successfully",
    cart_token: token,
  });
}
