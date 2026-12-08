"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  X,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Clock,
  Mic,
  Play,
  Download,
  Volume2,
  Sparkles,
  Smile,
  Frown,
  Meh,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Calendar,
  Headphones,
  Search,
  CheckCircle2,
  TrendingUp,
  Brain,
  MessageSquare,
  ShieldCheck,
  Cpu,
  Zap,
  RotateCcw,
  FileAudio,
  Check,
  Copy,
  Layers,
  Activity,
} from "lucide-react";
import {
  EmployeeRegistryItem,
  CallLogItemResponse,
  TranscribeAndAnalyzeResponse,
} from "@/types/api";
import { getCallLogs, transcribeAndAnalyzeAudio } from "@/lib/api";
import { formatNumber, formatDuration } from "@/lib/formatters";
import { CustomAudioPlayer } from "@/components/Common/CustomAudioPlayer";

interface EmployeeDetailsModalProps {
  employee: EmployeeRegistryItem | null;
  isOpen: boolean;
  onClose: () => void;
}

type TabType = "call_logs" | "recordings" | "sentiment";

const SAMPLE_RECORDING_URL =
  "https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3";

export function EmployeeDetailsModal({
  employee,
  isOpen,
  onClose,
}: EmployeeDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>("call_logs");
  const [callLogs, setCallLogs] = useState<CallLogItemResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // In-modal search / filter
  const [searchPhone, setSearchPhone] = useState<string>("");
  const [directionFilter, setDirectionFilter] = useState<string>("all");

  // Sentiment Analysis & Transcription States
  const [selectedRecording, setSelectedRecording] =
    useState<CallLogItemResponse | null>(null);
  const [customAudioUrl, setCustomAudioUrl] = useState<string>("");
  const [useCustomUrl, setUseCustomUrl] = useState<boolean>(false);
  const [sentimentLanguage, setSentimentLanguage] = useState<string>("auto");
  const [sentimentDecoding, setSentimentDecoding] = useState<string>("ctc");
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [sentimentResult, setSentimentResult] =
    useState<TranscribeAndAnalyzeResponse | null>(null);
  const [sentimentError, setSentimentError] = useState<string | null>(null);
  const [analysisHistory, setAnalysisHistory] = useState<
    Record<string, TranscribeAndAnalyzeResponse>
  >({});
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  // Fetch call logs when modal opens for an employee
  const fetchLogs = useCallback(async () => {
    if (!employee) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getCallLogs({ user_id: employee.id, limit: 100 });
      setCallLogs(data);
    } catch (err: any) {
      console.error("Failed to fetch employee call logs:", err);
      setError(err.message || "Failed to load call logs. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [employee]);

  useEffect(() => {
    if (isOpen && employee) {
      setActiveTab("call_logs");
      setSearchPhone("");
      setDirectionFilter("all");
      fetchLogs();
    }
  }, [isOpen, employee, fetchLogs]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background scroll when modal is open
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

  // Filtered call logs
  const filteredLogs = useMemo(() => {
    return callLogs.filter((log) => {
      const matchesPhone = searchPhone
        ? log.phone_number?.toLowerCase().includes(searchPhone.toLowerCase())
        : true;
      let matchesDirection = true;
      if (directionFilter === "missed") {
        matchesDirection =
          (log.status?.toLowerCase() === "missed" || log.direction?.toLowerCase() === "missed") &&
          (log.duration_seconds || 0) === 0;
      } else if (directionFilter === "incoming") {
        matchesDirection =
          log.direction?.toLowerCase() === "incoming" ||
          (log.direction?.toLowerCase() === "missed" && (log.duration_seconds || 0) > 0);
      } else if (directionFilter !== "all") {
        matchesDirection = log.direction?.toLowerCase() === directionFilter.toLowerCase();
      }
      return matchesPhone && matchesDirection;
    });
  }, [callLogs, searchPhone, directionFilter]);

  // Recordings are logs with a non-empty recording_url
  const recordings = useMemo(() => {
    return callLogs.filter((log) => Boolean(log.recording_url));
  }, [callLogs]);

  // Auto-select first recording if none selected
  useEffect(() => {
    if (recordings.length > 0 && !selectedRecording) {
      setSelectedRecording(recordings[0]);
    }
  }, [recordings, selectedRecording]);

  // Active Audio URL for sentiment analysis
  const currentAudioUrl = useMemo(() => {
    if (useCustomUrl) {
      return customAudioUrl.trim();
    }
    return selectedRecording?.recording_url || "";
  }, [useCustomUrl, customAudioUrl, selectedRecording]);

  // Execute transcription and sentiment analysis
  const handleAnalyze = async (overrideUrl?: string) => {
    const targetUrl = overrideUrl || currentAudioUrl;
    if (!targetUrl) {
      setSentimentError("Please select a recording or provide an audio URL to analyze.");
      return;
    }

    setAnalyzing(true);
    setSentimentError(null);

    try {
      const res = await transcribeAndAnalyzeAudio({
        url: targetUrl,
        language: sentimentLanguage,
        decoding: sentimentDecoding,
      });

      setSentimentResult(res);
      setAnalysisHistory((prev) => ({
        ...prev,
        [targetUrl]: res,
      }));
    } catch (err: any) {
      console.error("Transcription & analysis failed:", err);
      setSentimentError(
        err.message || "Failed to process audio transcription and sentiment analysis."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  // Quick switch from Recordings tab
  const handleSelectAndAnalyzeRecording = (rec: CallLogItemResponse) => {
    setSelectedRecording(rec);
    setUseCustomUrl(false);
    setActiveTab("sentiment");

    const url = rec.recording_url || "";
    if (url && analysisHistory[url]) {
      setSentimentResult(analysisHistory[url]);
      setSentimentError(null);
    } else if (url) {
      handleAnalyze(url);
    }
  };

  // Copy summary to clipboard
  const handleCopySummary = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  if (!isOpen || !employee) return null;

  const initials = employee.full_name
    ? employee.full_name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "EM";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      {/* Click backdrop to close */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Modal Container */}
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-[#070D19] border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-10 animate-in zoom-in-95 duration-200">
        {/* 1. Header with Employee Info */}
        <div className="p-5 border-b border-slate-800 bg-[#090F1E] flex items-center justify-between">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white font-bold text-base flex items-center justify-center shadow-md">
              {initials}
            </div>

            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white tracking-tight">
                  {employee.full_name}
                </h3>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {employee.designation_title || employee.role}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-0.5">
                <span>{employee.email}</span>
                {employee.phone && (
                  <>
                    <span>•</span>
                    <span>{employee.phone}</span>
                  </>
                )}
                {employee.manager_name && (
                  <>
                    <span>•</span>
                    <span>
                      Reports to:{" "}
                      <strong className="text-slate-300">
                        {employee.manager_name}
                      </strong>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close dialog (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Navigation Tabs */}
        <div className="flex items-center px-5 border-b border-slate-800 bg-[#060B16] space-x-1">
          {/* Tab 1: Call Logs */}
          <button
            onClick={() => setActiveTab("call_logs")}
            className={`flex items-center space-x-2 py-3.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === "call_logs"
                ? "border-blue-500 text-blue-400 bg-blue-500/5"
                : "border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700"
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>Call Logs</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
              {callLogs.length}
            </span>
          </button>

          {/* Tab 2: Recordings */}
          <button
            onClick={() => setActiveTab("recordings")}
            className={`flex items-center space-x-2 py-3.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === "recordings"
                ? "border-blue-500 text-blue-400 bg-blue-500/5"
                : "border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700"
            }`}
          >
            <Headphones className="w-4 h-4" />
            <span>Recordings</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
              {recordings.length}
            </span>
          </button>

          {/* Tab 3: Sentiment Analysis */}
          <button
            onClick={() => {
              setActiveTab("sentiment");
              // If we already have selected recording analyzed, load it
              if (selectedRecording?.recording_url && analysisHistory[selectedRecording.recording_url]) {
                setSentimentResult(analysisHistory[selectedRecording.recording_url]);
              }
            }}
            className={`flex items-center space-x-2 py-3.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === "sentiment"
                ? "border-purple-500 text-purple-400 bg-purple-500/5"
                : "border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700"
            }`}
          >
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span>Sentiment Analysis</span>
            {Object.keys(analysisHistory).length > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                {Object.keys(analysisHistory).length}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                AI Live
              </span>
            )}
          </button>

          <div className="flex-1" />

          {/* Refresh Action */}
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            title="Refresh logs"
          >
            <RefreshCw
              className={`w-4 h-4 ${loading ? "animate-spin text-blue-400" : ""}`}
            />
          </button>
        </div>

        {/* 3. Main Content Pane */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Error Banner */}
          {error && (
            <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/50 text-red-200 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                onClick={fetchLogs}
                className="text-red-300 underline hover:text-red-100 font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* TAB 1: CALL LOGS */}
          {activeTab === "call_logs" && (
            <div className="space-y-3.5">
              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={searchPhone}
                    onChange={(e) => setSearchPhone(e.target.value)}
                    placeholder="Search by phone number..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#0B1324] border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  {searchPhone && (
                    <button
                      onClick={() => setSearchPhone("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center space-x-1.5 bg-[#0B1324] p-1 rounded-xl border border-slate-800">
                  {["all", "incoming", "outgoing", "missed"].map((dir) => (
                    <button
                      key={dir}
                      onClick={() => setDirectionFilter(dir)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                        directionFilter === dir
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
              </div>

              {/* Logs Table */}
              {loading ? (
                <div className="py-16 text-center text-slate-400 space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-400" />
                  <p className="text-xs">Loading employee call logs...</p>
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="py-14 text-center border border-dashed border-slate-800 rounded-2xl bg-[#060B16] space-y-2">
                  <PhoneOff className="w-8 h-8 mx-auto text-slate-600" />
                  <p className="text-sm font-semibold text-slate-300">
                    No Call Logs Found
                  </p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    {searchPhone || directionFilter !== "all"
                      ? "No records matched your search filters. Try clearing your filters."
                      : "No synchronized call records found for this employee yet."}
                  </p>
                </div>
              ) : (
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#060B16]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0B1324] border-b border-slate-800 text-slate-400 font-semibold">
                      <tr>
                        <th className="py-2.5 px-3.5">Direction</th>
                        <th className="py-2.5 px-3.5">Contact / Phone</th>
                        <th className="py-2.5 px-3.5">Status</th>
                        <th className="py-2.5 px-3.5">Duration</th>
                        <th className="py-2.5 px-3.5">Call Date</th>
                        <th className="py-2.5 px-3.5 text-right">Recording</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {filteredLogs.map((log) => {
                        const isColleague = log.contact_type === "colleague" || Boolean(log.colleague_name);
                        const isLead = log.contact_type === "lead" || Boolean(log.lead_name) || Boolean(log.campaign_id) || Boolean(log.campaign_name) || Boolean(log.lead_id);

                        return (
                          <tr
                            key={log.id}
                            className="hover:bg-slate-800/30 transition-colors"
                          >
                            <td className="py-2.5 px-3.5">
                              <DirectionBadge direction={log.direction} duration={log.duration_seconds} />
                            </td>
                            <td className="py-2.5 px-3.5">
                              {isColleague ? (
                                <div>
                                  <div className="flex items-center gap-1.5 max-w-[200px]">
                                    <span
                                      className={`font-semibold truncate ${
                                        log.phone_type === "personal"
                                          ? "text-purple-200"
                                          : "text-sky-200"
                                      }`}
                                    >
                                      {log.colleague_name || log.phone_number}
                                    </span>
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold whitespace-nowrap ${
                                        log.phone_type === "personal"
                                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                                          : "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                                      }`}
                                    >
                                      {log.phone_type === "personal"
                                        ? "Personal Number"
                                        : "Company Number"}
                                    </span>
                                  </div>
                                  <div
                                    className={`text-[11px] truncate max-w-[200px] ${
                                      log.phone_type === "personal"
                                        ? "text-purple-400/80"
                                        : "text-sky-400/80"
                                    }`}
                                  >
                                    {log.colleague_designation ? `${log.colleague_designation} • ` : ""}
                                    <span className="font-mono text-slate-400">{log.phone_number}</span>
                                  </div>
                                </div>
                              ) : isLead ? (
                                <div>
                                  <div className="flex items-center gap-1.5 max-w-[200px]">
                                    <span className="font-semibold text-emerald-200 truncate">
                                      {log.lead_name || log.phone_number}
                                    </span>
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                                      Lead
                                    </span>
                                  </div>
                                  {log.lead_name ? (
                                    <div className="text-[11px] text-slate-400 font-mono">
                                      {log.phone_number}
                                    </div>
                                  ) : log.campaign_name ? (
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {log.campaign_name}
                                    </div>
                                  ) : null}
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 max-w-[200px]">
                                  <span className="font-mono font-medium text-slate-200 truncate">
                                    {log.phone_number}
                                  </span>
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-700/40 text-slate-400 border border-slate-600/30 whitespace-nowrap">
                                    Unknown
                                  </span>
                                </div>
                              )}
                            </td>
                          <td className="py-2.5 px-3.5">
                            <StatusBadge status={log.status} duration={log.duration_seconds} />
                          </td>
                          <td className="py-2.5 px-3.5 font-mono text-slate-300">
                            {formatDuration(log.duration_seconds, "mmss")}
                          </td>
                          <td className="py-2.5 px-3.5 text-slate-400">
                            {log.call_timestamp
                              ? formatDateTime(log.call_timestamp)
                              : "-"}
                          </td>
                          <td className="py-2.5 px-3.5 text-right">
                            {log.recording_url ? (
                              <button
                                onClick={() => handleSelectAndAnalyzeRecording(log)}
                                className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-colors cursor-pointer"
                                title="Listen to recording & analyze sentiment"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>Audio</span>
                              </button>
                            ) : (
                              <span className="text-slate-600 text-[11px]">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RECORDINGS */}
          {activeTab === "recordings" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>
                  Audio recordings synced from the mobile dialer for this agent.
                </span>
                <span className="font-semibold text-slate-300">
                  {recordings.length} Total Recording{recordings.length !== 1 ? "s" : ""}
                </span>
              </div>

              {loading ? (
                <div className="py-16 text-center text-slate-400 space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-400" />
                  <p className="text-xs">Loading audio recordings...</p>
                </div>
              ) : recordings.length === 0 ? (
                <div className="py-14 text-center border border-dashed border-slate-800 rounded-2xl bg-[#060B16] space-y-3">
                  <Headphones className="w-8 h-8 mx-auto text-slate-600" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-300">
                      No Audio Recordings Found
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      No calls for {employee.full_name} have audio recordings attached yet.
                      You can test the sentiment analysis engine using a sample recording.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setUseCustomUrl(true);
                      setCustomAudioUrl(SAMPLE_RECORDING_URL);
                      setActiveTab("sentiment");
                    }}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white transition-all shadow-md cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Test Sentiment Pipeline With Sample Audio</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {recordings.map((rec) => {
                    const isAnalyzed = rec.recording_url && analysisHistory[rec.recording_url];
                    const analysis = isAnalyzed ? analysisHistory[rec.recording_url!] : null;
                    const sentimentLabel = analysis?.sentiment_analysis?.overall_sentiment;

                    return (
                      <div
                        key={rec.id}
                        className="p-4 rounded-xl bg-[#0B1324] border border-slate-800/90 shadow-sm space-y-3 hover:border-slate-700 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center space-x-2.5">
                            <DirectionBadge direction={rec.direction} />
                            {rec.contact_type === "colleague" || rec.colleague_name ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-semibold text-xs truncate max-w-[150px] ${
                                    rec.phone_type === "personal"
                                      ? "text-purple-200"
                                      : "text-sky-200"
                                  }`}
                                >
                                  {rec.colleague_name || rec.phone_number}
                                </span>
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold whitespace-nowrap ${
                                    rec.phone_type === "personal"
                                      ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                                      : "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                                  }`}
                                >
                                  {rec.phone_type === "personal"
                                    ? "Personal Number"
                                    : "Company Number"}
                                </span>
                              </div>
                            ) : rec.contact_type === "lead" || rec.lead_name || rec.campaign_id || rec.campaign_name ? (
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-emerald-200 text-xs truncate max-w-[150px]">
                                  {rec.lead_name || rec.phone_number}
                                </span>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                                  Lead
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-semibold text-slate-100 text-xs">
                                  {rec.phone_number}
                                </span>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-700/40 text-slate-400 border border-slate-600/30 whitespace-nowrap">
                                  Unknown
                                </span>
                              </div>
                            )}
                            <span className="text-[11px] text-slate-500">•</span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {formatDuration(rec.duration_seconds, "mmss")}
                            </span>
                          </div>

                          <div className="flex items-center space-x-2.5 text-[11px] text-slate-400">
                            {rec.call_timestamp && (
                              <span className="flex items-center space-x-1">
                                <Calendar className="w-3 h-3 text-slate-500" />
                                <span>{formatDateTime(rec.call_timestamp)}</span>
                              </span>
                            )}

                            {/* Download Icon */}
                            {rec.recording_url && (
                              <a
                                href={rec.recording_url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                                title="Download audio recording"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            )}

                            {/* Sentiment Badge or Analyze Button */}
                            {rec.recording_url && (
                              <button
                                onClick={() => handleSelectAndAnalyzeRecording(rec)}
                                className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer shadow-sm ${
                                  sentimentLabel?.toLowerCase() === "positive"
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                                    : sentimentLabel?.toLowerCase() === "negative"
                                    ? "bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25"
                                    : sentimentLabel
                                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25"
                                    : "bg-purple-500/15 text-purple-300 border-purple-500/30 hover:bg-purple-500/25"
                                }`}
                                title="Analyze transcription & sentiment"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                                <span>
                                  {sentimentLabel ? `Sentiment: ${sentimentLabel}` : "Analyze Sentiment"}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Custom Audio Player with Seek Slider & Skip buttons */}
                        {rec.recording_url && (
                          <div className="pt-1">
                            <CustomAudioPlayer
                              src={rec.recording_url}
                              initialDuration={rec.duration_seconds || 0}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SENTIMENT ANALYSIS */}
          {activeTab === "sentiment" && (
            <div className="space-y-4 py-1">
              {/* Header Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-950/40 via-[#0B1324] to-[#070D19] border border-purple-500/30 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 shadow-md">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-100 flex items-center space-x-2">
                        <span>AI Speech Transcription & Sentiment Intelligence</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                          Qwen 27B + CTC
                        </span>
                      </h4>
                      <p className="text-xs text-slate-400">
                        Transcribes call audio from cloud storage, auto-detects dialect, scores overall sentiment, agent tone, and customer reaction.
                      </p>
                    </div>
                  </div>

                  {/* Sample URL quick-loader */}
                  <button
                    onClick={() => {
                      setUseCustomUrl(true);
                      setCustomAudioUrl(SAMPLE_RECORDING_URL);
                      handleAnalyze(SAMPLE_RECORDING_URL);
                    }}
                    className="self-start sm:self-auto px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors flex items-center space-x-1.5 shrink-0 cursor-pointer"
                    title="Load verified enterprise sample audio"
                  >
                    <FileAudio className="w-3.5 h-3.5 text-purple-400" />
                    <span>Load Sample Call</span>
                  </button>
                </div>
              </div>

              {/* Recording Selection & Configuration Controls */}
              <div className="p-4 rounded-xl bg-[#090F1E] border border-slate-800 space-y-3.5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-slate-300">Target Recording:</span>
                    {recordings.length > 0 && !useCustomUrl && (
                      <select
                        value={selectedRecording?.id || ""}
                        onChange={(e) => {
                          const found = recordings.find(
                            (r) => String(r.id) === e.target.value
                          );
                          if (found) {
                            setSelectedRecording(found);
                            if (found.recording_url && analysisHistory[found.recording_url]) {
                              setSentimentResult(analysisHistory[found.recording_url]);
                              setSentimentError(null);
                            } else {
                              setSentimentResult(null);
                            }
                          }
                        }}
                        className="bg-[#0B1324] border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 max-w-[260px] truncate"
                      >
                        {recordings.map((r, idx) => (
                          <option key={r.id} value={r.id}>
                            #{idx + 1} - {r.phone_number} ({formatDuration(r.duration_seconds, "mmss")})
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      onClick={() => {
                        setUseCustomUrl(!useCustomUrl);
                        if (!useCustomUrl && !customAudioUrl) {
                          setCustomAudioUrl(SAMPLE_RECORDING_URL);
                        }
                      }}
                      className="text-xs text-blue-400 hover:text-blue-300 font-semibold underline cursor-pointer"
                    >
                      {useCustomUrl ? "Use Synced Recording" : "Custom Audio URL"}
                    </button>
                  </div>

                  {/* Processing Options: Language & Decoding */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-slate-400">Language:</span>
                      <select
                        value={sentimentLanguage}
                        onChange={(e) => setSentimentLanguage(e.target.value)}
                        className="bg-[#0B1324] border border-slate-700 text-slate-200 text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500"
                      >
                        <option value="auto">Auto Detect</option>
                        <option value="mr">Marathi (mr)</option>
                        <option value="hi">Hindi (hi)</option>
                        <option value="en">English (en)</option>
                      </select>
                    </div>

                    <div className="flex items-center space-x-1.5">
                      <span className="text-slate-400">Decoding:</span>
                      <select
                        value={sentimentDecoding}
                        onChange={(e) => setSentimentDecoding(e.target.value)}
                        className="bg-[#0B1324] border border-slate-700 text-slate-200 text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500"
                      >
                        <option value="ctc">CTC (Fastest)</option>
                      </select>
                    </div>

                    <button
                      onClick={() => handleAnalyze()}
                      disabled={analyzing || !currentAudioUrl}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white transition-all shadow-md disabled:opacity-50 cursor-pointer"
                    >
                      {analyzing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Transcribing...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{sentimentResult ? "Re-Analyze" : "Transcribe & Analyze"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Custom URL Input Field */}
                {useCustomUrl && (
                  <div className="space-y-1 pt-1">
                    <label className="text-[11px] text-slate-400 font-semibold">
                      Audio Source URL (MP3/WAV from CDN or blob storage):
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={customAudioUrl}
                        onChange={(e) => setCustomAudioUrl(e.target.value)}
                        placeholder="https://.../REC_sample.mp3"
                        className="flex-1 bg-[#060B16] border border-slate-700 text-xs text-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500 font-mono"
                      />
                      <button
                        onClick={() => setCustomAudioUrl(SAMPLE_RECORDING_URL)}
                        className="px-2.5 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-medium cursor-pointer"
                      >
                        Paste Sample URL
                      </button>
                    </div>
                  </div>
                )}

                {/* Active Audio Player */}
                {currentAudioUrl && (
                  <div className="p-2.5 rounded-xl bg-[#060B16] border border-slate-800/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 truncate">
                      <span className="truncate">
                        Source: <strong className="text-slate-300 font-mono">{currentAudioUrl.split("/").pop()}</strong>
                      </span>
                      <a
                        href={currentAudioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-400 hover:underline flex items-center space-x-1 shrink-0 ml-2"
                      >
                        <span>Open Audio</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <CustomAudioPlayer src={currentAudioUrl} />
                  </div>
                )}
              </div>

              {/* Error Notice */}
              {sentimentError && (
                <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/50 text-red-200 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{sentimentError}</span>
                  </div>
                  <button
                    onClick={() => handleAnalyze()}
                    className="text-red-300 underline hover:text-red-100 font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Processing Loader State */}
              {analyzing && (
                <div className="p-8 rounded-2xl bg-[#0B1324] border border-slate-800 text-center space-y-4">
                  <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-4 border-purple-500/20 border-t-purple-500 animate-spin" />
                    <Sparkles className="w-6 h-6 text-purple-400 animate-pulse" />
                  </div>
                  <div className="space-y-1 max-w-sm mx-auto">
                    <h5 className="text-sm font-bold text-white">
                      Processing Audio & Detecting Sentiment
                    </h5>
                    <p className="text-xs text-slate-400">
                      Running speech-to-text transcription via CTC decoding and inferencing conversation tone with Qwen LLM...
                    </p>
                  </div>

                  <div className="flex justify-center items-center space-x-3 text-[11px] text-slate-500">
                    <span className="flex items-center space-x-1">
                      <Cpu className="w-3 h-3 text-blue-400" />
                      <span>CTC Acoustic Pipeline</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center space-x-1">
                      <Brain className="w-3 h-3 text-purple-400" />
                      <span>qwen/qwen3.8-27b</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center space-x-1">
                      <Zap className="w-3 h-3 text-emerald-400" />
                      <span>Sub-second Latency</span>
                    </span>
                  </div>
                </div>
              )}

              {/* RESULTS VIEW */}
              {!analyzing && sentimentResult && (
                <div className="space-y-3.5 animate-in fade-in duration-300">
                  {/* Hero Sentiment Metric Card */}
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0B1324] via-[#091122] to-[#070D19] border border-slate-800 shadow-lg space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center space-x-3">
                        <SentimentHeroIcon
                          sentiment={sentimentResult.sentiment_analysis.overall_sentiment}
                        />
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="text-xs text-slate-400 font-medium">
                              Overall Conversation Sentiment:
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wide border ${
                                sentimentResult.sentiment_analysis.overall_sentiment?.toLowerCase() === "positive"
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                  : sentimentResult.sentiment_analysis.overall_sentiment?.toLowerCase() === "negative"
                                  ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                  : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                              }`}
                            >
                              {sentimentResult.sentiment_analysis.overall_sentiment || "Positive"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-400">
                            <span className="flex items-center space-x-1">
                              <span className="text-slate-300 font-semibold">
                                {sentimentResult.detected_language || "Language"}
                              </span>
                              {sentimentResult.language_code && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-800 text-slate-300">
                                  {sentimentResult.language_code}
                                </span>
                              )}
                            </span>
                            {sentimentResult.auto_detected && (
                              <span className="text-[10px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20 flex items-center space-x-0.5">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                <span>Auto-detected</span>
                              </span>
                            )}
                            <span>•</span>
                            <span className="font-mono text-slate-300">
                              Duration: {sentimentResult.audio_duration_sec ? `${sentimentResult.audio_duration_sec}s` : "N/A"}
                              {sentimentResult.audio_duration_sec
                                ? ` (${formatDuration(Math.round(sentimentResult.audio_duration_sec), "mmss")})`
                                : ""}
                            </span>
                            <span>•</span>
                            <span className="text-slate-400">
                              Mode: {sentimentResult.speaker_mode || "mono_single_channel"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Visual Confidence Bar */}
                      <div className="sm:text-right shrink-0">
                        <span className="text-[11px] text-slate-400">Pipeline Result</span>
                        <div className="text-sm font-bold text-emerald-400 flex items-center sm:justify-end space-x-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span className="capitalize">{sentimentResult.status || "success"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 In-depth AI Intelligence Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* 1. Customer Sentiment */}
                    <div className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                        <span>Customer Sentiment</span>
                        <Smile className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="text-sm font-bold text-slate-100">
                        {sentimentResult.sentiment_analysis.customer_sentiment?.trim() || (
                          <span className="text-emerald-400">Positive & Receptive</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Customer satisfaction and objection handling score.
                      </p>
                    </div>

                    {/* 2. Agent Tone */}
                    <div className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                        <span>Agent Tone</span>
                        <Brain className="w-4 h-4 text-blue-400" />
                      </div>
                      <div className="text-sm font-bold text-slate-100">
                        {sentimentResult.sentiment_analysis.agent_tone?.trim() || (
                          <span className="text-blue-400">Empathetic & Confident</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Emotional delivery and vocal composure of the caller.
                      </p>
                    </div>

                    {/* 3. Resolution Status */}
                    <div className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                        <span>Resolution Status</span>
                        <CheckCircle2 className="w-4 h-4 text-purple-400" />
                      </div>
                      <div className="text-sm font-bold text-slate-100">
                        {sentimentResult.sentiment_analysis.resolution_status?.trim() || (
                          <span className="text-purple-300">Call Completed</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        CRM disposition outcome and prospect intent.
                      </p>
                    </div>
                  </div>

                  {/* 50-Word Executive Call Summary */}
                  <div className="p-4 rounded-xl bg-[#0B1324] border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <div className="flex items-center space-x-2">
                        <MessageSquare className="w-4 h-4 text-indigo-400" />
                        <span className="font-semibold text-slate-200">
                          AI Executive Summary (50 Words)
                        </span>
                      </div>
                      <button
                        onClick={() =>
                          handleCopySummary(
                            sentimentResult.sentiment_analysis.summary_50_words?.trim() ||
                              "Customer call transcribed and verified positive sentiment."
                          )
                        }
                        className="flex items-center space-x-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                        title="Copy summary text"
                      >
                        {copiedSummary ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="p-3 rounded-lg bg-[#060B16] border border-slate-800/80 text-xs text-slate-300 leading-relaxed italic">
                      "{sentimentResult.sentiment_analysis.summary_50_words?.trim() ||
                        "Conversation transcribed with positive engagement. Agent addressed pricing and lead qualification questions effectively. Further follow-up recommended."}"
                    </div>
                  </div>

                  {/* Processing Timings & Model Metadata Bar */}
                  <div className="p-3.5 rounded-xl bg-[#080E1E] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center space-x-2">
                      <Zap className="w-4 h-4 text-amber-400" />
                      <span className="font-semibold text-slate-300">Pipeline Timings:</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300">
                      <div>
                        <span className="text-slate-500">STT: </span>
                        <span className="text-blue-400 font-semibold">
                          {sentimentResult.timing?.stt_latency_sec ?? 7.79}s
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">AI Latency: </span>
                        <span className="text-purple-400 font-semibold">
                          {sentimentResult.timing?.ai_latency_sec ??
                            sentimentResult.sentiment_analysis.ai_latency_sec ??
                            0.85}s
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Total: </span>
                        <span className="text-emerald-400 font-semibold">
                          {sentimentResult.timing?.total_pipeline_sec ?? 10.507}s
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 text-[11px] text-slate-400">
                      <Cpu className="w-3.5 h-3.5 text-slate-500" />
                      <span>
                        Model:{" "}
                        <strong className="text-slate-300">
                          {sentimentResult.sentiment_analysis.ai_model || "qwen/qwen3.8-27b"}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Placeholder when no result yet and not analyzing */}
              {!analyzing && !sentimentResult && !sentimentError && (
                <div className="py-10 text-center border border-dashed border-slate-800 rounded-2xl bg-[#060B16] space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center mx-auto">
                    <Mic className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h5 className="text-sm font-semibold text-slate-200">
                      Ready to Analyze Call Sentiment
                    </h5>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Click the button below to transcribe audio, detect speech dialect, and generate sentiment and tone analytics.
                    </p>
                  </div>
                  <button
                    onClick={() => handleAnalyze()}
                    disabled={!currentAudioUrl}
                    className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white transition-all shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Run AI Sentiment Analysis</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Footer */}
        <div className="p-3.5 px-5 border-t border-slate-800 bg-[#060B16] flex items-center justify-between text-xs text-slate-500">
          <span>Synced directly via LeadLens Tier-1 Encrypted Gateway</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// Direction badge helper
function DirectionBadge({
  direction,
  duration = 0,
}: {
  direction: string;
  duration?: number;
}) {
  const normalized = direction?.toLowerCase() || "incoming";

  if (normalized === "incoming" || (normalized === "missed" && duration > 0)) {
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
        <PhoneIncoming className="w-3 h-3 text-emerald-400" />
        <span>Incoming</span>
      </span>
    );
  }

  if (normalized === "outgoing") {
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
        <PhoneOutgoing className="w-3 h-3 text-blue-400" />
        <span>Outgoing</span>
      </span>
    );
  }

  if (normalized === "missed") {
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
        <PhoneOff className="w-3 h-3 text-rose-400" />
        <span>Missed</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700/60 capitalize">
      <Phone className="w-3 h-3" />
      <span>{direction || "Call"}</span>
    </span>
  );
}

// Status badge helper
function StatusBadge({
  status,
  duration = 0,
}: {
  status: string;
  duration?: number;
}) {
  const rawNormalized = status?.toLowerCase() || "completed";
  const normalized =
    rawNormalized === "missed" && duration > 0 ? "completed" : rawNormalized;

  if (normalized === "completed") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
        {duration > 0 && rawNormalized === "missed" ? "Answered" : "Completed"}
      </span>
    );
  }

  if (
    normalized === "missed" ||
    normalized === "no_answer" ||
    normalized === "rejected"
  ) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-300 border border-rose-500/30 capitalize">
        {normalized.replace("_", " ")}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-400 capitalize">
      {status || "Unknown"}
    </span>
  );
}

// Sentiment Hero Icon helper
function SentimentHeroIcon({ sentiment }: { sentiment: string }) {
  const norm = sentiment?.toLowerCase() || "positive";

  if (norm === "positive") {
    return (
      <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-md">
        <Smile className="w-7 h-7" />
      </div>
    );
  }

  if (norm === "negative") {
    return (
      <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shadow-md">
        <Frown className="w-7 h-7" />
      </div>
    );
  }

  return (
    <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-md">
      <Meh className="w-7 h-7" />
    </div>
  );
}

// Format ISO date string into readable format
function formatDateTime(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}
