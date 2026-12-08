"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { FullSessionResponse, PermissionScope, NextStep, SessionOrganizationSubscription } from "@/types/api";
import { getSession, getStoredToken, dispatchApiError, API_ERROR_EVENT, ApiErrorEventDetail, clearStoredToken } from "@/lib/api";
import { createPermissionChecker, PermissionChecker } from "@/lib/guards";
import { useRouter, usePathname } from "next/navigation";

interface ToastNotification {
  id: string;
  type: "info" | "warning" | "error" | "success";
  message: string;
}

interface SessionContextType extends PermissionChecker {
  session: FullSessionResponse | null;
  loading: boolean;
  error: string | null;
  refetchSession: () => Promise<FullSessionResponse | null>;
  toasts: ToastNotification[];
  dismissToast: (id: string) => void;
  addToast: (message: string, type?: ToastNotification["type"]) => void;
  subscription: SessionOrganizationSubscription | null;
}

const SessionContext = createContext<SessionContextType | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<FullSessionResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const lastFocusFetchRef = useRef<number>(0);

  const router = useRouter();
  const pathname = usePathname();

  const addToast = useCallback((message: string, type: ToastNotification["type"] = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchSession = useCallback(async (): Promise<FullSessionResponse | null> => {
    // If user is currently in initial setup (setup_token present without access_token), skip fetching admin session
    if (typeof window !== "undefined") {
      const setupToken =
        sessionStorage.getItem("leadlens_setup_token") ||
        localStorage.getItem("leadlens_setup_token");
      if (setupToken) {
        setSession(null);
        setLoading(false);
        return null;
      }
    }

    const token = getStoredToken();
    if (!token) {
      setSession(null);
      setLoading(false);
      return null;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await getSession();
      setSession(data);
      if (typeof window !== "undefined") {
        if (data?.organization?.name) {
          localStorage.setItem("tenant_org_name", data.organization.name);
        }
        if (data?.organization?.org_code) {
          localStorage.setItem("tenant_subdomain", data.organization.org_code);
        }
        if (data?.organization?.timezone) {
          localStorage.setItem("tenant_timezone", data.organization.timezone);
        }
        if (data?.user?.full_name) {
          localStorage.setItem("user_full_name", data.user.full_name);
        }
        if (data?.user?.email) {
          localStorage.setItem("user_email", data.user.email);
        }
      }
      return data;
    } catch (err: any) {
      setError(err.message || "Failed to load session");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // Refetch on window focus throttled to once per 60 s
  useEffect(() => {
    const handleFocus = () => {
      const now = Date.now();
      if (now - lastFocusFetchRef.current >= 60000) {
        lastFocusFetchRef.current = now;
        fetchSession();
      }
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchSession]);

  // Global API Error handling listener
  useEffect(() => {
    const handleApiError = (event: Event) => {
      const customEvent = event as CustomEvent<ApiErrorEventDetail>;
      const { code, message } = customEvent.detail;

      if (code === "TOKEN_EXPIRED" || code === "INVALID_TOKEN" || code === "UNAUTHORIZED" || customEvent.detail.status === 401) {
        clearStoredToken();
        setSession(null);

        // Do not redirect if user is already on auth or initial setup pages
        const isAuthOrSetupPage =
          pathname === "/change-password" ||
          pathname === "/login" ||
          pathname === "/verify-otp" ||
          pathname === "/onboarding";

        if (isAuthOrSetupPage) {
          return;
        }

        addToast("Session expired. Please log in again.", "error");
        router.push(`/login?returnUrl=${encodeURIComponent(pathname || "/")}`);
      } else if (code === "USER_DEACTIVATED") {
        clearStoredToken();
        setSession(null);
        addToast(message || "Your user account has been deactivated. You do not have access to LeadLens.", "error");
        router.push("/login");
      } else if (code === "PASSWORD_CHANGE_REQUIRED") {
        router.push("/change-password");
      } else if (code === "SUBSCRIPTION_INACTIVE") {
        fetchSession();
        addToast("Subscription inactive or expired.", "warning");
      } else if (code === "FEATURE_NOT_IN_PLAN") {
        addToast("This feature isn't included in your plan.", "warning");
      } else if (code === "PERMISSION_DENIED") {
        addToast("You don't have permission to perform this action.", "error");
      }
    };

    window.addEventListener(API_ERROR_EVENT, handleApiError);
    return () => window.removeEventListener(API_ERROR_EVENT, handleApiError);
  }, [pathname, router, fetchSession, addToast]);

  const checker = createPermissionChecker(session);

  const value: SessionContextType = {
    ...checker,
    session,
    loading,
    error,
    refetchSession: fetchSession,
    toasts,
    dismissToast,
    addToast,
    subscription: session?.organization?.subscription || null,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextType {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return context;
}
