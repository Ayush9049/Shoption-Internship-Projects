"use client";

import { useState, useEffect, useCallback } from "react";

export interface BillingDetails {
  billingName: string;
  gstin: string;
  billingEmail: string;
  billingPhone: string;
  billingAddress: string;
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  organization: {
    id: string;
    name: string;
    gstin?: string;
    pan?: string;
    cin?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  billingProfile?: Partial<BillingDetails>;
}

export const USER_STORAGE_KEY = "leadlens_user";
export const BILLING_STORAGE_KEY = "leadlens_billing_profile";
export const REGISTRATION_COMPLETED_KEY = "leadlens_registration_completed";

/**
 * Checks whether the user has completed organization registration or has an active session.
 */
export function isUserRegistered(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const regFlag = localStorage.getItem(REGISTRATION_COMPLETED_KEY);
    if (regFlag === "true") return true;
    const sessionFlag = sessionStorage.getItem(REGISTRATION_COMPLETED_KEY);
    if (sessionFlag === "true") return true;
    const authToken =
      localStorage.getItem("leadlens_auth_token") ||
      sessionStorage.getItem("leadlens_auth_token");
    if (authToken && authToken.trim().length > 0) return true;
    const userStored =
      localStorage.getItem(USER_STORAGE_KEY) ||
      sessionStorage.getItem(USER_STORAGE_KEY);
    if (userStored && userStored.trim().length > 0) return true;
  } catch (err) {
    console.error("Error reading registration status:", err);
  }
  return false;
}

/**
 * Sets or clears registration status and dispatches update event
 */
export function setRegistrationCompleted(completed: boolean = true): void {
  if (typeof window === "undefined") return;
  try {
    if (completed) {
      localStorage.setItem(REGISTRATION_COMPLETED_KEY, "true");
      sessionStorage.setItem(REGISTRATION_COMPLETED_KEY, "true");
    } else {
      localStorage.removeItem(REGISTRATION_COMPLETED_KEY);
      sessionStorage.removeItem(REGISTRATION_COMPLETED_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem("leadlens_auth_token");
      sessionStorage.removeItem("leadlens_auth_token");
      localStorage.removeItem("leadlens_cart");
      localStorage.removeItem("leadlens_cart_whatsapp");
    }
    window.dispatchEvent(new Event("leadlens_user_updated"));
    window.dispatchEvent(new Event("leadlens_cart_updated"));
  } catch (err) {
    console.error("Error setting registration status:", err);
  }
}

/**
 * Default mock logged-in user representing the active organization session.
 * Used for development / staging until the backend auth & user database is connected.
 */
export const DEFAULT_LOGGED_IN_USER: UserAccount = {
  id: "usr_leadlens_01",
  fullName: "Rahul Sharma",
  email: "billing@acme.com",
  phone: "98765 43210",
  role: "Workspace Owner",
  organization: {
    id: "org_acme_01",
    name: "Acme Technologies Pvt. Ltd.",
    gstin: "27AABCA1234Z1Z5",
    pan: "AABCA1234Z",
    address: "Wing A, Sai Business Park, Kharadi",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411014",
  },
  billingProfile: {
    billingName: "Acme Technologies Pvt. Ltd.",
    gstin: "27AABCA1234Z1Z5",
    billingEmail: "billing@acme.com",
    billingPhone: "98765 43210",
    billingAddress:
      "Wing A, Sai Business Park, Kharadi, Pune, Maharashtra - 411014",
  },
};

/**
 * Retrieve the current logged-in user from storage or null if not logged in
 */
export function getStoredUser(): UserAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      localStorage.getItem(USER_STORAGE_KEY) ||
      sessionStorage.getItem(USER_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error("Error reading stored user:", err);
  }
  return null;
}

/**
 * Save user account to storage
 */
export function saveStoredUser(user: UserAccount): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    localStorage.setItem(REGISTRATION_COMPLETED_KEY, "true");
    sessionStorage.setItem(REGISTRATION_COMPLETED_KEY, "true");
    window.dispatchEvent(new Event("leadlens_user_updated"));
  } catch (err) {
    console.error("Error saving user to storage:", err);
  }
}

/**
 * Formats a single composite address string from address parts
 */
export function formatFullAddress(parts: {
  address?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
}): string {
  const line = [parts.addressLine1, parts.addressLine2, parts.address]
    .filter(Boolean)
    .join(", ");
  const locality = [parts.city, parts.state].filter(Boolean).join(", ");
  const pin = parts.pincode ? `- ${parts.pincode}` : "";

  return [line, locality, pin].filter(Boolean).join(" ").trim();
}

/**
 * Derives billing details from the logged in user's profile
 */
export function deriveBillingFromUser(user?: UserAccount | null): BillingDetails {
  if (!user) {
    return {
      billingName: "",
      gstin: "",
      billingEmail: "",
      billingPhone: "",
      billingAddress: "",
    };
  }

  const fullAddress =
    user.billingProfile?.billingAddress ||
    formatFullAddress({
      address: user.organization?.address,
      city: user.organization?.city,
      state: user.organization?.state,
      pincode: user.organization?.pincode,
    }) ||
    "";

  return {
    billingName:
      user.billingProfile?.billingName ||
      user.organization?.name ||
      user.fullName ||
      "",
    gstin:
      user.billingProfile?.gstin ||
      user.organization?.gstin ||
      "",
    billingEmail:
      user.billingProfile?.billingEmail ||
      user.email ||
      "",
    billingPhone:
      user.billingProfile?.billingPhone ||
      user.phone ||
      "",
    billingAddress: fullAddress,
  };
}

/**
 * React hook to access and manage the logged-in user's billing information.
 * Automatically autofills from the logged-in user and synchronizes updates.
 */
export function useBillingProfile() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [billingData, setBillingData] = useState<BillingDetails>({
    billingName: "",
    gstin: "",
    billingEmail: "",
    billingPhone: "",
    billingAddress: "",
  });
  const [isAutofilled, setIsAutofilled] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Initialize from storage on client mount
  useEffect(() => {
    try {
      const activeUser = getStoredUser();
      setUser(activeUser);

      // Check if custom billing profile has been saved previously
      const savedBillingRaw = localStorage.getItem(BILLING_STORAGE_KEY);
      if (savedBillingRaw) {
        const savedBilling: BillingDetails = JSON.parse(savedBillingRaw);
        setBillingData(savedBilling);
        setIsAutofilled(true);
      } else if (activeUser) {
        // Autofill directly from the user's organization profile
        const derived = deriveBillingFromUser(activeUser);
        setBillingData(derived);
        setIsAutofilled(true);
      }
    } catch (err) {
      console.error("Failed to load user billing profile:", err);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Update billing details in state and storage
  const updateBillingData = useCallback(
    (updater: Partial<BillingDetails> | ((prev: BillingDetails) => BillingDetails)) => {
      setBillingData((prev) => {
        const next =
          typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(BILLING_STORAGE_KEY, JSON.stringify(next));
          } catch (e) {
            console.error("Failed to cache billing details:", e);
          }
        }
        return next;
      });
    },
    []
  );

  // Reset to original logged-in account details
  const resetToAccountDefaults = useCallback(() => {
    const derived = deriveBillingFromUser(user);
    setBillingData(derived);
    setIsAutofilled(true);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(BILLING_STORAGE_KEY);
      } catch (e) {
        console.error("Failed to reset billing details:", e);
      }
    }
  }, [user]);

  return {
    user,
    billingData,
    setBillingData,
    updateBillingData,
    resetToAccountDefaults,
    isAutofilled,
    isLoaded,
  };
}
