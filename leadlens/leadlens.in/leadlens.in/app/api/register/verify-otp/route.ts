import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../backendHelper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = body.email;
    const code = body.code || body.otp;

    if (!email || !code) {
      return NextResponse.json(
        { detail: "Both email and 6-digit OTP code are required." },
        { status: 422 }
      );
    }

    const backendRes = await proxyToBackend("/register/verify-otp", {
      method: "POST",
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        code: String(code).trim(),
      }),
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    console.error("[API Proxy /register/verify-otp] Error:", err);
    return NextResponse.json(
      {
        detail:
          err.message || "Failed to connect to backend OTP verification at http://localhost:8000.",
      },
      { status: 502 }
    );
  }
}
