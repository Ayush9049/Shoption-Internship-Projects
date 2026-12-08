"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/AppShell/AppShell";
import {
  Clock,
  RefreshCw,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  RotateCcw,
  Smartphone,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  getCallSyncScheduleSettings,
  updateCallSyncScheduleSettings,
} from "@/lib/api";
import { CallSyncScheduleSettingsResponse } from "@/types/api";

const ALL_DAYS = [
  { key: "Mon", label: "Monday" },
  { key: "Tue", label: "Tuesday" },
  { key: "Wed", label: "Wednesday" },
  { key: "Thu", label: "Thursday" },
  { key: "Fri", label: "Friday" },
  { key: "Sat", label: "Saturday" },
  { key: "Sun", label: "Sunday" },
];

const PRESET_INTERVALS = [
  { value: 15, label: "Every 15 min", desc: "Recommended for real-time CRM updates" },
  { value: 30, label: "Every 30 min", desc: "Balanced battery and update rate" },
  { value: 45, label: "Every 45 min", desc: "Low battery & network consumption" },
  { value: 60, label: "Every 1 hour", desc: "Hourly batch synchronization" },
];

export default function CallSyncSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState(true);
  const [startTime, setStartTime] = useState("09:30");
  const [endTime, setEndTime] = useState("19:00");
  const [intervalMinutes, setIntervalMinutes] = useState(15);
  const [workingDays, setWorkingDays] = useState<string[]>([
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
  ]);

  // Initial copy to detect unsaved changes
  const [initialData, setInitialData] = useState<CallSyncScheduleSettingsResponse | null>(null);

  const fetchSettings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await getCallSyncScheduleSettings();
      setIsAutoSyncEnabled(data.is_auto_sync_enabled);
      setStartTime(data.start_time || "09:30");
      setEndTime(data.end_time || "19:00");
      setIntervalMinutes(data.interval_minutes || 15);
      setWorkingDays(
        Array.isArray(data.working_days) && data.working_days.length > 0
          ? data.working_days
          : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      );
      setInitialData(data);
    } catch (err: any) {
      console.error("Failed to load call sync settings:", err);
      setErrorMessage(
        err.message || "Failed to load schedule settings from server."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const toggleDay = (dayKey: string) => {
    if (workingDays.includes(dayKey)) {
      if (workingDays.length === 1) {
        // Keep at least one day
        return;
      }
      setWorkingDays(workingDays.filter((d) => d !== dayKey));
    } else {
      setWorkingDays([...workingDays, dayKey]);
    }
  };

  const handleReset = () => {
    if (!initialData) return;
    setIsAutoSyncEnabled(initialData.is_auto_sync_enabled);
    setStartTime(initialData.start_time);
    setEndTime(initialData.end_time);
    setIntervalMinutes(initialData.interval_minutes);
    setWorkingDays(initialData.working_days);
    setSaveSuccess(false);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);

    // Validation
    if (!startTime || !endTime) {
      setErrorMessage("Please specify both Start Time and End Time.");
      setIsSaving(false);
      return;
    }

    if (workingDays.length === 0) {
      setErrorMessage("Please select at least one active working day.");
      setIsSaving(false);
      return;
    }

    try {
      const updated = await updateCallSyncScheduleSettings({
        is_auto_sync_enabled: isAutoSyncEnabled,
        start_time: startTime,
        end_time: endTime,
        interval_minutes: Number(intervalMinutes),
        working_days: workingDays,
      });

      setInitialData(updated);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4500);
    } catch (err: any) {
      console.error("Failed to save settings:", err);
      setErrorMessage(err.message || "Failed to save settings to server.");
    } finally {
      setIsSaving(false);
    }
  };

  const formatTime12h = (time24: string) => {
    try {
      const [hStr, mStr] = time24.split(":");
      let h = parseInt(hStr, 10);
      const ampm = h >= 12 ? "PM" : "AM";
      h = h % 12 || 12;
      return `${h}:${mStr} ${ampm}`;
    } catch {
      return time24;
    }
  };

  const hasUnsavedChanges =
    initialData &&
    (initialData.is_auto_sync_enabled !== isAutoSyncEnabled ||
      initialData.start_time !== startTime ||
      initialData.end_time !== endTime ||
      initialData.interval_minutes !== intervalMinutes ||
      JSON.stringify(initialData.working_days) !== JSON.stringify(workingDays));

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header Breadcrumb & Title */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-blue-400 mb-1">
              <Clock className="w-3.5 h-3.5" />
              <span>Telephony Settings</span>
              <span>•</span>
              <span className="text-slate-400">Call Synchronization</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Call Sync & Working Hours Schedule
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Configure automated background sync windows, frequency interval, and active working days for employee mobile apps.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleReset}
                disabled={isSaving}
                className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#101827] hover:bg-[#1E293B] border border-slate-700 rounded-lg transition-colors flex items-center space-x-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Revert</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isLoading}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-lg shadow-blue-600/20 transition-all flex items-center space-x-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Configuration</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Status Alerts */}
        {saveSuccess && (
          <div className="p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex items-center space-x-3 text-emerald-300 text-sm animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold">Schedule Updated Successfully!</p>
              <p className="text-xs text-emerald-400/80 mt-0.5">
                All employee mobile apps will synchronize with these operating hours on their next check-in.
              </p>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="p-4 bg-rose-950/40 border border-rose-500/40 rounded-xl flex items-center space-x-3 text-rose-300 text-sm">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p className="font-semibold">Action Failed</p>
              <p className="text-xs text-rose-400/80 mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
            <p className="text-sm text-slate-400 font-medium">
              Loading current sync configuration...
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column (2 Cols): Form Controls */}
            <div className="lg:col-span-2 space-y-6">
              {/* 1. Master Auto-Sync Switch */}
              <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2.5">
                      <Zap className="w-5 h-5 text-blue-400" />
                      <h2 className="text-base font-semibold text-white">
                        Automated Background Sync
                      </h2>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${isAutoSyncEnabled
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          }`}
                      >
                        {isAutoSyncEnabled ? "Active" : "Disabled"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      When enabled, the LeadLens mobile extension app will automatically run background syncs on employee phones according to the schedule below.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAutoSyncEnabled}
                    onClick={() => setIsAutoSyncEnabled(!isAutoSyncEnabled)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${isAutoSyncEnabled ? "bg-blue-600" : "bg-slate-700"
                      }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${isAutoSyncEnabled ? "translate-x-5" : "translate-x-0"
                        }`}
                    />
                  </button>
                </div>
              </div>

              {/* 2. Working Hours Window */}
              <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center space-x-2">
                  <Clock className="w-5 h-5 text-blue-400" />
                  <h2 className="text-base font-semibold text-white">
                    Daily Active Sync Window
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Background auto-sync will only trigger between these daily hours. Outside this window, auto-sync rests to preserve battery and phone data.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="bg-[#070D19] border border-slate-800 rounded-xl p-3.5 space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Auto-Sync Start Time
                    </label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full bg-[#101827] border border-slate-700 text-white font-mono text-base rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                    <span className="text-[11px] text-blue-400/90 font-medium block">
                      Begins at {formatTime12h(startTime)}
                    </span>
                  </div>

                  <div className="bg-[#070D19] border border-slate-800 rounded-xl p-3.5 space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Auto-Sync Stop Time
                    </label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full bg-[#101827] border border-slate-700 text-white font-mono text-base rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                    <span className="text-[11px] text-blue-400/90 font-medium block">
                      Stops at {formatTime12h(endTime)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Sync Frequency Interval */}
              <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center space-x-2">
                  <RefreshCw className="w-5 h-5 text-blue-400" />
                  <h2 className="text-base font-semibold text-white">
                    Sync Interval (Gap Time)
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  How often employee mobile apps trigger a background sync during active hours.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {PRESET_INTERVALS.map((preset) => {
                    const isSelected = intervalMinutes === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setIntervalMinutes(preset.value)}
                        className={`text-left p-3.5 rounded-xl border transition-all ${isSelected
                            ? "bg-blue-600/15 border-blue-500/70 shadow-sm shadow-blue-500/10"
                            : "bg-[#070D19] border-slate-800 hover:border-slate-700 text-slate-300"
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-sm font-semibold ${isSelected ? "text-blue-400" : "text-white"
                              }`}
                          >
                            {preset.label}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 text-blue-400" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {preset.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 flex items-center space-x-3 text-xs text-slate-400">
                  <span>Custom interval:</span>
                  <input
                    type="number"
                    min={5}
                    max={1440}
                    value={intervalMinutes}
                    onChange={(e) =>
                      setIntervalMinutes(Math.max(5, parseInt(e.target.value) || 15))
                    }
                    className="w-20 bg-[#101827] border border-slate-700 text-white font-mono text-xs rounded-md px-2.5 py-1 text-center focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <span>minutes</span>
                </div>
              </div>

              {/* 4. Active Working Days */}
              <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-5 h-5 text-blue-400" />
                  <h2 className="text-base font-semibold text-white">
                    Active Working Days
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Select which days of the week auto-sync runs. Click any day to toggle on or off.
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {ALL_DAYS.map((d) => {
                    const isActive = workingDays.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => toggleDay(d.key)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all border ${isActive
                            ? "bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/20"
                            : "bg-[#070D19] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                          }`}
                      >
                        {d.label} ({d.key})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column (1 Col): Live Policy Summary & Behavior Guide */}
            <div className="space-y-6">
              {/* Live Preview Card */}
              <div className="bg-gradient-to-b from-[#13203C] to-[#0B132B] border border-blue-500/30 rounded-2xl p-5 shadow-lg space-y-4">
                <div className="flex items-center space-x-2 text-blue-400">
                  <ShieldCheck className="w-5 h-5" />
                  <h3 className="text-sm font-bold tracking-wide uppercase">
                    Active Mobile Policy Preview
                  </h3>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="p-3 bg-[#070D19]/80 rounded-xl border border-slate-800/80">
                    <span className="text-slate-400 block text-[11px] mb-0.5 font-medium">
                      Operating Status
                    </span>
                    <span
                      className={`font-semibold ${isAutoSyncEnabled ? "text-emerald-400" : "text-amber-400"
                        }`}
                    >
                      {isAutoSyncEnabled
                        ? "● Automatic Sync Scheduled"
                        : "○ Auto-Sync Paused (Manual Only)"}
                    </span>
                  </div>

                  <div className="p-3 bg-[#070D19]/80 rounded-xl border border-slate-800/80">
                    <span className="text-slate-400 block text-[11px] mb-0.5 font-medium">
                      Daily Sync Window
                    </span>
                    <span className="text-white font-mono font-medium text-xs">
                      {formatTime12h(startTime)} – {formatTime12h(endTime)}
                    </span>
                  </div>

                  <div className="p-3 bg-[#070D19]/80 rounded-xl border border-slate-800/80">
                    <span className="text-slate-400 block text-[11px] mb-0.5 font-medium">
                      Interval Frequency
                    </span>
                    <span className="text-blue-300 font-semibold">
                      Every {intervalMinutes} Minutes
                    </span>
                  </div>

                  <div className="p-3 bg-[#070D19]/80 rounded-xl border border-slate-800/80">
                    <span className="text-slate-400 block text-[11px] mb-0.5 font-medium">
                      Active Days ({workingDays.length} days/week)
                    </span>
                    <span className="text-slate-200 font-medium">
                      {workingDays.join(", ")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Behavior Note Card */}
              <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 space-y-3 text-xs text-slate-400 shadow-sm">
                <div className="flex items-center space-x-2 text-slate-200 font-semibold">
                  <Smartphone className="w-4 h-4 text-blue-400" />
                  <span>How the Mobile App Executes</span>
                </div>
                <ul className="space-y-2 list-disc list-inside text-slate-400/90 leading-relaxed">
                  <li>
                    <strong className="text-slate-200">During Operating Hours:</strong> The app wakes up in the background every {intervalMinutes} minutes, collects call logs, and uploads them to the server.
                  </li>
                  <li>
                    <strong className="text-slate-200">Outside Hours (e.g. 8:00 PM):</strong> Auto-sync remains idle to respect employee privacy and save battery.
                  </li>
                  <li>
                    <strong className="text-slate-200">Manual Override:</strong> Employees can tap the <span className="text-blue-400 font-semibold">&ldquo;Sync Now&rdquo;</span> button on the mobile app at any hour to trigger an immediate sync.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

