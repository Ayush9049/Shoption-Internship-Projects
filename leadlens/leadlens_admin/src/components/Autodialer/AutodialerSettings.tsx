"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Phone,
  Clock,
  RotateCcw,
  Hourglass,
  Calendar,
  Zap,
  Save,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Globe,
  Shield,
  ArrowRight,
  ChevronRight
} from "lucide-react";
import { getAutodialerConfig, updateAutodialerConfig } from "@/lib/api";
import { AutodialerConfigResponse, UpdateAutodialerConfigRequest } from "@/types/api";
import { useSession } from "@/lib/session";

interface AutodialerSettingsProps {
  embedded?: boolean;
}

export function AutodialerSettings({ embedded = false }: AutodialerSettingsProps) {
  const { addToast } = useSession();

  // API State
  const [config, setConfig] = useState<AutodialerConfigResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Form State
  const [formData, setFormData] = useState<UpdateAutodialerConfigRequest>({
    calling_hours_start: "10:00",
    calling_hours_end: "19:00",
    call_gap_seconds: 30,
    max_retries: 3,
    retry_gap_minutes: 60,
    session_duration_minutes: 120,
    auto_advance_enabled: true,
    timezone: "Asia/Kolkata",
  });

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // Fetch Config GET /api/v1/admin/autodialer/config
  const fetchConfig = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const data = await getAutodialerConfig();
      setConfig(data);
      setFormData({
        calling_hours_start: data.calling_hours_start,
        calling_hours_end: data.calling_hours_end,
        call_gap_seconds: data.call_gap_seconds,
        max_retries: data.max_retries,
        retry_gap_minutes: data.retry_gap_minutes,
        session_duration_minutes: data.session_duration_minutes,
        auto_advance_enabled: data.auto_advance_enabled,
        timezone: data.timezone,
      });
      setHasUnsavedChanges(false);
    } catch (err: any) {
      const msg = err?.message || "Failed to load autodialer configuration";
      setError(msg);
      // Fallback default state so UI remains fully accessible
      const fallback: AutodialerConfigResponse = {
        id: 1,
        calling_hours_start: "10:00",
        calling_hours_end: "19:00",
        call_gap_seconds: 30,
        max_retries: 3,
        retry_gap_minutes: 60,
        session_duration_minutes: 120,
        auto_advance_enabled: true,
        timezone: "Asia/Kolkata",
        updated_at: new Date().toISOString(),
      };
      setConfig(fallback);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // Handle Form field changes
  const handleChange = <K extends keyof UpdateAutodialerConfigRequest>(
    field: K,
    value: UpdateAutodialerConfigRequest[K]
  ) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    setHasUnsavedChanges(true);
    setSaveSuccess(false);
  };

  // Discard changes
  const handleDiscard = () => {
    if (!config) return;
    setFormData({
      calling_hours_start: config.calling_hours_start,
      calling_hours_end: config.calling_hours_end,
      call_gap_seconds: config.call_gap_seconds,
      max_retries: config.max_retries,
      retry_gap_minutes: config.retry_gap_minutes,
      session_duration_minutes: config.session_duration_minutes,
      auto_advance_enabled: config.auto_advance_enabled,
      timezone: config.timezone,
    });
    setHasUnsavedChanges(false);
  };

  // Submit PUT /api/v1/admin/autodialer/config
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setSaveSuccess(false);

    // 1. Client-Side Validation against MasterConfigUpdate schema
    const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
    const startTime = formData.calling_hours_start || "10:00";
    const endTime = formData.calling_hours_end || "19:00";

    if (!timeRegex.test(startTime)) {
      const msg = "Calling hours start must be in 24-hour HH:MM format (00:00 - 23:59)";
      setError(msg);
      if (addToast) addToast(msg, "warning");
      return;
    }

    if (!timeRegex.test(endTime)) {
      const msg = "Calling hours end must be in 24-hour HH:MM format (00:00 - 23:59)";
      setError(msg);
      if (addToast) addToast(msg, "warning");
      return;
    }

    const gap = Number(formData.call_gap_seconds ?? 30);
    if (isNaN(gap) || gap < 0 || gap > 3600) {
      const msg = "Call gap seconds must be an integer between 0 and 3600 (up to 1 hour)";
      setError(msg);
      if (addToast) addToast(msg, "warning");
      return;
    }

    const retries = Number(formData.max_retries ?? 3);
    if (isNaN(retries) || retries < 0 || retries > 20) {
      const msg = "Max retries must be an integer between 0 and 20 attempts";
      setError(msg);
      if (addToast) addToast(msg, "warning");
      return;
    }

    const retryGap = Number(formData.retry_gap_minutes ?? 60);
    if (isNaN(retryGap) || retryGap < 1 || retryGap > 1440) {
      const msg = "Retry gap minutes must be an integer between 1 and 1440 (up to 24 hours)";
      setError(msg);
      if (addToast) addToast(msg, "warning");
      return;
    }

    const sessionDuration = Number(formData.session_duration_minutes ?? 120);
    if (isNaN(sessionDuration) || sessionDuration < 10 || sessionDuration > 1440) {
      const msg = "Session duration minutes must be between 10 and 1440 (up to 24 hours)";
      setError(msg);
      if (addToast) addToast(msg, "warning");
      return;
    }

    // 2. Prepare payload
    const payload: UpdateAutodialerConfigRequest = {
      calling_hours_start: startTime,
      calling_hours_end: endTime,
      call_gap_seconds: Math.round(gap),
      max_retries: Math.round(retries),
      retry_gap_minutes: Math.round(retryGap),
      session_duration_minutes: Math.round(sessionDuration),
      auto_advance_enabled: Boolean(formData.auto_advance_enabled),
      timezone: formData.timezone || "Asia/Kolkata",
    };

    setIsSaving(true);

    try {
      // Execute PUT /api/v1/admin/autodialer/config
      const updated = await updateAutodialerConfig(payload);
      setConfig(updated);
      setFormData({
        calling_hours_start: updated.calling_hours_start,
        calling_hours_end: updated.calling_hours_end,
        call_gap_seconds: updated.call_gap_seconds,
        max_retries: updated.max_retries,
        retry_gap_minutes: updated.retry_gap_minutes,
        session_duration_minutes: updated.session_duration_minutes,
        auto_advance_enabled: updated.auto_advance_enabled,
        timezone: updated.timezone,
      });
      setHasUnsavedChanges(false);
      setSaveSuccess(true);
      if (addToast) {
        addToast("Autodialer master settings updated successfully!", "success");
      }
    } catch (err: any) {
      let msg = "Failed to update autodialer configuration";
      if (err?.message) {
        msg = err.message;
      } else if (err?.detail) {
        msg = typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail);
      }
      setError(msg);
      if (addToast) {
        addToast(`Save failed: ${msg}`, "error");
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Calculate calling window duration in hours
  const calculateWindowHours = () => {
    try {
      const [startH, startM] = (formData.calling_hours_start || "10:00").split(":").map(Number);
      const [endH, endM] = (formData.calling_hours_end || "19:00").split(":").map(Number);
      const startTotal = startH * 60 + (startM || 0);
      const endTotal = endH * 60 + (endM || 0);
      const diff = endTotal - startTotal;
      if (diff <= 0) return 0;
      return (diff / 60).toFixed(1);
    } catch {
      return 9;
    }
  };

  return (
    <div className={`space-y-6 ${embedded ? "" : "max-w-6xl"} w-full mx-auto animate-in fade-in duration-300`}>
      {/* Main Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#081023] p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-500/10 shrink-0">
            <Sliders className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Autodialer Settings &amp; Configuration
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 uppercase">
                MASTER
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Configure calling hours, retry intervals, auto-advance rules, and pacing timeouts.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchConfig}
            disabled={isLoading || isSaving}
            className="px-3.5 py-2 rounded-xl bg-[#0F1C33] hover:bg-[#15284A] text-slate-300 border border-slate-700/60 text-xs font-semibold flex items-center space-x-2 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            title="Reload from API"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoading ? "animate-spin" : ""}`} />
            <span>{isLoading ? "Syncing..." : "Reload"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={isSaving}
            className={`px-4.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition-all shadow-lg ${
              isSaving
                ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-wait opacity-80"
                : hasUnsavedChanges
                ? "bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white shadow-cyan-500/25 cursor-pointer"
                : "bg-[#0E1A30] hover:bg-[#142646] text-cyan-300 border border-cyan-500/30 cursor-pointer"
            }`}
          >
            {isSaving ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{isSaving ? "Saving..." : hasUnsavedChanges ? "Save Changes *" : "Save Settings"}</span>
          </button>
        </div>
      </div>

      {/* Alert Notices */}
      {error && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3 font-mono">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Notice: {error}</span>
          </div>
          <button
            type="button"
            onClick={fetchConfig}
            className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2 font-mono animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Autodialer master configuration saved successfully!</span>
        </div>
      )}

      {hasUnsavedChanges && (
        <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-200 text-xs flex items-center justify-between gap-3 font-mono">
          <div className="flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-blue-400 shrink-0" />
            <span>You have modified settings that have not yet been saved to backend.</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleDiscard}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={isSaving}
              className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold cursor-pointer"
            >
              Save Now
            </button>
          </div>
        </div>
      )}

      {/* 5 KPI Metric Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Calling Window */}
        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 shadow-lg flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
              Calling Window
            </span>
            <div className="text-base font-extrabold text-white font-mono">
              {formData.calling_hours_start} - {formData.calling_hours_end}
            </div>
            <div className="text-[10px] text-cyan-400 font-mono">
              {calculateWindowHours()} hrs active shift
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Dialing Gap Cooldown */}
        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 shadow-lg flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
              Call Gap Cooldown
            </span>
            <div className="text-base font-extrabold text-white font-mono">
              {formData.call_gap_seconds}s
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Between dials
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <Hourglass className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Max Retries */}
        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 shadow-lg flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
              Max Retries
            </span>
            <div className="text-base font-extrabold text-white font-mono">
              {formData.max_retries} Attempts
            </div>
            <div className="text-[10px] text-amber-400 font-mono">
              {formData.retry_gap_minutes}m retry gap
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Session Duration */}
        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 shadow-lg flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
              Session Duration
            </span>
            <div className="text-base font-extrabold text-white font-mono">
              {formData.session_duration_minutes} mins
            </div>
            <div className="text-[10px] text-purple-400 font-mono">
              {(Number(formData.session_duration_minutes || 0) / 60).toFixed(1)} hrs session
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Card 5: Auto Advance */}
        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 shadow-lg flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
              Auto Advance
            </span>
            <div className="text-base font-extrabold text-white font-mono flex items-center space-x-1.5">
              <span>{formData.auto_advance_enabled ? "Enabled" : "Disabled"}</span>
            </div>
            <div className="text-[10px] text-emerald-400 font-mono">
              {formData.auto_advance_enabled ? "Automatic queueing" : "Manual dial confirm"}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION 1: Operating Hours & Timezone */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#081023] border border-slate-800 shadow-xl space-y-5">
          <div className="flex items-center space-x-3 pb-3 border-b border-slate-800/80">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">1. Operating Calling Hours</h2>
              <p className="text-[11px] text-slate-400">Specify permitted dialing window to adhere to compliance (24-hour HH:MM format).</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">Calling Hours Start (HH:MM)</label>
              <input
                type="time"
                value={formData.calling_hours_start || "10:00"}
                onChange={(e) => handleChange("calling_hours_start", e.target.value)}
                className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 transition-all"
              />
              <span className="text-[10px] text-slate-500 block font-mono">Daily start allowed (e.g. 10:00)</span>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">Calling Hours End (HH:MM)</label>
              <input
                type="time"
                value={formData.calling_hours_end || "19:00"}
                onChange={(e) => handleChange("calling_hours_end", e.target.value)}
                className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 transition-all"
              />
              <span className="text-[10px] text-slate-500 block font-mono">Daily stop dialing (e.g. 19:00)</span>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <span>Organization Timezone (IANA)</span>
            </label>
            <select
              value={formData.timezone || "Asia/Kolkata"}
              onChange={(e) => handleChange("timezone", e.target.value)}
              className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500 transition-all cursor-pointer"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST - UTC+05:30)</option>
              <option value="UTC">UTC (Coordinated Universal Time)</option>
              <option value="America/New_York">America/New_York (EST/EDT)</option>
              <option value="America/Chicago">America/Chicago (CST/CDT)</option>
              <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
              <option value="Europe/London">Europe/London (GMT/BST)</option>
              <option value="Europe/Paris">Europe/Paris (CET/CEST)</option>
              <option value="Asia/Dubai">Asia/Dubai (GST - UTC+04:00)</option>
              <option value="Asia/Singapore">Asia/Singapore (SGT - UTC+08:00)</option>
              <option value="Asia/Tokyo">Asia/Tokyo (JST - UTC+09:00)</option>
              <option value="Australia/Sydney">Australia/Sydney (AEST/AEDT)</option>
            </select>
          </div>

          <div className="p-3 rounded-xl bg-[#050B17] border border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span className="flex items-center space-x-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>Compliant active window:</span>
            </span>
            <span className="font-mono text-white font-bold">{calculateWindowHours()} hours / day</span>
          </div>
        </div>

        {/* SECTION 2: Dialing Automation & Pacing */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#081023] border border-slate-800 shadow-xl space-y-5">
          <div className="flex items-center space-x-3 pb-3 border-b border-slate-800/80">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
              <Hourglass className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">2. Dialing Pace &amp; Session Duration</h2>
              <p className="text-[11px] text-slate-400">Controls automated buffer time between calls and agent shift limits.</p>
            </div>
          </div>

          {/* Call Gap Seconds */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">Call Gap (Seconds)</label>
              <span className="text-xs font-mono font-bold text-cyan-400">{formData.call_gap_seconds}s</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 15, 30, 45, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleChange("call_gap_seconds", sec)}
                  className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer border ${
                    formData.call_gap_seconds === sec
                      ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-md shadow-cyan-500/10"
                      : "bg-[#050B17] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
            <div className="flex items-center space-x-2 mt-1">
              <input
                type="number"
                min="0"
                max="3600"
                value={formData.call_gap_seconds ?? 30}
                onChange={(e) => handleChange("call_gap_seconds", Number(e.target.value))}
                className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 transition-all"
                placeholder="Custom seconds (0 - 3600)"
              />
            </div>
            <span className="text-[10px] text-slate-500 block font-mono">
              Buffer/wrap-up time given to agent before next lead dials (Min: 0s, Max: 3600s / 1 hr).
            </span>
          </div>

          {/* Session Duration Minutes */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">Session Duration (Minutes)</label>
              <span className="text-xs font-mono font-bold text-purple-400">{formData.session_duration_minutes} mins</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[60, 120, 180, 240, 480].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleChange("session_duration_minutes", mins)}
                  className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer border ${
                    formData.session_duration_minutes === mins
                      ? "bg-purple-500/20 text-purple-300 border-purple-500/50 shadow-md shadow-purple-500/10"
                      : "bg-[#050B17] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white"
                  }`}
                >
                  {mins / 60}h
                </button>
              ))}
            </div>
            <input
              type="number"
              min="10"
              max="1440"
              step="5"
              value={formData.session_duration_minutes ?? 120}
              onChange={(e) => handleChange("session_duration_minutes", Number(e.target.value))}
              className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 transition-all mt-1"
              placeholder="Custom duration in minutes (10 - 1440)"
            />
            <span className="text-[10px] text-slate-500 block font-mono">
              Max continuous session time before auto-pause (Min: 10 mins, Max: 1440 mins / 24 hrs).
            </span>
          </div>

          {/* Auto Advance Toggle */}
          <div className="p-3.5 rounded-xl bg-[#050B17] border border-slate-800 flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span>Auto Advance Enabled</span>
              </div>
              <p className="text-[10px] text-slate-400 max-w-xs">
                True: automatically dials next lead when gap timer expires. False: agent must click to dial.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleChange("auto_advance_enabled", !formData.auto_advance_enabled)}
              className={`w-12 h-6.5 rounded-full transition-colors cursor-pointer relative p-0.5 shrink-0 ${
                formData.auto_advance_enabled ? "bg-emerald-500" : "bg-slate-700"
              }`}
            >
              <div
                className={`w-5.5 h-5.5 rounded-full bg-white shadow-md transition-transform ${
                  formData.auto_advance_enabled ? "translate-x-5.5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        {/* SECTION 3: Retry Policy & Failure Strategy */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#081023] border border-slate-800 shadow-xl space-y-5 lg:col-span-2">
          <div className="flex items-center space-x-3 pb-3 border-b border-slate-800/80">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">3. Retry Strategy for Unanswered Leads</h2>
              <p className="text-[11px] text-slate-400">Rules governing when to requeue missed, busy, or unreachable leads.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Max Retries */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Maximum Retries Per Lead (0 - 20)</label>
                <span className="text-xs font-mono font-bold text-amber-400">{formData.max_retries} Attempts</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[0, 1, 2, 3, 5, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleChange("max_retries", num)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer border ${
                      formData.max_retries === num
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-md shadow-amber-500/10"
                        : "bg-[#050B17] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="0"
                max="20"
                value={formData.max_retries ?? 3}
                onChange={(e) => handleChange("max_retries", Number(e.target.value))}
                className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 transition-all mt-1"
                placeholder="Custom retries (0 - 20)"
              />
              <p className="text-[10px] text-slate-500 font-mono">
                Maximum retry attempts for unanswered, busy, or dropped calls (Min: 0, Max: 20).
              </p>
            </div>

            {/* Retry Gap Minutes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Retry Gap Cooldown (Minutes)</label>
                <span className="text-xs font-mono font-bold text-amber-400">{formData.retry_gap_minutes} Minutes</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[15, 30, 60, 90, 120].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleChange("retry_gap_minutes", mins)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer border ${
                      formData.retry_gap_minutes === mins
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-md shadow-amber-500/10"
                        : "bg-[#050B17] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="1"
                max="1440"
                value={formData.retry_gap_minutes ?? 60}
                onChange={(e) => handleChange("retry_gap_minutes", Number(e.target.value))}
                className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500 transition-all mt-1"
                placeholder="Custom retry gap (1 - 1440 mins)"
              />
              <p className="text-[10px] text-slate-500 font-mono">
                Minimum cooldown wait before an unreached lead is dialed again (Min: 1, Max: 1440 / 24 hrs).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Metadata & Save Action Footer Card */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#081023] border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center space-x-3 text-xs font-mono text-slate-400">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Config ID: #{config?.id || 1}</span>
          <span>•</span>
          <span>
            Last Synced:{" "}
            {config?.updated_at
              ? new Date(config.updated_at).toLocaleString()
              : "Synchronized with backend"}
          </span>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleDiscard}
              disabled={isSaving}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer border border-slate-800 disabled:opacity-50"
            >
              Discard Changes
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={isSaving}
            className={`flex-1 sm:flex-none px-6 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-2 ${
              isSaving
                ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-wait opacity-80"
                : hasUnsavedChanges
                ? "bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white shadow-lg shadow-cyan-600/30 cursor-pointer"
                : "bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white shadow-md shadow-blue-500/20 cursor-pointer"
            }`}
          >
            {isSaving ? (
              <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isSaving ? "Saving Master Settings..." : "Save Master Settings"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
