'use client';

import { useCallback } from 'react';

export function useSession() {
  const addToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (typeof window !== 'undefined') {
      const event = new CustomEvent('leadlens_toast', { detail: { message, type } });
      window.dispatchEvent(event);
    }
  }, []);

  return {
    addToast,
    user: {
      name: 'Test Owner',
      role: 'Owner portal',
      email: 'owner@leadlens.com',
    },
  };
}
