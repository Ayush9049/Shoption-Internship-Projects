'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import Image from 'next/image';
import { doc, onSnapshot, getDoc, DocumentSnapshot, FirestoreError } from 'firebase/firestore';
import { db, MAINTENANCE_CONFIG, isFirebaseConfigured } from '@/lib/firebase';
import { MaintenanceContextValue, MaintenanceDocData } from '@/types/maintenance';
import { MaintenancePage } from './MaintenancePage';
import { AlertTriangle, RefreshCw, Shield } from 'lucide-react';

const MaintenanceContext = createContext<MaintenanceContextValue | null>(null);

export const useMaintenance = () => {
  const context = useContext(MaintenanceContext);
  if (!context) {
    throw new Error('useMaintenance must be used within a MaintenanceGuard');
  }
  return context;
};

interface MaintenanceGuardProps {
  children: React.ReactNode;
}

export const MaintenanceGuard: React.FC<MaintenanceGuardProps> = ({ children }) => {
  const [isMaintenance, setIsMaintenance] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  // Manual re-check / retry function
  const checkStatusOnce = useCallback(async () => {
    if (!db || !isFirebaseConfigured) {
      setIsMaintenance(false);
      setMessage(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    try {
      setError(null);
      const docRef = doc(db, MAINTENANCE_CONFIG.COLLECTION, MAINTENANCE_CONFIG.DOCUMENT);
      const snapshot = await getDoc(docRef);

      if (snapshot.exists()) {
        const data = snapshot.data() as MaintenanceDocData;
        const maintenanceFlag = Boolean(data[MAINTENANCE_CONFIG.FIELD_KEY]);
        setIsMaintenance(maintenanceFlag);
        setMessage(typeof data.message === 'string' ? data.message : null);
      } else {
        // Document does not exist: default to disabled
        setIsMaintenance(false);
        setMessage(null);
      }
      setLastChecked(new Date());
      setIsLoading(false);
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to connect to Firebase Firestore';
      console.error('[MaintenanceGuard] Manual check failed:', errorMessage);
      setError(errorMessage);
      setIsLoading(false);
    }
  }, []);

  // Real-time Firestore subscription
  useEffect(() => {
    if (!db || !isFirebaseConfigured) {
      return;
    }

    let isMounted = true;
    const docRef = doc(db, MAINTENANCE_CONFIG.COLLECTION, MAINTENANCE_CONFIG.DOCUMENT);

    // Set up onSnapshot real-time listener
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot: DocumentSnapshot) => {
        if (!isMounted) return;

        if (snapshot.exists()) {
          const data = snapshot.data() as MaintenanceDocData;
          const maintenanceFlag = Boolean(data[MAINTENANCE_CONFIG.FIELD_KEY]);

          setIsMaintenance(maintenanceFlag);
          setMessage(typeof data.message === 'string' ? data.message : null);
        } else {
          // Document does not exist: default to disabled per specification
          setIsMaintenance(false);
          setMessage(null);
        }

        setError(null);
        setIsLoading(false);
        setLastChecked(new Date());
      },
      (snapshotError: FirestoreError) => {
        if (!isMounted) return;

        console.error('[MaintenanceGuard] Real-time listener error:', snapshotError);

        // Security best practice: Fail safely rather than assuming maintenance is off
        setError(snapshotError.message || 'Unable to determine portal maintenance status');
        setIsLoading(false);
      }
    );

    // Clean up listener on unmount to prevent memory leaks
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const contextValue = useMemo<MaintenanceContextValue>(
    () => ({
      isMaintenance,
      isLoading,
      error,
      message,
      lastChecked,
      refreshStatus: checkStatusOnce,
    }),
    [isMaintenance, isLoading, error, message, lastChecked, checkStatusOnce]
  );

  // 1. Initial Loading State: Prevent flash of regular interface
  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-[#030712] flex flex-col items-center justify-center p-4 select-none">
        <div className="flex flex-col items-center space-y-6 max-w-sm text-center">
          <div className="relative">
            <Image
              src="/leadlens_logo.svg"
              alt="LeadLens Logo"
              width={160}
              height={44}
              priority
              className="h-9 w-auto object-contain opacity-90 animate-pulse"
            />
          </div>

          <div className="flex items-center space-x-3 px-4 py-2 rounded-full bg-[#0B121E] border border-slate-800 text-xs text-slate-300 shadow-lg">
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
            <span>Verifying portal status...</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. Controlled Error / Safe Fallback State: Fail-safe mode
  if (error && !isMaintenance) {
    return (
      <div className="min-h-screen w-full bg-[#030712] text-slate-100 flex flex-col items-center justify-center p-6 select-none">
        <div className="w-full max-w-md p-8 rounded-2xl bg-[#0B121E] border border-slate-800 text-center shadow-2xl backdrop-blur-xl">
          <div className="w-14 h-14 mx-auto mb-6 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7 text-amber-400" />
          </div>

          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-800/80 text-slate-300 text-[11px] font-medium mb-3">
            <Shield className="w-3 h-3 text-cyan-400" />
            <span>Portal Integrity Guard</span>
          </div>

          <h2 className="text-xl font-bold text-slate-100 mb-2">
            Verification In Progress
          </h2>

          <p className="text-slate-400 text-xs sm:text-sm leading-relaxed mb-6">
            Unable to verify system status with LeadLens cloud services.
            Access is held temporarily to ensure administrative security.
          </p>

          <button
            type="button"
            onClick={checkStatusOnce}
            className="w-full inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-lg shadow-cyan-600/20 transition-all cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  // 3. Maintenance Mode Active: Render dedicated maintenance page
  if (isMaintenance) {
    return (
      <MaintenanceContext.Provider value={contextValue}>
        <MaintenancePage customMessage={message} onRefresh={checkStatusOnce} />
      </MaintenanceContext.Provider>
    );
  }

  // 4. Regular Application Mode: Render normal interface
  return (
    <MaintenanceContext.Provider value={contextValue}>
      {children}
    </MaintenanceContext.Provider>
  );
};
