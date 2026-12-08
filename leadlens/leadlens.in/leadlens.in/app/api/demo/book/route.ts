import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
    if (!apiBase) {
      return NextResponse.json(
        { detail: "API base URL is not configured." },
        { status: 500 }
      );
    }

    const backendResponse = await fetch(`${apiBase}/demo/book`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await backendResponse.json();

    return NextResponse.json(data, { status: backendResponse.status });
  } catch (err: any) {
    console.error("[API Proxy /demo/book] Error:", err);
    return NextResponse.json(
      { detail: "Proxy request failed. Please try again." },
      { status: 500 }
    );
  }
}
