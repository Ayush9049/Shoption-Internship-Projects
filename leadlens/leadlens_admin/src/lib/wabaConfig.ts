'use client';

import { getStoredToken } from './api';

export interface WabaAccount {
  id: string;
  name: string;
  wabaId: string;
  accessToken: string;
  phoneNumberId?: string;
  appId?: string;
  apiVersion?: string;
  callbackUrl?: string;
  verifyToken?: string;
  isDefault?: boolean;
  isActive?: boolean;
  verifiedName?: string;
  displayPhoneNumber?: string;
  qualityRating?: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY_ACCOUNTS = 'leadlens_waba_accounts';
const STORAGE_KEY_ACTIVE_ID = 'leadlens_active_waba_id';
export const WABA_ACCOUNT_CHANGE_EVENT = 'leadlens_waba_account_changed';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:8000';

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? getStoredToken() : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function getWabaAccounts(): WabaAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACCOUNTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Failed to parse WABA accounts from localStorage', e);
    return [];
  }
}

export function getActiveWabaAccountId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
}

export function getActiveWabaAccount(): WabaAccount | null {
  const accounts = getWabaAccounts();
  if (accounts.length === 0) return null;

  const activeId = getActiveWabaAccountId();
  if (activeId) {
    const found = accounts.find((a) => a.id === activeId);
    if (found) return found;
  }

  // Fallback to active flag, marked default or first account
  const activeAcc = accounts.find((a) => a.isActive) || accounts.find((a) => a.isDefault) || accounts[0];
  return activeAcc || null;
}

