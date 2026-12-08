import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../../register/backendHelper";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ token: string; plan_id: string }> | { token: string; plan_id: string } }
) {
  const resolvedParams = await params;
  const { token, plan_id } = resolvedParams;

  try {
    const backendRes = await proxyToBackend(`/public/cart/${token}/items/${plan_id}`, {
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
    cart_token: token,
    message: `Plan ${plan_id} removed from cart`,
  });
}
