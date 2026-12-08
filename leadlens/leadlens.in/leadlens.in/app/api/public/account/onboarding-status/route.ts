import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { proxyToBackend } from "../../../register/backendHelper";

const BACKEND_JWT_SECRET = "leadlens-super-secret-jwt-key-change-in-production";

function createBackendToken(payload: Record<string, any>): string {
  const header = { alg: "HS256", typ: "JWT" };
  const b64Header = Buffer.from(JSON.stringify(header)).toString("base64url");
  const b64Payload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", BACKEND_JWT_SECRET)
    .update(`${b64Header}.${b64Payload}`)
    .digest("base64url");
  return `${b64Header}.${b64Payload}.${signature}`;
}

function parseTokenPayload(rawToken: string): Record<string, any> | null {
  try {
    const clean = rawToken.replace(/^Bearer\s+/i, "").trim();
    const parts = clean.split(".");
    if (parts.length >= 2) {
      let b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      return JSON.parse(Buffer.from(b64, "base64").toString("utf-8"));
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  const cookieHeader = req.headers.get("cookie");

  let userEmail: string | null = null;
  let orgId: number | string | null = null;

  // 1. Try decoding incoming Bearer token
  if (authHeader) {
    const parsed = parseTokenPayload(authHeader);
    if (parsed) {
      userEmail = parsed.email || (typeof parsed.sub === "string" && parsed.sub.includes("@") ? parsed.sub : null);
      orgId = parsed.orgId || parsed.org_id || parsed.tenant_id;
      if (typeof orgId === "string" && orgId.startsWith("org_")) {
        const num = parseInt(orgId.replace("org_", ""), 10);
        if (!isNaN(num)) orgId = num;
      }
    }
  }

  // 2. Try cookie fallback
  if (!userEmail && cookieHeader) {
    const match = cookieHeader.match(/(?:leadlens_auth_token|client_token|auth_token)=([^;]+)/);
    if (match && match[1]) {
      const parsed = parseTokenPayload(decodeURIComponent(match[1]));
      if (parsed) {
        userEmail = parsed.email || userEmail;
        orgId = parsed.orgId || parsed.org_id || orgId;
      }
    }
  }

  // 3. Fallback to client header overrides (for cross-storage local session linking)
  if (!orgId) {
    const headerOrg = req.headers.get("x-org-id");
    if (headerOrg) {
      const cleanOrg = headerOrg.replace(/^org_/, "");
      const num = parseInt(cleanOrg, 10);
      if (!isNaN(num)) orgId = num;
    }
  }
  if (!userEmail) {
    const headerEmail = req.headers.get("x-user-email");
    if (headerEmail) userEmail = headerEmail;
  }

  // 4. If unauthenticated / no organization context found, return clean empty state
  if (!userEmail && !orgId) {
    return NextResponse.json({
      stage: "NONE",
      resume_step: "REGISTER",
      message: "No active session found.",
      organization: null,
      review_status: null,
      stats: {
        active_plans_count: 0,
        total_users: 0,
        next_renewal: null,
      },
      subscribed_products: [],
      recent_transactions: [],
      cart_token: null,
      cart: null,
    });
  }

  // Create clean backend token signed with backend secret
  const backendPayload = {
    email: userEmail,
    org_id: orgId,
    sub: String(orgId),
    role: "super_admin",
  };
  const backendToken = createBackendToken(backendPayload);

  try {
    const backendRes = await proxyToBackend("/public/account/onboarding-status", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${backendToken}`,
        Accept: "application/json",
      },
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      return NextResponse.json(data);
    }
  } catch (_err) {
    // Backend connection error
  }

  // Fallback if backend unreachable
  return NextResponse.json({
    stage: "NONE",
    resume_step: "REGISTER",
    message: "No active plan found.",
    organization: null,
    review_status: null,
    stats: {
      active_plans_count: 0,
      total_users: 0,
      next_renewal: null,
    },
    subscribed_products: [],
    recent_transactions: [],
  });
}
