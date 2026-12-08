import { NextResponse } from "next/server";
import { proxyToBackend } from "../../register/backendHelper";
import { DEFAULT_PUBLIC_PLANS } from "../../../lib/plans";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    let res = await proxyToBackend("/public/plans", {
      method: "GET",
    });

    if (!res.ok) {
      // Try fallback alias /plans if /public/plans returned non-200
      res = await proxyToBackend("/plans", {
        method: "GET",
      });
    }

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data, {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      });
    }

    // Backend returned an error response - fall back gracefully
    console.warn(`/public/plans backend returned status ${res.status}. Falling back to default plans.`);
    return NextResponse.json(DEFAULT_PUBLIC_PLANS, { status: 200 });
  } catch (err: any) {
    console.warn("Failed to reach backend /public/plans, serving default plans:", err.message);
    return NextResponse.json(DEFAULT_PUBLIC_PLANS, { status: 200 });
  }
}
