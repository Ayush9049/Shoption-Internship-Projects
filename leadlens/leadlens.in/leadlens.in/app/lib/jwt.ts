import crypto from "crypto";

const JWT_SECRET =
  process.env.JWT_SECRET ||
  "leadlens-super-secret-jwt-key-change-in-production";

export interface JWTPayload {
  sub: string;
  email: string;
  fullName: string;
  role: string;
  orgId: string;
  orgName: string;
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
  [key: string]: any;
}

export type JWTSignInput = {
  sub: string;
  email: string;
  fullName: string;
  role: string;
  orgId: string;
  orgName: string;
  [key: string]: any;
};

function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  return Buffer.from(base64, "base64").toString("utf-8");
}

/**
 * Cryptographically signs a payload using HMAC-SHA256 compliant with RFC 7519
 */
export function signJWT(
  payloadData: JWTSignInput,
  expiresInSeconds: number = 7 * 24 * 60 * 60 // 7 days default
): string {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload: JWTPayload = {
    ...payloadData,
    iat: now,
    exp: now + expiresInSeconds,
    iss: "leadlens.in",
    aud: "leadlens-app",
  } as JWTPayload;

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const data = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(data)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${data}.${signature}`;
}

/**
 * Verifies JWT signature and expiry using constant-time comparison to prevent timing attacks
 */
export function verifyJWT(token: string): {
  valid: boolean;
  payload?: JWTPayload;
  error?: string;
} {
  try {
    if (!token || typeof token !== "string") {
      return { valid: false, error: "Token is required" };
    }

    const parts = token.split(".");
    if (parts.length !== 3) {
      return { valid: false, error: "Invalid token structure" };
    }

    const [encodedHeader, encodedPayload, signature] = parts;
    const data = `${encodedHeader}.${encodedPayload}`;

    const expectedSignature = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(data)
      .digest("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);

    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, error: "Invalid token signature" };
    }

    const payload: JWTPayload = JSON.parse(base64UrlDecode(encodedPayload));
    const now = Math.floor(Date.now() / 1000);

    if (payload.exp && payload.exp < now) {
      return { valid: false, error: "Token has expired" };
    }

    return { valid: true, payload };
  } catch (err: any) {
    return { valid: false, error: err.message || "Failed to verify token" };
  }
}

/**
 * Decodes JWT payload without verifying signature (used for client-side inspection)
 */
export function decodeJWT(token: string): JWTPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    return JSON.parse(base64UrlDecode(parts[1]));
  } catch {
    return null;
  }
}
