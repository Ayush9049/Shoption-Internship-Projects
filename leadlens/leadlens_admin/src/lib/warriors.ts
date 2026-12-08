import { useState, useEffect } from 'react';

export const ERP_BASE_URL =
  process.env.NEXT_PUBLIC_ERP_BASE_URL ||
  process.env.ERP_BASE_URL ||
  '';

export interface Warrior {
  name: string;       // email — used as the ID when assigning leads
  full_name: string;  // display name — shown in the UI and used for search
}

export async function fetchWarriors(): Promise<Warrior[]> {
  const response = await fetch(`/api/warriors`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Warriors API error: ${response.status}`);
  }

  const json = await response.json();
  const raw: { name: string; full_name: string }[] = json?.message?.data ?? [];
  return raw
    .filter((w) => w.name && w.full_name)
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}

/** React hook — fetches warriors once on mount */
export function useWarriors() {
  const [warriors, setWarriors] = useState<Warrior[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWarriors()
      .then(setWarriors)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return { warriors, loading, error };
}

export interface WarriorGroupMember {
  warrior_email: string;
  warrior_full_name: string;
}

export interface WarriorGroup {
  group_name: string;
  description: string | null;
  created_by?: string;
  warriors: WarriorGroupMember[];
}

export async function fetchWarriorGroups(): Promise<WarriorGroup[]> {
  const apiKey = typeof window !== 'undefined' ? localStorage.getItem('user_api_key') : null;
  const apiSecret = typeof window !== 'undefined' ? localStorage.getItem('user_api_secret') : null;

  const response = await fetch(`/api/warrior-groups`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-User-API-Key': apiKey || '',
      'X-User-API-Secret': apiSecret || '',
    },
  });

  if (!response.ok) {
    throw new Error(`Warrior Groups API error: ${response.status}`);
  }

  const json = await response.json();
  return json?.message?.data ?? [];
}

export async function createWarriorGroup(
  group_name: string,
  description: string,
  warriors: WarriorGroupMember[]
): Promise<any> {
  const apiKey = typeof window !== 'undefined' ? localStorage.getItem('user_api_key') : null;
  const apiSecret = typeof window !== 'undefined' ? localStorage.getItem('user_api_secret') : null;

  const response = await fetch(`/api/warrior-groups`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-API-Key': apiKey || '',
      'X-User-API-Secret': apiSecret || '',
    },
    body: JSON.stringify({
      group_name,
      description,
      warriors,
    }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson?.detail || `Failed to create group: ${response.status}`);
  }

  return response.json();
}

export async function deleteWarriorGroup(group_name: string): Promise<any> {
  const apiKey = typeof window !== 'undefined' ? localStorage.getItem('user_api_key') : null;
  const apiSecret = typeof window !== 'undefined' ? localStorage.getItem('user_api_secret') : null;

  const response = await fetch(`/api/warrior-groups/delete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-API-Key': apiKey || '',
      'X-User-API-Secret': apiSecret || '',
    },
    body: JSON.stringify({ group_name }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson?.detail || `Failed to delete group: ${response.status}`);
  }

  return response.json();
}

