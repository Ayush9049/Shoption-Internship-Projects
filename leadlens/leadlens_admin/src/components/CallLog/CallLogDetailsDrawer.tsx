"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Copy,
  Check,
  Play,
  Pause,
  Download,
  ExternalLink,
  Volume2,
  VolumeX,
  Sparkles,
  Loader2,
  AlertCircle,
  Phone,
  User,
  Users,
} from "lucide-react";
import { CallLogItem, SingleRecordingResponse } from "@/types/call-log";
import { getSingleRecording } from "@/lib/call-log-api";
import {
  formatISTDate,
  formatISTTime,
  formatCallDuration,
} from "@/lib/date-utils";
import {
  getOutcomeStyle,
  formatShortCallId,
} from "@/lib/call-log-utils";
import { useRouter } from "next/navigation";

interface CallLogDetailsDrawerProps {
  call: CallLogItem | null;
  isOpen: boolean;
  canPlayRecordings: boolean;
  canAnalyze: boolean;
  autoPlay?: boolean;
  onClose: () => void;
  onViewAnalysis: (call: CallLogItem) => void;
}

export function CallLogDetailsDrawer({
  call,
  isOpen,
  canPlayRecordings,
  canAnalyze,
  autoPlay = false,
  onClose,
  onViewAnalysis,
}: CallLogDetailsDrawerProps) {
  const router = useRouter();
  const [copiedId, setCopiedId] = useState(false);

  // Audio player state
  const [recordingData, setRecordingData] = useState<SingleRecordingResponse | null>(null);
  const [recordingLoading, setRecordingLoading] = useState(false);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [hasRetried, setHasRetried] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [singleDownloading, setSingleDownloading] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  // Focus management and Escape key
  useEffect(() => {
    if (!isOpen) return;

    previousActiveElementRef.current = document.activeElement as HTMLElement;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousActiveElementRef.current) {
        previousActiveElementRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  // Fetch recording url via route 5
  const fetchRecording = useCallback(
    async (shouldAutoPlay: boolean = false) => {
      if (!call || !call.has_recording || !canPlayRecordings) return;

      setRecordingLoading(true);
      setRecordingError(null);

      try {
        const data = await getSingleRecording(call.id, false);
        setRecordingData(data);
        setDuration(data.duration_seconds || call.duration_seconds || 0);

        if (shouldAutoPlay && audioRef.current) {
          audioRef.current.src = data.url;
          audioRef.current
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => {
              // Retry once on playback failure or link expiration
              if (!hasRetried) {
                setHasRetried(true);
                getSingleRecording(call.id, false).then((fresh) => {
                  setRecordingData(fresh);
                  if (audioRef.current) {
                    audioRef.current.src = fresh.url;
                    audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
                  }
                });
              }
            });
        }
      } catch (err: any) {
        setRecordingError(err.message || "Failed to load recording");
      } finally {
        setRecordingLoading(false);
      }
    },
    [call, canPlayRecordings, hasRetried]
  );

  // Trigger recording fetch and manage playback on call change
  useEffect(() => {
    if (isOpen && call && call.has_recording && canPlayRecordings) {
      setHasRetried(false);
      fetchRecording(autoPlay);
    } else {
      // Pause and cleanup when drawer closes
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setRecordingData(null);
      setRecordingError(null);
    }
  }, [isOpen, call?.id, autoPlay, canPlayRecordings, fetchRecording]);

  // Pause when drawer closes
  useEffect(() => {
    if (!isOpen && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, [isOpen]);

  const togglePlay = () => {
    if (!audioRef.current || !recordingData) {
      if (!recordingData && call?.has_recording) {
        fetchRecording(true);
      }
      return;
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          // Retry once on playback failure
          if (!hasRetried && call) {
            setHasRetried(true);
            getSingleRecording(call.id, false).then((fresh) => {
              setRecordingData(fresh);
              if (audioRef.current) {
                audioRef.current.src = fresh.url;
                audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
              }
            });
          }
        });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleCopyId = () => {
    if (!call) return;
    const val = call.system_call_id || String(call.id);
    navigator.clipboard.writeText(val);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  // Quick Action: Download Recording via route 5 with download=true
  const handleQuickDownload = async () => {
    if (!call || singleDownloading) return;
    setSingleDownloading(true);

    try {
      const data = await getSingleRecording(call.id, true);
      if (!data?.url) {
        throw new Error("No download URL available for this recording");
      }
      const filename = `call_recording_${call.id}.mp3`;
      const downloadEndpoint = `/api/call-recording/download?url=${encodeURIComponent(data.url)}&filename=${encodeURIComponent(filename)}`;

      const a = document.createElement("a");
      a.href = downloadEndpoint;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err: any) {
      alert("Download failed: " + (err.message || "Network error"));
    } finally {
      setSingleDownloading(false);
    }
  };

  // Quick Action: View Lead (only if lead exists)
  const handleViewLead = () => {
    if (!call?.lead?.id) return;
    router.push(`/auto-dialer/leads?lead_id=${call.lead.id}`);
  };

  if (!isOpen || !call) return null;

  const isPickedUp = (call.duration_seconds || 0) > 0;
  const isMissedOutcome =
    call.outcome?.label?.toLowerCase() === "missed" ||
    call.outcome?.key?.toLowerCase() === "missed";
  const effectiveOutcome =
    isPickedUp && isMissedOutcome
      ? { ...call.outcome, key: "completed", label: "Connected" }
      : call.outcome;
  const outcomeStyle = getOutcomeStyle(effectiveOutcome?.label);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Right Drawer Sheet */}
      <div
        ref={drawerRef}
        className="fixed right-0 top-0 bottom-0 w-full sm:w-[440px] bg-[#070D19] border-l border-slate-700/80 shadow-2xl z-50 flex flex-col overflow-y-auto animate-in slide-in-from-right duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="call-details-title"
      >
        {/* Hidden Audio Element - URL is never rendered in visible text or DOM attributes */}
        {recordingData?.url && (
          <audio
            ref={audioRef}
            src={
              recordingData.url.startsWith("/") || recordingData.url.startsWith("blob:") || recordingData.url.startsWith("data:")
                ? recordingData.url
                : `/api/call-recording/stream?url=${encodeURIComponent(recordingData.url)}`
            }
            preload="auto"
            onTimeUpdate={() => {
              if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
            }}
            onLoadedMetadata={() => {
              if (audioRef.current) {
                setDuration(audioRef.current.duration || call.duration_seconds || 0);
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            onError={() => {
              if (!hasRetried) {
                setHasRetried(true);
                getSingleRecording(call.id, false).then((fresh) => {
                  setRecordingData(fresh);
                  if (audioRef.current) {
                    audioRef.current.src =
                      fresh.url.startsWith("/") || fresh.url.startsWith("blob:") || fresh.url.startsWith("data:")
                        ? fresh.url
                        : `/api/call-recording/stream?url=${encodeURIComponent(fresh.url)}`;
                  }
                });
              }
            }}
          />
        )}

        {/* Header matching screenshot */}
        <div className="p-5 border-b border-slate-800/80 flex items-start justify-between">
          <div>
            <h2 id="call-details-title" className="text-base font-bold text-white">
              Call Details
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              {formatISTDate(call.call_timestamp)}, {formatISTTime(call.call_timestamp)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
            aria-label="Close details panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5 flex-1">
          {/* Metadata Rows: Key on left, Value on right */}
          <div className="space-y-3 text-xs">
            {/* Employee */}
            <div className="flex items-start justify-between">
              <span className="text-slate-400 font-medium">Employee</span>
              <div className="text-right">
                <span className="font-semibold text-white block">
                  {call.employee.full_name}
                </span>
                {call.employee.designation_title && (
                  <span className="text-[11px] text-slate-400 block">
                    {call.employee.designation_title}
                  </span>
                )}
              </div>
            </div>

            {/* Colleague Information (when call is internal/colleague) */}
            {call.colleague && (
              <div className="p-3 bg-purple-950/40 border border-purple-500/30 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-purple-300 font-semibold flex items-center gap-1.5 text-xs">
                    <Users className="w-3.5 h-3.5 text-purple-400" />
                    Internal Colleague Call
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase tracking-wider">
                    {call.colleague.phone_type === "company"
                      ? "Company Number"
                      : call.colleague.phone_type === "personal"
                      ? "Personal Number"
                      : "Colleague"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-purple-500/20">
                  <span className="text-slate-400">Colleague Name</span>
                  <span className="font-semibold text-white">
                    {call.colleague.full_name}
                  </span>
                </div>
                {call.colleague.designation_title && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Designation</span>
                    <span className="text-purple-200">
                      {call.colleague.designation_title}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Contact Classification Tag */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Contact Classification</span>
              {call.colleague ? (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    call.colleague.phone_type === "personal"
                      ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                      : "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                  }`}
                >
                  {call.colleague.phone_type === "personal"
                    ? "Personal Number"
                    : "Company Number"}
                </span>
              ) : (call.contact_type === "lead" || call.lead || call.campaign) ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Lead
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-700/40 text-slate-400 border border-slate-600/30">
                  Unknown
                </span>
              )}
            </div>

            {/* Lead Name (only when present and not a colleague) */}
            {call.lead?.name && !call.colleague ? (
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">Lead Name</span>
                <span className="font-semibold text-white">{call.lead.name}</span>
              </div>
            ) : (call.contact_type === "lead" || call.campaign) && !call.colleague ? (
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">Lead Status</span>
                <span className="text-emerald-300 font-medium text-xs">Existing Campaign Lead</span>
              </div>
            ) : null}

            {/* Phone Number */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Phone Number</span>
              <span className="font-mono text-white font-semibold">
                {call.phone_number}
              </span>
            </div>

            {/* Campaign (only when present) */}
            {call.campaign?.name && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">Campaign</span>
                <span className="font-medium text-slate-200">{call.campaign.name}</span>
              </div>
            )}

            {/* Call Direction */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Call Direction</span>
              <span className="font-medium text-slate-200 capitalize">
                {call.direction}
              </span>
            </div>

            {/* Call Duration */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Call Duration</span>
              <span className="font-mono font-semibold text-white">
                {formatCallDuration(call.duration_seconds)}
              </span>
            </div>

            {/* Call Outcome */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Call Outcome</span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${outcomeStyle.container}`}
              >
                {effectiveOutcome?.label}
              </span>
            </div>

            {/* Call ID (shortened with copy button) */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Call ID</span>
              <div className="flex items-center space-x-1.5 font-mono text-slate-300">
                <span>{formatShortCallId(call.system_call_id, call.id)}</span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                  title="Copy full Call ID"
                  aria-label="Copy full Call ID"
                >
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Dialer Type */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">Dialer Type</span>
              <span className="font-medium text-slate-200">
                {call.call_source === "auto_dialer" ? "Auto Dialer" : "Manual"}
              </span>
            </div>

            {/* Disposition (only when present) */}
            {call.disposition && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">Disposition</span>
                <span className="font-medium text-slate-200">{call.disposition}</span>
              </div>
            )}

            {/* Notes (only when present) */}
            {call.notes && (
              <div className="pt-2 border-t border-slate-800/80">
                <span className="text-slate-400 font-medium block mb-1">Notes</span>
                <p className="text-slate-300 bg-[#0A1120] p-2.5 rounded-xl border border-slate-800 text-[11px] leading-relaxed">
                  {call.notes}
                </p>
              </div>
            )}

            {/* Why it didn't connect (only when present) */}
            {call.not_connected_reason && (
              <div className="flex items-start justify-between pt-1">
                <span className="text-slate-400 font-medium">
                  Why it didn&apos;t connect
                </span>
                <span className="font-medium text-amber-400/90 text-right italic">
                  {call.not_connected_reason}
                </span>
              </div>
            )}
          </div>

          {/* Call Recording Section (only when has_recording and can_play_recordings) */}
          {call.has_recording && canPlayRecordings && (
            <div className="space-y-3 pt-3 border-t border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Call Recording</span>
                <span className="text-[11px] text-slate-400 font-mono">
                  {formatCallDuration(call.duration_seconds)}
                </span>
              </div>

              {recordingError ? (
                <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300 flex items-center justify-between">
                  <span>{recordingError}</span>
                  <button
                    type="button"
                    onClick={() => fetchRecording(false)}
                    className="text-xs font-semibold text-blue-400 hover:underline cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                /* Custom Audio Player Controls */
                <div className="p-3 rounded-2xl bg-[#090F1E] border border-slate-700/60 space-y-2.5 shadow-inner">
                  <div className="flex items-center space-x-3">
                    {/* Play / Pause circular button */}
                    <button
                      type="button"
                      onClick={togglePlay}
                      disabled={recordingLoading}
                      className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-600/40 transition-all cursor-pointer disabled:opacity-50"
                      aria-label={isPlaying ? "Pause audio" : "Play audio"}
                    >
                      {recordingLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>

                    {/* Elapsed / Total Time */}
                    <span className="font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      {formatCallDuration(currentTime)} / {formatCallDuration(duration)}
                    </span>

                    {/* Seek Slider */}
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={currentTime}
                      onChange={handleSeek}
                      className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                      aria-label="Seek recording"
                    />

                    {/* Volume Mute */}
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="p-1 text-slate-400 hover:text-white transition-colors"
                      aria-label={isMuted ? "Unmute" : "Mute"}
                    >
                      {isMuted ? (
                        <VolumeX className="w-4 h-4 text-red-400" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>

                    {/* Speed selector (0.75x, 1x, 1.25x, 1.5x, 2x) */}
                    <div className="flex items-center space-x-1">
                      {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleSpeedChange(s)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                            playbackSpeed === s
                              ? "bg-blue-600 text-white"
                              : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          {s}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Blue View Sentiment Analysis Button matching screenshot */}
              <div className="relative group/sentiment">
                <button
                  type="button"
                  onClick={() => onViewAnalysis(call)}
                  disabled={!canAnalyze}
                  className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs flex items-center justify-between transition-all ${
                    canAnalyze
                      ? "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 cursor-pointer"
                      : "bg-[#090F1E]/50 border border-slate-800 text-slate-500 cursor-not-allowed"
                  }`}
                  aria-label="View Sentiment Analysis"
                >
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-blue-200" />
                    <span>View Sentiment Analysis</span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-blue-200" />
                </button>

                {!canAnalyze && (
                  <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover/sentiment:block whitespace-nowrap rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-[11px] text-amber-300 shadow-xl z-50">
                    Sentiment analysis is on the Gold plan
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quick Actions matching spec:
              "Quick actions: Download (route 5 with download=true) and, only if a Leads page exists, View Lead (using lead.id). No Add Note. No Agent Extension or Device rows." */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <span className="text-xs font-semibold text-white block">Quick Actions</span>
            <div className="grid grid-cols-2 gap-2">
              {/* 1. View Lead (enabled only if lead exists) */}
              <button
                type="button"
                onClick={handleViewLead}
                disabled={!call.lead?.id}
                className="p-3 rounded-xl bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/60 text-slate-300 hover:text-white flex flex-col items-center justify-center space-y-1.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-inner"
              >
                <User className="w-4 h-4 text-blue-400" />
                <span className="text-[11px] font-medium">View Lead</span>
              </button>

              {/* 2. Download (route 5 with download=true) */}
              <button
                type="button"
                onClick={handleQuickDownload}
                disabled={!call.has_recording || !canPlayRecordings || singleDownloading}
                className="p-3 rounded-xl bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/60 text-slate-300 hover:text-white flex flex-col items-center justify-center space-y-1.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-inner"
              >
                {singleDownloading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                ) : (
                  <Download className="w-4 h-4 text-blue-400" />
                )}
                <span className="text-[11px] font-medium">Download</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
