'use client';

import React, { useState, useRef, useEffect } from 'react';
import { RefreshCw, Bell, Sun, Moon, ChevronDown, LogOut, Check, X, ShieldCheck, Clock, Building2 } from 'lucide-react';

export interface PendingVerificationNotification {
  id: string;
  companyName: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  plans?: string;
  amount?: number | string;
  registeredAt?: string;
}

interface HeaderProps {
  title?: string;
  category?: string;
  isPolling?: boolean;
  onTogglePolling?: () => void;
  onRefresh?: () => void;
  onSimulateSignup?: () => void;
  isRefreshing?: boolean;
  lastUpdated?: Date | null;
  apiSource?: 'live_api' | 'mock_fallback' | null;
  secondsToNextPoll?: number;
  onOpenControlCenter?: () => void;
  user?: { name: string; role: string; email?: string } | null;
  onLogout?: () => void;
  pendingNotifications?: PendingVerificationNotification[];
  onAllow?: (id: string) => void;
  onDeny?: (id: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  title = 'Plan Management',
  category = 'LEADLENS CONSOLE',
  onRefresh,
  isRefreshing = false,
  user,
  onLogout,
  pendingNotifications = [],
  onAllow,
  onDeny,
}) => {
  const [isLiveMenuOpen, setIsLiveMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const notifRef = useRef<HTMLDivElement>(null);

  const displayUser = user || {
    name: 'Test Owner',
    role: 'Owner portal',
  };

  const pendingCount = pendingNotifications.length;

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotificationOpen(false);
      }
    };
    if (isNotificationOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isNotificationOpen]);

  return (
    <header className="px-4 sm:px-8 py-3.5 flex items-center justify-between border-b border-slate-800/80 bg-[#070D18]/95 backdrop-blur-md sticky top-0 z-30 select-none">
      {/* Left side: Console category & Main Section Title */}
      <div className="flex flex-col justify-center min-w-0 pr-4">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#38BDF8] truncate">
          {category}
        </span>
        <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-tight truncate">
          {title}
        </h1>
      </div>

      {/* Right side Action Bar */}
      <div className="flex items-center space-x-2.5 sm:space-x-3 shrink-0">
        {/* Refresh button */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="w-9 h-9 rounded-xl bg-[#0B1322] hover:bg-slate-800/90 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-sm disabled:opacity-50"
          title="Refresh current page data"
        >
          <RefreshCw className={`w-4 h-4 text-slate-300 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>

        {/* Live status dropdown pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsLiveMenuOpen(!isLiveMenuOpen)}
            className="h-9 px-3 rounded-xl bg-[#0B1322] hover:bg-slate-800/90 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center space-x-2 transition-all cursor-pointer shadow-sm"
            title="Service Status: Live"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span className="text-xs font-semibold">Live</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isLiveMenuOpen && (
            <div className="absolute right-0 top-11 w-44 bg-[#0B1322] border border-slate-800 rounded-2xl p-2 shadow-2xl z-50 animate-fadeIn">
              <div className="px-3 py-2 border-b border-slate-800/80 text-[11px] text-slate-400">
                Environment: <strong className="text-emerald-400">Production</strong>
              </div>
              <div className="px-3 py-2 text-[10px] text-slate-400">
                System health is normal. All services operational.
              </div>
            </div>
          )}
        </div>

        {/* Theme toggle switch: Sun / Moon */}
        <div className="h-9 px-1 rounded-full bg-[#0B1322] border border-slate-800 flex items-center space-x-0.5 shadow-sm">
          <button
            type="button"
            onClick={() => setIsDarkMode(false)}
            className={`p-1.5 rounded-full transition-colors ${
              !isDarkMode ? 'bg-[#1D68F2] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Light mode"
          >
            <Sun className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsDarkMode(true)}
            className={`p-1.5 rounded-full transition-colors ${
              isDarkMode ? 'bg-[#1D68F2] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Dark mode"
          >
            <Moon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Notification Bell with Real-time Purchases Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setIsNotificationOpen(!isNotificationOpen)}
            className="w-9 h-9 rounded-xl bg-[#0B1322] hover:bg-slate-800/90 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center relative transition-all cursor-pointer shadow-sm"
            title={`Notifications (${pendingCount} pending requests)`}
          >
            <Bell className="w-4 h-4 text-slate-300" />
            {pendingCount > 0 ? (
              <span className="absolute -top-1 -right-1 bg-[#F43F5E] text-white text-[10px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-[#070D18] animate-pulse">
                {pendingCount}
              </span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-2 right-2 ring-2 ring-[#0B1322]" />
            )}
          </button>

          {isNotificationOpen && (
            <div className="absolute right-0 top-11 w-80 sm:w-96 bg-[#0B1322] border border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden animate-fadeIn">
              <div className="p-3.5 border-b border-slate-800/80 flex items-center justify-between bg-[#070D18]">
                <div className="flex items-center space-x-2">
                  <Bell className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-bold text-white">Purchase & Plan Alerts</span>
                </div>
                {pendingCount > 0 ? (
                  <span className="bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {pendingCount} Awaiting Decision
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400">All Clear</span>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
                {pendingNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 space-y-1">
                    <ShieldCheck className="w-8 h-8 text-emerald-400/60 mx-auto" />
                    <p className="font-semibold text-slate-300">No pending plan purchases</p>
                    <p className="text-[11px] text-slate-500">All subscriber workspaces have been verified.</p>
                  </div>
                ) : (
                  pendingNotifications.map((item, idx) => (
                    <div key={`${item.id}-${idx}`} className="p-3.5 hover:bg-slate-900/60 transition-colors space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                            <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span className="truncate max-w-[190px]">{item.companyName}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {item.email || item.contactPerson || 'Customer'}
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-amber-400 bg-amber-950/60 border border-amber-900/60 px-2 py-0.5 rounded-full shrink-0 flex items-center space-x-1">
                          <Clock className="w-2.5 h-2.5" />
                          <span>Pending</span>
                        </span>
                      </div>

                      <div className="bg-[#070D18] p-2 rounded-xl border border-slate-800/80 text-[11px] text-slate-300 flex items-center justify-between">
                        <span className="text-emerald-400 font-semibold truncate max-w-[200px]">
                          {item.plans || 'Connect Plan'}
                        </span>
                        <span className="font-bold text-white shrink-0">
                          ₹{Number(item.amount || 17682).toLocaleString('en-IN')}
                        </span>
                      </div>

                      {/* Decision Action Buttons: Allow / Don't Allow */}
                      <div className="flex items-center space-x-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (onAllow) onAllow(item.id);
                          }}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-1.5 px-3 rounded-xl flex items-center justify-center space-x-1.5 transition-all shadow-md shadow-emerald-600/30 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Allow User</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (onDeny) onDeny(item.id);
                          }}
                          className="flex-1 bg-[#360E18] hover:bg-rose-950 text-rose-400 border border-rose-900/60 text-xs font-bold py-1.5 px-3 rounded-xl flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Don&apos;t Allow</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Avatar with dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 border border-slate-700/80 flex items-center justify-center text-white text-xs font-extrabold shadow-md hover:ring-2 hover:ring-blue-500/50 transition-all cursor-pointer"
            title={`${displayUser.name} (${displayUser.role})`}
          >
            {displayUser.name
              .split(' ')
              .map((n) => n[0])
              .join('')
              .substring(0, 2)
              .toUpperCase() || 'TO'}
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 top-11 w-52 bg-[#0B1322] border border-slate-800 rounded-2xl p-2 shadow-2xl z-50 animate-fadeIn">
              <div className="px-3 py-2.5 border-b border-slate-800/80">
                <div className="text-xs font-bold text-white truncate">{displayUser.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{displayUser.role}</div>
              </div>
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-xl flex items-center space-x-2 transition-colors cursor-pointer mt-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