export function saveWabaAccount(
  data: Omit<WabaAccount, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): WabaAccount {
  if (typeof window === 'undefined') {
    throw new Error('Cannot save WABA account on the server');
  }

  const accounts = getWabaAccounts();
  const now = new Date().toISOString();

  let savedAccount: WabaAccount;

  if (data.id) {
    // Update existing
    const index = accounts.findIndex((a) => a.id === data.id);
    if (index !== -1) {
      savedAccount = {
        ...accounts[index],
        ...data,
        id: data.id,
        updatedAt: now,
      };
      accounts[index] = savedAccount;
    } else {
      savedAccount = {
        ...data,
        id: data.id,
        createdAt: now,
        updatedAt: now,
      };
      accounts.push(savedAccount);
    }
  } else {
    // Create new
    savedAccount = {
      ...data,
      id: `waba_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    };
    // If first account or marked default, set as active
    if (accounts.length === 0 || data.isDefault) {
      accounts.forEach((a) => (a.isDefault = false));
      savedAccount.isDefault = true;
    }
    accounts.push(savedAccount);
  }

  localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(accounts));

  // If active account not set or this is marked default, make active
  const currentActiveId = getActiveWabaAccountId();
  if (!currentActiveId || savedAccount.isDefault) {
    setActiveWabaAccount(savedAccount.id);
  } else {
    dispatchWabaAccountChange();
  }

  return savedAccount;
}

export function setActiveWabaAccount(id: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY_ACTIVE_ID, id);
  dispatchWabaAccountChange();
}

export function deleteWabaAccount(id: string): void {
  if (typeof window === 'undefined') return;
  let accounts = getWabaAccounts();
  accounts = accounts.filter((a) => a.id !== id);
  localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(accounts));

  const currentActiveId = getActiveWabaAccountId();
  if (currentActiveId === id) {
    if (accounts.length > 0) {
      setActiveWabaAccount(accounts[0].id);
    } else {
      localStorage.removeItem(STORAGE_KEY_ACTIVE_ID);
      dispatchWabaAccountChange();
    }
  } else {
    dispatchWabaAccountChange();
  }
}

export function dispatchWabaAccountChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(WABA_ACCOUNT_CHANGE_EVENT));
}

export function getWabaHeaders(accountOverride?: WabaAccount | null): Record<string, string> {
  const account = accountOverride !== undefined ? accountOverride : getActiveWabaAccount();
  if (!account) return {};

  const headers: Record<string, string> = {};
  if (account.wabaId) headers['x-meta-waba-id'] = account.wabaId.trim();
  if (account.accessToken) headers['x-meta-access-token'] = account.accessToken.trim();
  if (account.phoneNumberId) headers['x-meta-phone-number-id'] = account.phoneNumberId.trim();
  if (account.apiVersion) headers['x-meta-api-version'] = account.apiVersion.trim();
  if (account.appId) headers['x-meta-app-id'] = account.appId.trim();
  if (account.callbackUrl) headers['x-meta-callback-url'] = account.callbackUrl.trim();
  if (account.verifyToken) headers['x-meta-verify-token'] = account.verifyToken.trim();

  return headers;
}

// ---------------------------------------------------------------------------
// SERVER-SYNCHRONIZATION (ACROSS COMPUTERS & USERS)
// ---------------------------------------------------------------------------

/**
 * Synchronizes WABA accounts from the backend database into the local browser session.
 * Automatically migrates existing local accounts to the server if none exist remotely yet.
 */
export async function syncWabaAccountsFromServer(): Promise<WabaAccount[]> {
  if (typeof window === 'undefined') return [];
  const headers = getAuthHeaders();
  if (!headers.Authorization) return getWabaAccounts();

  try {
    const res = await fetch(`${API_BASE_URL}/api/whatsapp/accounts`, {
      headers,
      cache: 'no-store',
    });

    if (res.ok) {
      const serverAccounts = await res.json();
      const localAccounts = getWabaAccounts();

      // AUTO-MIGRATION: If backend has 0 accounts but this computer has accounts in localStorage,
      // upload them to the backend database so other computers can see them!
      if (Array.isArray(serverAccounts) && serverAccounts.length === 0 && localAccounts.length > 0) {
        for (const localAcc of localAccounts) {
          try {
            await fetch(`${API_BASE_URL}/api/whatsapp/accounts`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...headers,
              },
              body: JSON.stringify(localAcc),
            });
          } catch (migErr) {
            console.warn('[WABA Sync] Auto-migration error:', migErr);
          }
        }

        // Re-fetch after auto-migration
        const reRes = await fetch(`${API_BASE_URL}/api/whatsapp/accounts`, {
          headers,
          cache: 'no-store',
        });
        if (reRes.ok) {
          const reData = await reRes.json();
          if (Array.isArray(reData) && reData.length > 0) {
            return processAndStoreServerAccounts(reData);
          }
        }
      }

      if (Array.isArray(serverAccounts) && serverAccounts.length > 0) {
        return processAndStoreServerAccounts(serverAccounts);
      }
    }
  } catch (err) {
    console.error('[WABA Sync] Failed to sync accounts from server:', err);
  }

  return getWabaAccounts();
}

function processAndStoreServerAccounts(serverAccounts: any[]): WabaAccount[] {
  const normalized: WabaAccount[] = serverAccounts.map((a: any) => ({
    id: String(a.id),
    name: a.name || 'WhatsApp Account',
    wabaId: a.wabaId || a.waba_id || '',
    accessToken: a.accessToken || a.access_token || '',
    phoneNumberId: a.phoneNumberId || a.phone_number_id || undefined,
    appId: a.appId || a.app_id || undefined,
    apiVersion: a.apiVersion || a.api_version || 'v21.0',
    isDefault: Boolean(a.isDefault ?? a.is_default),
    isActive: Boolean(a.isActive ?? a.is_active),
    verifiedName: a.verifiedName || a.verified_name || undefined,
    displayPhoneNumber: a.displayPhoneNumber || a.display_phone_number || undefined,
    qualityRating: a.qualityRating || a.quality_rating || undefined,
    createdAt: a.createdAt || a.created_at || new Date().toISOString(),
    updatedAt: a.updatedAt || a.updated_at || new Date().toISOString(),
  }));

  localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(normalized));

  const activeOnServer = normalized.find((a) => a.isActive);
  const defaultOnServer = normalized.find((a) => a.isDefault);
  const currentActiveId = getActiveWabaAccountId();
  const stillValid = normalized.some((a) => a.id === currentActiveId);

  if (activeOnServer) {
    localStorage.setItem(STORAGE_KEY_ACTIVE_ID, activeOnServer.id);
  } else if (!stillValid && defaultOnServer) {
    localStorage.setItem(STORAGE_KEY_ACTIVE_ID, defaultOnServer.id);
  } else if (!stillValid && normalized.length > 0) {
    localStorage.setItem(STORAGE_KEY_ACTIVE_ID, normalized[0].id);
  }

  dispatchWabaAccountChange();
  return normalized;
}

export async function saveWabaAccountRemote(
  data: Omit<WabaAccount, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<WabaAccount> {
  // Save locally first
  const localSaved = saveWabaAccount(data);

  const headers = getAuthHeaders();
  if (headers.Authorization) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/whatsapp/accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify(localSaved),
      });
      if (res.ok) {
        const serverAcc = await res.json();
        const updatedAccounts = getWabaAccounts().map((a) =>
          a.id === localSaved.id ? { ...a, ...serverAcc, id: String(serverAcc.id || a.id) } : a
        );
        localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(updatedAccounts));
        dispatchWabaAccountChange();
        return serverAcc;
      }
    } catch (err) {
      console.error('[WABA Sync] Remote save error:', err);
    }
  }

  return localSaved;
}

export async function setActiveWabaAccountRemote(id: string): Promise<void> {
  setActiveWabaAccount(id);
  const headers = getAuthHeaders();
  if (headers.Authorization) {
    try {
      await fetch(`${API_BASE_URL}/api/whatsapp/accounts/${id}/active`, {
        method: 'PUT',
        headers,
      });
    } catch (err) {
      console.error('[WABA Sync] Remote set active error:', err);
    }
  }
}

export async function deleteWabaAccountRemote(id: string): Promise<void> {
  deleteWabaAccount(id);
  const headers = getAuthHeaders();
  if (headers.Authorization) {
    try {
      await fetch(`${API_BASE_URL}/api/whatsapp/accounts/${id}`, {
        method: 'DELETE',
        headers,
      });
    } catch (err) {
      console.error('[WABA Sync] Remote delete error:', err);
    }
  }
}
