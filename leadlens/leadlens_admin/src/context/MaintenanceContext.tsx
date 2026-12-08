"use client";

import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import { doc, onSnapshot, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { MaintenanceScreen } from "@/components/Maintenance/MaintenanceScreen";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface MaintenanceContextType {
  isMaintenance: boolean;
  message: string;
  isLoading: boolean;
  error: string | null;
  refreshStatus: () => Promise<void>;
}

const MaintenanceContext = createContext<MaintenanceContextType>({
  isMaintenance: false,
  message: "",
  isLoading: true,
  error: null,
  refreshStatus: async () => {},
});

const MAINTENANCE_COLLECTION = "maintenance";
const MAINTENANCE_DOC_ID = "mode";
const MAINTENANCE_PORTAL_FIELD = "Leadlens-Enterprise-Admin-Portal";

export function MaintenanceProvider({ children }: { children: React.ReactNode }) {
  const [isMaintenance, setIsMaintenance] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);

  // Track whether we have received at least one valid status snapshot
  const hasResolvedInitialStatusRef = useRef<boolean>(false);

  const applySnapshotData = useCallback((data: any) => {
    // If field exists, read its boolean value. If document or field does not exist, default to false.
    const active = Boolean(data?.[MAINTENANCE_PORTAL_FIELD]);
    setIsMaintenance(active);
    setMessage(typeof data?.message === "string" ? data.message : "");
    setError(null);
    hasResolvedInitialStatusRef.current = true;
  }, []);

  // Real-time listener on maintenance/mode
  useEffect(() => {
    if (!db) {
      console.warn("[Maintenance] Firestore instance is not available. Please verify Firebase environment variables.");
      // Fallback safely: if config is missing in dev, allow portal but log warning
      setIsLoading(false);
      return;
    }

    const docRef = doc(db, MAINTENANCE_COLLECTION, MAINTENANCE_DOC_ID);

    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        setIsLoading(false);
        setIsChecking(false);
        if (snapshot.exists()) {
          applySnapshotData(snapshot.data());
        } else {
          // Document does not exist: default to disabled
          setIsMaintenance(false);
          setMessage("");
          setError(null);
          hasResolvedInitialStatusRef.current = true;
        }
      },
      (err) => {
        console.error("[Maintenance] Real-time listener error:", err);
        setIsLoading(false);
        setIsChecking(false);
        // Fail-safe: do not assume maintenance is disabled on read failure
        setError("Unable to establish secure connection to maintenance status service.");
      }
    );

    return () => {
      unsubscribe();
    };
  }, [applySnapshotData]);

  // Manual refresh / retry function
  const refreshStatus = useCallback(async () => {
    if (!db) return;
    setIsChecking(true);
    try {
      const docRef = doc(db, MAINTENANCE_COLLECTION, MAINTENANCE_DOC_ID);
      const snap = await getDoc(docRef);
      setIsLoading(false);
      setIsChecking(false);
      if (snap.exists()) {
        applySnapshotData(snap.data());
      } else {
        setIsMaintenance(false);
        setMessage("");
        setError(null);
        hasResolvedInitialStatusRef.current = true;
      }
    } catch (err: any) {
      console.error("[Maintenance] Manual check error:", err);
      setIsLoading(false);
      setIsChecking(false);
      setError("Failed to verify status. Please check your internet connection.");
    }
  }, [applySnapshotData]);

  // 1. Initial Loading State: Prevent flash of regular interface
  if (isLoading) {
    return (
      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#030712] text-slate-300 font-sans">
        <div className="relative mb-4 flex items-center justify-center">
          <div className="h-10 w-10 border-2 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
          <div className="absolute h-5 w-5 bg-blue-500/10 rounded-full blur-sm" />
        </div>
        <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Verifying System Status...
        </span>
      </div>
    );
  }

  // 2. Fail-Safe Error State: If Firestore status cannot be established on initial load
  if (error && !hasResolvedInitialStatusRef.current) {
    return (
      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#030712] p-6 text-center text-slate-300 font-sans">
        <div className="max-w-md w-full bg-[#080E1E] border border-slate-800 p-8 rounded-3xl shadow-2xl space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-white">System Status Unavailable</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              We are unable to verify the operational status of the portal. Access is paused as a precaution.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshStatus}
            disabled={isChecking}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? "animate-spin" : ""}`} />
            <span>{isChecking ? "Reconnecting..." : "Retry Connection"}</span>
          </button>
        </div>
      </div>
    );
  }

  // 3. Maintenance Mode Active: Replace application content entirely
  if (isMaintenance) {
    return (
      <MaintenanceScreen
        message={message}
        onRefresh={refreshStatus}
        isChecking={isChecking}
      />
    );
  }

  // 4. Normal Operation: Provide context and render normal application interface
  return (
    <MaintenanceContext.Provider
      value={{
        isMaintenance,
        message,
        isLoading,
        error,
        refreshStatus,
      }}
    >
      {children}
    </MaintenanceContext.Provider>
  );
}

export function useMaintenance() {
  const context = useContext(MaintenanceContext);
  if (!context) {
    throw new Error("useMaintenance must be used within a MaintenanceProvider");
  }
  return context;
}
