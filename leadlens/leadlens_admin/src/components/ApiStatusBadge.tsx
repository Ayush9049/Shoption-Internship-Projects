"use client";

import React, { useState, useEffect } from "react";
import { Server, CheckCircle2, AlertTriangle, RefreshCw, Settings, ExternalLink } from "lucide-react";

interface ApiStatusBadgeProps {
  apiUrl: string;
  onUrlChange: (newUrl: string) => void;
  mockMode: boolean;
  onMockModeToggle: (enabled: boolean) => void;
}

export const ApiStatusBadge: React.FC<ApiStatusBadgeProps> = ({
  apiUrl,
  onUrlChange,
  mockMode,
  onMockModeToggle,
}) => {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking");
  const [isEditing, setIsEditing] = useState(false);
  const [tempUrl, setTempUrl] = useState(apiUrl);

  const checkHealth = async () => {
    setStatus("checking");
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      
      // Ping the base host or auth endpoint
      const response = await fetch(apiUrl, {
        method: "OPTIONS",
        signal: controller.signal,
      }).catch(() => null);

      clearTimeout(timeoutId);
      
      if (response !== null) {
        setStatus("online");
      } else {
        // Try simple fetch mode
        const testRes = await fetch(apiUrl, { method: "HEAD", mode: "no-cors", signal: controller.signal }).catch(() => null);
        setStatus(testRes ? "online" : "offline");
      }
    } catch {
      setStatus("offline");
    }
  };

  useEffect(() => {
    checkHealth();
  }, [apiUrl]);

  return (
    <div className="w-full max-w-md mx-auto mb-6">
      <div className="glass-card rounded-xl p-3 border border-blue-500/20 bg-slate-900/60 backdrop-blur-md text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <div className="relative flex items-center justify-center">
            {status === "checking" && (
              <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />
            )}
            {status === "online" && (
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
            )}
            {status === "offline" && (
              <span className="relative flex h-2.5 w-2.5">
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
              </span>
            )}
          </div>
          
          <div className="flex items-center space-x-1.5 font-mono text-slate-300">
            <Server className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-slate-400 truncate max-w-[170px]" title={apiUrl}>
              {apiUrl}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={checkHealth}
            title="Re-check Backend Health"
            className="p-1 text-slate-400 hover:text-blue-400 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 transition-colors flex items-center space-x-1"
          >
            <Settings className="w-3 h-3 text-blue-400" />
            <span>Config</span>
          </button>
        </div>
      </div>

      {/* Endpoint Configuration Drawer */}
      {isEditing && (
        <div className="mt-2 glass-card rounded-xl p-4 border border-blue-500/30 bg-slate-900/90 text-xs space-y-3 animate-fadeIn">
          <div className="font-medium text-slate-200 flex justify-between items-center">
            <span className="text-blue-400 font-semibold">API Endpoint Configuration</span>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">POST Request</span>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Target Endpoint URL</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tempUrl}
                onChange={(e) => setTempUrl(e.target.value)}
                className="w-full px-2.5 py-1.5 glass-input rounded text-xs font-mono"
                placeholder="http://127.0.0.1:8000/auth/login"
              />
              <button
                type="button"
                onClick={() => {
                  onUrlChange(tempUrl);
                  setIsEditing(false);
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded transition-colors"
              >
                Save
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <div>
              <p className="text-slate-300 font-medium">Demo Simulator Mode</p>
              <p className="text-[11px] text-slate-500">
                Simulate backend HTTP responses if API server is offline
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={mockMode}
                onChange={(e) => onMockModeToggle(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
