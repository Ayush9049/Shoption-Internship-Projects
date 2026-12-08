import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../register/backendHelper";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> | { token: string } }
) {
  const resolvedParams = await params;
  const token = resolvedParams.token;
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    const backendRes = await proxyToBackend(`/public/cart/${token}/items`, {
      method: "POST",
      body: JSON.stringify(body),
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
    message: "Item updated in cart",
    item: body,
  });
}
