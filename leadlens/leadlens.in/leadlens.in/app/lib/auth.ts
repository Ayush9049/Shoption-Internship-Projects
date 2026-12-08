"use client";

import { UserAccount, saveStoredUser, setRegistrationCompleted } from "./user";
import { resetCartStorage } from "./cart";

export const LEADLENS_AUTH_TOKEN_KEY = "leadlens_auth_token";
export const LEADLENS_AUTH_EVENT = "leadlens_auth_updated";

export interface DecodedAuthPayload {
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

/**
 * Retrieves the current JWT auth token from localStorage, sessionStorage, or document cookies
 */
export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const local = localStorage.getItem(LEADLENS_AUTH_TOKEN_KEY);
    if (local && local.trim()) return local.trim();

    const session = sessionStorage.getItem(LEADLENS_AUTH_TOKEN_KEY);
    if (session && session.trim()) return session.trim();

    // Check cookie fallback if accessible
    const match = document.cookie.match(
      new RegExp("(^|; )" + LEADLENS_AUTH_TOKEN_KEY + "=([^;]+)")
    );
    if (match && match[2]) {
      return decodeURIComponent(match[2]);
    }
  } catch (err) {
    console.error("Error reading auth token:", err);
  }

  return null;
}

/**
 * Stores the JWT token in browser storage and notifies active tabs/components
 */
export function setAuthToken(token: string): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(LEADLENS_AUTH_TOKEN_KEY, token);
    sessionStorage.setItem(LEADLENS_AUTH_TOKEN_KEY, token);
    setRegistrationCompleted(true);
    window.dispatchEvent(new Event(LEADLENS_AUTH_EVENT));
  } catch (err) {
    console.error("Error storing auth token:", err);
  }
}

/**
 * Removes the JWT token from browser storage and clears all user/session data
 */
export function clearAuthToken(): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.removeItem(LEADLENS_AUTH_TOKEN_KEY);
    sessionStorage.removeItem(LEADLENS_AUTH_TOKEN_KEY);
    localStorage.removeItem("leadlens_user_account");
    sessionStorage.removeItem("leadlens_user_account");
    localStorage.removeItem("leadlens_registration_completed");
    sessionStorage.removeItem("leadlens_registration_completed");
    localStorage.removeItem("leadlens_cart");
    localStorage.removeItem("leadlens_cart_whatsapp");
    localStorage.removeItem("leadlens_cart_state");
    localStorage.removeItem("leadlens_billing_details");
    resetCartStorage();
    document.cookie = `${LEADLENS_AUTH_TOKEN_KEY}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    window.dispatchEvent(new Event(LEADLENS_AUTH_EVENT));
    window.dispatchEvent(new Event("leadlens_user_updated"));
    window.dispatchEvent(new Event("leadlens_cart_updated"));
  } catch (err) {
    console.error("Error clearing auth token:", err);
  }
}

/**
 * Decodes a JWT payload safely in the browser without verifying the cryptographic signature
 */
export function decodeClientJWT(token: string): DecodedAuthPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4) {
      base64 += "=";
    }
    const jsonStr = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

/**
 * Verifies whether the provided or current token is expired
 */
export function isTokenExpired(token?: string | null): boolean {
  const t = token ?? getAuthToken();
  if (!t) return true;

  const payload = decodeClientJWT(t);
  if (!payload || !payload.exp) return false;

  const now = Math.floor(Date.now() / 1000);
  return payload.exp < now;
}

/**
 * Authenticated fetch helper: automatically injects `Authorization: Bearer <token>`
 */
export async function fetchWithAuth(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(url, {
    ...options,
    headers,
  });
}

/**
 * Signs out the current user session by clearing local tokens and calling the server logout endpoint
 */
export async function logoutUser(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.warn("Failed to contact logout endpoint:", err);
  } finally {
    clearAuthToken();
  }
}
