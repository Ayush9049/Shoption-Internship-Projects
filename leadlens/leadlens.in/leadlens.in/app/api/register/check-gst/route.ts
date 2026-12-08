import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../backendHelper";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const gst_number = searchParams.get("gst_number");

    if (!gst_number) {
      return NextResponse.json(
        { available: false, message: "gst_number query parameter is required." },
        { status: 400 }
      );
    }

    const cleanGst = gst_number.trim().toUpperCase();
    const backendRes = await proxyToBackend(
      `/register/check-gst?gst_number=${encodeURIComponent(cleanGst)}`,
      { method: "GET" }
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    console.error("[API Proxy /register/check-gst] Error:", err);
    return NextResponse.json(
      {
        gst_number: "",
        available: false,
        message:
          err.message || "Failed to connect to backend registration service at http://localhost:8000.",
      },
      { status: 502 }
    );
  }
}
