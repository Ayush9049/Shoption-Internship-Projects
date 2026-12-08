import { NextRequest, NextResponse } from "next/server";
import { verifyJWT } from "@/app/lib/jwt";

export async function GET(req: NextRequest) {
  try {
    // 1. Check Authorization Bearer header
    const authHeader = req.headers.get("authorization");
    let token: string | null = null;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }

    // 2. Fall back to leadlens_auth_token cookie
    if (!token) {
      token = req.cookies.get("leadlens_auth_token")?.value || null;
    }

    if (!token) {
      return NextResponse.json(
        { authenticated: false, message: "No authentication token provided" },
        { status: 401 }
      );
    }

    // 3. Cryptographically verify signature and expiry
    const verification = verifyJWT(token);
    if (!verification.valid || !verification.payload) {
      return NextResponse.json(
        { authenticated: false, message: verification.error || "Invalid or expired token" },
        { status: 401 }
      );
    }

    const payload = verification.payload;

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: payload.sub,
          email: payload.email,
          fullName: payload.fullName,
          role: payload.role,
          organization: {
            id: payload.orgId,
            name: payload.orgName,
          },
        },
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("[Auth Me Error]", err);
    return NextResponse.json(
      { authenticated: false, message: err.message || "Failed to verify session" },
      { status: 500 }
    );
  }
}
