import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../backendHelper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { detail: "Valid official email address is required." },
        { status: 422 }
      );
    }

    const backendRes = await proxyToBackend("/register/send-otp", {
      method: "POST",
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    console.error("[API Proxy /register/send-otp] Error:", err);
    return NextResponse.json(
      {
        detail:
          err.message || "Failed to connect to backend OTP service at http://localhost:8000.",
      },
      { status: 502 }
    );
  }
}
