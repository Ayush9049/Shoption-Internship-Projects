'use client';

import React, { useState } from 'react';
import { Settings, Shield, Server, Bell, Key, Save, CheckCircle2 } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const [saved, setSaved] = useState(false);
  const [apiBaseUrl, setApiBaseUrl] = useState('http://localhost:8000');
  const [autoApproveMode, setAutoApproveMode] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Settings Header */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-2">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-xs font-semibold text-emerald-400">
          <Settings className="w-3.5 h-3.5" />
          <span>System Settings</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          Owner Portal Configuration
        </h2>
        <p className="text-xs text-slate-400">
          Manage system preferences, API endpoints, authentication keys, and real-time alerts.
        </p>
      </div>

      {saved && (
        <div className="bg-emerald-950/80 border border-emerald-800/80 rounded-2xl p-4 flex items-center space-x-3 text-emerald-300 text-xs font-semibold animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Backend Endpoint Settings */}
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold text-white border-b border-slate-800/80 pb-3">
            <Server className="w-4 h-4 text-emerald-400" />
            <span>Backend Connection & Endpoints</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">FastAPI Backend Server Base URL</label>
            <input
              type="text"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 font-mono focus:border-emerald-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">Configured via environment variable NEXT_PUBLIC_BACKEND_URL or local fallback.</p>
          </div>
        </div>

        {/* Security & Access */}
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold text-white border-b border-slate-800/80 pb-3">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>Security & Authentication</span>
          </div>

          <div className="flex items-center justify-between py-2">
            <div>
              <div className="text-xs font-bold text-slate-200">Require Super Admin Confirmation</div>
              <div className="text-[11px] text-slate-400">Prompt for confirmation before provision/rejection actions</div>
            </div>
            <input
              type="checkbox"
              defaultChecked
              className="w-4 h-4 rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between py-2 border-t border-slate-800/60">
            <div>
              <div className="text-xs font-bold text-slate-200">Auto-Approve Sandbox Signups</div>
              <div className="text-[11px] text-slate-400">Automatically provision tenant DB for simulated test signups</div>
            </div>
            <input
              type="checkbox"
              checked={autoApproveMode}
              onChange={(e) => setAutoApproveMode(e.target.checked)}
              className="w-4 h-4 rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-0 cursor-pointer"
            />
          </div>
        </div>

        {/* Notifications & Webhooks */}
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold text-white border-b border-slate-800/80 pb-3">
            <Bell className="w-4 h-4 text-amber-400" />
            <span>Notifications & Real-time Alerts</span>
          </div>

          <div className="flex items-center justify-between py-2">
            <div>
              <div className="text-xs font-bold text-slate-200">Real-time Polling & Toast Alerts</div>
              <div className="text-[11px] text-slate-400">Notify immediately when new client registrations are received</div>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="w-4 h-4 rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-0 cursor-pointer"
            />
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/40 flex items-center space-x-2 transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Configuration</span>
          </button>
        </div>
      </form>
    </div>
  );
};
