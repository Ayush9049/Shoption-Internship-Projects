import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../backendHelper";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const cleanId = (id || "").replace(/^REQ-?/i, "").trim();

    if (!cleanId) {
      return NextResponse.json(
        { detail: "Registration request_id is required." },
        { status: 400 }
      );
    }

    const backendRes = await proxyToBackend(
      `/register/status/${encodeURIComponent(cleanId)}`,
      { method: "GET" }
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    console.error("[API Proxy /register/status] Error:", err);
    return NextResponse.json(
      {
        detail:
          err.message || "Failed to connect to backend service at http://localhost:8000.",
      },
      { status: 502 }
    );
  }
}
