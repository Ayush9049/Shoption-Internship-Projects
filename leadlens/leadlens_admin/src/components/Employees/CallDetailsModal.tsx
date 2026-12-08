"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Play,
  Pause,
  Download,
  RotateCcw,
  Volume2,
  VolumeX,
  AlertCircle,
  FileAudio,
  Loader2,
  Check,
  User,
  Calendar,
  Clock,
  Sparkles,
} from "lucide-react";
import { CallLogItem, CallRecordingResponse } from "@/types/employee";
import { getCallRecording } from "@/lib/employee-api";
import {
  formatISTDateTime,
  formatCallDuration,
} from "@/lib/date-utils";
import { parseEmployeeContactTag } from "@/lib/call-log-utils";
import { useSession } from "@/lib/session";

interface CallDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  call: CallLogItem | null;
  employeeName?: string;
}

export function CallDetailsModal({
  isOpen,
  onClose,
  call,
  employeeName = "Employee",
}: CallDetailsModalProps) {
  const { can, hasOrgFeature } = useSession();

  // Allowed to play recordings: can("play_recordings") && hasOrgFeature("call_recording")
  const canPlay = can("play_recordings") && hasOrgFeature("call_recording");

  // Audio Player State
  const [recording, setRecording] = useState<CallRecordingResponse | null>(null);
  const [recordingLoading, setRecordingLoading] = useState(false);
  const [recordingError, setRecordingError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [downloading, setDownloading] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  // Fetch recording when modal opens and call has recording
  const fetchRecordingData = useCallback(async () => {
    if (!call || !call.has_recording || !canPlay) return;

    setRecordingLoading(true);
    setRecordingError(null);

    try {
      const data = await getCallRecording(call.id, false);
      setRecording(data);
    } catch (err: any) {
      setRecordingError(err.message || "Failed to load recording");
    } finally {
      setRecordingLoading(false);
    }
  }, [call, canPlay]);

  useEffect(() => {
    if (isOpen && call) {
      // Save previously focused element
      previousActiveElementRef.current = document.activeElement as HTMLElement;
      fetchRecordingData();
    } else {
      // Cleanup on modal close: pause audio and restore focus
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setRecording(null);
      if (previousActiveElementRef.current) {
        previousActiveElementRef.current.focus();
      }
    }
  }, [isOpen, call, fetchRecordingData]);

  // Focus trap & Escape key listener
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Audio element events
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || call?.duration_seconds || 0);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch((e) => {
          console.warn("Audio playback failed, retrying URL fetch:", e);
          fetchRecordingData();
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

  const changeSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  const handleDownload = async () => {
    if (!call || downloading) return;
    setDownloading(true);

    try {
      const data = await getCallRecording(call.id, true);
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
      alert("Download failed: " + (err.message || "Unknown error"));
    } finally {
      setDownloading(false);
    }
  };

  if (!isOpen) return null;

  // If call not found in list
  if (!call) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
          <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
          <h3 className="text-base font-bold text-white">Call Log Not Found</h3>
          <p className="text-xs text-slate-400">
            The requested call record could not be found or has expired.
          </p>
          <button
            onClick={onClose}
            className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // Call status config
  const isPickedUp = (call.duration_seconds || 0) > 0;
  const effectiveStatus =
    call.status === "missed" && isPickedUp ? "completed" : call.status;
  const isMissed = effectiveStatus === "missed";
  const isOutgoing = call.direction === "outgoing";
  const callTitle = isMissed
    ? "Missed Call"
    : isOutgoing
    ? "Outgoing Call"
    : "Incoming Call";

  const statusLabel =
    effectiveStatus === "completed"
      ? "Answered"
      : effectiveStatus === "missed"
      ? "Missed"
      : effectiveStatus === "dropped"
      ? "Dropped"
      : effectiveStatus === "no_answer"
      ? "Not Responded"
      : "Failed";

  const statusChipColor =
    effectiveStatus === "completed"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : effectiveStatus === "missed"
      ? "bg-red-500/15 text-red-400 border-red-500/30"
      : effectiveStatus === "dropped"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : effectiveStatus === "no_answer"
      ? "bg-purple-500/15 text-purple-400 border-purple-500/30"
      : "bg-slate-800 text-slate-400 border-slate-700";

  const contactTag = parseEmployeeContactTag(call.contact_name);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-details-modal-title"
    >
      <div
        ref={modalRef}
        className="bg-[#080E1E] border border-slate-800/90 rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl relative overflow-hidden space-y-5 animate-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
          <h2 id="call-details-modal-title" className="text-base font-bold text-white tracking-tight">
            Call Details
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hero Call Card */}
        <div className="bg-[#0B152A] border border-blue-900/30 rounded-2xl p-4 flex items-center justify-between shadow-inner">
          <div className="flex items-center space-x-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                isMissed
                  ? "bg-red-500/10 border-red-500/30 text-red-400"
                  : isOutgoing
                  ? "bg-blue-500/10 border-blue-500/30 text-blue-400"
                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              }`}
            >
              {isMissed ? (
                <PhoneOff className="w-5 h-5" />
              ) : isOutgoing ? (
                <PhoneOutgoing className="w-5 h-5" />
              ) : (
                <PhoneIncoming className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {callTitle}
                </span>
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold whitespace-nowrap ${contactTag.badgeClass}`}
                >
                  {contactTag.tag}
                </span>
              </div>
              <div className="text-base font-extrabold text-white font-mono truncate">
                {call.phone_number}
              </div>
            </div>
          </div>

          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${statusChipColor}`}>
            {statusLabel}
          </span>
        </div>

        {/* Metadata Details Rows */}
        <div className="bg-[#0B1324] border border-slate-800/80 rounded-2xl p-4 divide-y divide-slate-800/60 text-xs">
          <div className="py-2.5 flex items-center justify-between">
            <span className="text-slate-400">Date &amp; Time</span>
            <span className="font-bold text-white font-mono">
              {formatISTDateTime(call.call_timestamp)}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between">
            <span className="text-slate-400">Duration</span>
            <span className="font-bold text-white font-mono">
              {formatCallDuration(call.duration_seconds)}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between">
            <span className="text-slate-400">Employee</span>
            <span className="font-bold text-slate-200">{employeeName}</span>
          </div>

          <div className="py-2.5 flex items-center justify-between">
            <span className="text-slate-400">Call Type</span>
            <span className="font-bold text-slate-200 capitalize">
              {call.direction} ({call.call_source === "auto_dialer" ? "Auto-dialer" : "Manual"})
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between">
            <span className="text-slate-400">Call Status</span>
            <span className="font-bold text-slate-200">{statusLabel}</span>
          </div>

          <div className="py-2.5 flex items-center justify-between">
            <span className="text-slate-400">Contact</span>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-white">
                {contactTag.displayName || "Unknown Contact"}
              </span>
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold whitespace-nowrap ${contactTag.badgeClass}`}
              >
                {contactTag.tag}
              </span>
            </div>
          </div>

          {call.disposition && (
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-400">Disposition</span>
              <span className="font-bold text-blue-300">{call.disposition}</span>
            </div>
          )}

          {call.notes && (
            <div className="py-2.5 space-y-1">
              <span className="text-slate-400 block">Notes</span>
              <p className="text-slate-200 bg-[#070D1A] p-2.5 rounded-xl border border-slate-800/80 leading-relaxed">
                {call.notes}
              </p>
            </div>
          )}
        </div>

        {/* Audio Recording Section */}
        {call.has_recording && canPlay ? (
          <div className="bg-[#0B1324] border border-slate-800/80 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileAudio className="w-4 h-4 text-blue-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Call Recording
                </h4>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {recording?.content_type || "audio/mpeg"}
              </span>
            </div>

            {recordingLoading ? (
              <div className="py-6 flex items-center justify-center space-x-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                <span>Loading recording stream…</span>
              </div>
            ) : recordingError ? (
              <div className="py-3 px-3.5 bg-red-950/30 border border-red-500/30 rounded-xl flex items-center justify-between text-xs text-red-300">
                <span>{recordingError}</span>
                <button
                  type="button"
                  onClick={fetchRecordingData}
                  className="px-2.5 py-1 bg-red-800/60 hover:bg-red-800 text-white rounded-lg text-[11px] font-semibold"
                >
                  Retry
                </button>
              </div>
            ) : recording?.url ? (
              <div className="space-y-3">
                {/* Native HTML5 audio element hidden; controlled via custom UI */}
                <audio
                  ref={audioRef}
                  src={
                    recording.url.startsWith("/") || recording.url.startsWith("blob:") || recording.url.startsWith("data:")
                      ? recording.url
                      : `/api/call-recording/stream?url=${encodeURIComponent(recording.url)}`
                  }
                  preload="auto"
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={handleLoadedMetadata}
                  onEnded={() => setIsPlaying(false)}
                  onError={() => {
                    console.warn("Audio error encountered, refetching URL…");
                    fetchRecordingData();
                  }}
                />

                {/* Custom Audio Controls */}
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-10 h-10 rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 transition-transform active:scale-95 cursor-pointer shrink-0"
                    aria-label={isPlaying ? "Pause recording" : "Play recording"}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>

                  <div className="flex-1 space-y-1">
                    <input
                      type="range"
                      min={0}
                      max={duration || call.duration_seconds || 100}
                      value={currentTime}
                      onChange={handleSeek}
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>{formatCallDuration(currentTime)}</span>
                      <span>{formatCallDuration(duration || call.duration_seconds)}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Speeds & Download */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-800/60">
                  <div className="flex items-center space-x-1">
                    {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => changeSpeed(spd)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                          playbackSpeed === spd
                            ? "bg-blue-600 text-white"
                            : "text-slate-400 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={downloading}
                    className="flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-[#0E1A33] hover:bg-[#132347] border border-blue-500/30 text-blue-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {downloading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Download</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="p-4 bg-[#0B1324] border border-slate-800/80 rounded-2xl text-center text-xs text-slate-500">
            No recording for this call
          </div>
        )}
      </div>
    </div>
  );
}
