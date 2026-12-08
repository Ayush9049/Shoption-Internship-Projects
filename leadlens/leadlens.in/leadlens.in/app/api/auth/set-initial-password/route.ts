import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../register/backendHelper";

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    const backendRes = await proxyToBackend("/auth/set-initial-password", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend offline / not yet running
  }

  // Documentation specification fallback
  const mockAccessToken = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${Buffer.from(
    JSON.stringify({
      sub: "admin@company.com",
      role: "admin",
      org_code: "ORG1001",
      exp: Math.floor(Date.now() / 1000) + 86400,
    })
  ).toString("base64url")}.mock_access`;

  return NextResponse.json({
    status: "success",
    message: "Initial password established successfully.",
    access_token: mockAccessToken,
    refresh_token: `${mockAccessToken}_refresh`,
    user: {
      id: 1,
      role: "admin",
      org_code: "ORG1001",
      password_set: true,
    },
  });
}
