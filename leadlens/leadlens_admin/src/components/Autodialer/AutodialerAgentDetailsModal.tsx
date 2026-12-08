"use client";

import React, { useEffect } from "react";
import {
  X,
  Phone,
  PhoneCall,
  Clock,
  CheckCircle2,
  AlertCircle,
  Users,
  Target,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Percent,
  Activity,
  Calendar,
  Mail,
} from "lucide-react";
import { AutodialerAgentItem } from "@/types/api";
import { formatNumber, formatDuration } from "@/lib/formatters";

interface AutodialerAgentDetailsModalProps {
  agent: AutodialerAgentItem | null;
  isOpen: boolean;
  onClose: () => void;
}

function getInitials(name: string): string {
  if (!name) return "AG";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function AutodialerAgentDetailsModal({
  agent,
  isOpen,
  onClose,
}: AutodialerAgentDetailsModalProps) {
  // ESC key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background scroll
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen || !agent) return null;

  const isRunning = agent.session_status === "running";
  const isPaused = agent.session_status === "paused";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-6 border-b border-slate-800/80 bg-[#0B1324] flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white font-extrabold text-lg flex items-center justify-center shadow-lg">
                {getInitials(agent.full_name)}
              </div>
              {/* Live Session Status Dot */}
              <span
                className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#0B1324] ${
                  isRunning
                    ? "bg-emerald-400 animate-pulse"
                    : isPaused
                    ? "bg-amber-400"
                    : "bg-slate-500"
                }`}
                title={`Status: ${agent.session_status || "offline"}`}
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-white tracking-tight">{agent.full_name}</h3>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {agent.designation_title || agent.role}
                </span>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border flex items-center space-x-1 ${
                    isRunning
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      : isPaused
                      ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                      : "bg-slate-800 text-slate-400 border-slate-700"
                  }`}
                >
                  <span>●</span>
                  <span>{agent.session_status || "offline"}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                <span>{agent.email}</span>
                {agent.phone && (
                  <>
                    <span>•</span>
                    <span>{agent.phone}</span>
                  </>
                )}
                {agent.manager_name && (
                  <>
                    <span>•</span>
                    <span>Reports to: <strong className="text-slate-300">{agent.manager_name}</strong></span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#0B1324] border border-slate-800">
              <span className="text-[11px] text-slate-400 font-medium">Placed Calls</span>
              <div className="text-xl font-bold text-white mt-0.5">{formatNumber(agent.placed_calls)}</div>
              <span className="text-[10px] text-emerald-400 font-semibold">{agent.connect_rate_pct}% connected</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0B1324] border border-slate-800">
              <span className="text-[11px] text-slate-400 font-medium">Talk Duration</span>
              <div className="text-xl font-bold text-white mt-0.5">{formatDuration(agent.total_talk_time_seconds)}</div>
              <span className="text-[10px] text-purple-400 font-semibold">Avg {formatDuration(agent.avg_talk_time_seconds, "mmss")} / call</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0B1324] border border-slate-800">
              <span className="text-[11px] text-slate-400 font-medium">Converted Calls</span>
              <div className="text-xl font-bold text-emerald-400 mt-0.5">{formatNumber(agent.converted_calls)}</div>
              <span className="text-[10px] text-slate-400 font-semibold">{agent.conversion_rate_pct}% conversion</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0B1324] border border-slate-800">
              <span className="text-[11px] text-slate-400 font-medium">Break / Paused</span>
              <div className="text-xl font-bold text-amber-400 mt-0.5">{formatDuration(agent.total_paused_seconds)}</div>
              <span className="text-[10px] text-slate-400 font-semibold">{agent.total_sessions_count} sessions</span>
            </div>
          </div>

          {/* Section 1: Lead Pipeline & Disposition Funnel */}
          <div className="p-5 rounded-2xl bg-[#0B1324] border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                  <Target className="w-4 h-4 text-cyan-400" />
                  <span>Lead Pipeline & Disposition Progress</span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">Allocation and completion efficiency for assigned leads</p>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                {agent.disposed_pct}% Completed
              </span>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-3 rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, agent.disposed_pct))}%` }}
                  title={`Completed: ${agent.completed_leads}`}
                />
                <div
                  className="h-full bg-amber-500 transition-all duration-500"
                  style={{
                    width: `${Math.min(100 - agent.disposed_pct, ((agent.retry_leads / (agent.assigned_leads || 1)) * 100))}%`,
                  }}
                  title={`Retry Queue: ${agent.retry_leads}`}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Completed: <strong className="text-white">{formatNumber(agent.completed_leads)}</strong></span>
                <span>Retry Queue: <strong className="text-amber-400">{formatNumber(agent.retry_leads)}</strong></span>
                <span>Pending: <strong className="text-slate-300">{formatNumber(agent.pending_leads)}</strong></span>
                <span>Total Assigned: <strong className="text-white">{formatNumber(agent.assigned_leads)}</strong></span>
              </div>
            </div>
          </div>

          {/* Section 2: Call Outcomes Breakdown */}
          <div className="p-5 rounded-2xl bg-[#0B1324] border border-slate-800 space-y-3.5">
            <div>
              <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Call Outcomes Breakdown</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">Dispositions submitted by agent during dialing campaigns</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[#080E1E] border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium">Converted Deals</span>
                  <div className="text-lg font-bold text-emerald-400">{formatNumber(agent.converted_calls)}</div>
                </div>
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                  {agent.conversion_rate_pct}%
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#080E1E] border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium">High Interest</span>
                  <div className="text-lg font-bold text-blue-400">{formatNumber(agent.interested_calls)}</div>
                </div>
                <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-lg border border-blue-500/20">
                  Interested
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#080E1E] border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium">Callbacks</span>
                  <div className="text-lg font-bold text-amber-400">{formatNumber(agent.callback_calls)}</div>
                </div>
                <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20">
                  Follow-up
                </span>
              </div>
            </div>
          </div>

          {/* Section 3: Live Session Diagnostics */}
          <div className="p-5 rounded-2xl bg-[#080E1E] border border-slate-800 flex items-center justify-between text-xs text-slate-300">
            <div className="flex items-center space-x-3">
              <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
              <div>
                <span className="text-slate-400">Last Session Heartbeat: </span>
                <strong className="text-slate-200">
                  {agent.last_heartbeat_at
                    ? new Date(agent.last_heartbeat_at).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })
                    : "No active session recorded"}
                </strong>
              </div>
            </div>

            <span className="text-[11px] text-slate-400 font-mono">User ID #{agent.user_id}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-[#0B1324] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}
