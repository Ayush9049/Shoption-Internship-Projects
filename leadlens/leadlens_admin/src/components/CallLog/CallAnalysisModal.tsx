"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Sparkles,
  Loader2,
  AlertCircle,
  ChevronDown,
  RotateCcw,
  Check,
} from "lucide-react";
import {
  CallLogItem,
  TranscribeAndAnalyzeResponse,
} from "@/types/call-log";
import { runCallAnalysis, getCachedAnalysis } from "@/lib/call-log-api";
import {
  formatISTDate,
  formatCallDuration,
} from "@/lib/date-utils";
import {
  getSentimentStyle,
  formatSpeakerMode,
  cleanTrim,
  getCallLogContactTag,
} from "@/lib/call-log-utils";

interface CallAnalysisModalProps {
  isOpen: boolean;
  call: CallLogItem | null;
  onClose: () => void;
}

export function CallAnalysisModal({
  isOpen,
  call,
  onClose,
}: CallAnalysisModalProps) {
  const [loading, setLoading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [analysisResult, setAnalysisResult] = useState<TranscribeAndAnalyzeResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessingOpen, setIsProcessingOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  // Focus trap & Escape key
  useEffect(() => {
    if (!isOpen) return;

    previousActiveElementRef.current = document.activeElement as HTMLElement;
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
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousActiveElementRef.current) {
        previousActiveElementRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  // Execute Analysis
  const executeAnalysis = async (forceRefresh: boolean = false) => {
    if (!call) return;

    // Check in-memory cache first if not forcing refresh
    if (!forceRefresh) {
      const cached = getCachedAnalysis(call.id);
      if (cached) {
        setAnalysisResult(cached);
        setLoading(false);
        setErrorMsg(null);
        return;
      }
    }

    // Cancel any previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    setElapsedSeconds(0);

    // Elapsed timer
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    try {
      const result = await runCallAnalysis(call.id, forceRefresh, controller.signal);
      setAnalysisResult(result);
      setErrorMsg(null);
    } catch (err: any) {
      if (controller.signal.aborted) return;

      let msg = "The analysis failed. Try again";
      if (err.code === "FEATURE_NOT_IN_PLAN" || err.status === 402) {
        msg = "Sentiment analysis is not enabled on this plan.";
      } else if (err.code === "NO_RECORDING" || err.status === 404) {
        msg = "No audio recording found for this call.";
      } else if (err.code === "RATE_LIMITED" || err.status === 429) {
        msg = "Please wait a minute and try again";
      } else if (err.code === "ANALYSIS_NETWORK_ERROR") {
        msg = "Couldn't reach the analysis service";
      } else if (err.code === "ANALYSIS_REJECTED") {
        msg = "The analysis service rejected this request";
      } else if (err.code === "TIMEOUT") {
        msg = "This is taking longer than usual";
      } else if (err.message) {
        msg = err.message;
      }
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  useEffect(() => {
    if (isOpen && call) {
      executeAnalysis(false);
    } else {
      // Abort in flight request when modal closes
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setLoading(false);
      setElapsedSeconds(0);
      setAnalysisResult(null);
      setErrorMsg(null);
      setIsProcessingOpen(false);
    }
  }, [isOpen, call?.id]);

  if (!isOpen || !call) return null;

  // Contact tag & subtitle details
  const contactTag = getCallLogContactTag(call);

  // Sentiment fields filtering: show only trimmed non-blank values
  const sentiment = analysisResult?.sentiment_analysis;
  const overallSentiment = cleanTrim(sentiment?.overall_sentiment);
  const customerSentiment = cleanTrim(sentiment?.customer_sentiment);
  const agentTone = cleanTrim(sentiment?.agent_tone);
  const resolutionStatus = cleanTrim(sentiment?.resolution_status);
  const summary50Words = cleanTrim(sentiment?.summary_50_words);

  const hasAnySentimentField = Boolean(
    overallSentiment || customerSentiment || agentTone || resolutionStatus || summary50Words
  );

  const overallStyle = getSentimentStyle(overallSentiment);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        ref={modalRef}
        className="mirror-glass-card rounded-2xl max-w-xl w-full border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] z-50"
        role="dialog"
        aria-modal="true"
        aria-labelledby="analysis-modal-title"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 flex items-start justify-between bg-[#080E1C]/80">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-blue-400 shrink-0" />
              <h3 id="analysis-modal-title" className="text-base font-bold text-white">
                Call Analysis
              </h3>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-400">
              <span className="font-semibold text-slate-300">{call.employee.full_name}</span>
              <span>·</span>
              <span className={`font-semibold ${contactTag.textClass}`}>
                {contactTag.displayName || call.phone_number}
              </span>
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold whitespace-nowrap ${contactTag.badgeClass}`}
              >
                {contactTag.tag}
              </span>
              {contactTag.displayName && (
                <span className="font-mono text-slate-400 text-[11px]">
                  ({call.phone_number})
                </span>
              )}
              <span>·</span>
              <span className="font-mono text-slate-400">{formatISTDate(call.call_timestamp)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ml-3"
            aria-label="Close analysis modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* 1. Loading State */}
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-bold text-blue-300">
                  {elapsedSeconds}s
                </span>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  Transcribing and analyzing
                </p>
                <p className="text-xs text-slate-400">
                  This usually takes under a minute. ({elapsedSeconds}s elapsed)
                </p>
              </div>
            </div>
          )}

          {/* 2. Error State with Retry */}
          {!loading && errorMsg && (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-red-950/40 border border-red-500/30 flex items-center justify-center text-red-400">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm">
                <p className="text-sm font-semibold text-white">Analysis Unavailable</p>
                <p className="text-xs text-slate-400">{errorMsg}</p>
              </div>
              <button
                type="button"
                onClick={() => executeAnalysis(true)}
                className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry Analysis</span>
              </button>
            </div>
          )}

          {/* 3. Successful Results */}
          {!loading && !errorMsg && analysisResult && (
            <div className="space-y-5">
              {/* Overall Sentiment Chip */}
              {overallSentiment && (
                <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                  <span className="text-xs font-semibold text-slate-300">
                    Overall Sentiment
                  </span>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${overallStyle.container}`}
                  >
                    {overallStyle.badgeText}
                  </span>
                </div>
              )}

              {/* Labeled Rows: Customer sentiment, Agent tone, Resolution status */}
              <div className="space-y-2.5 text-xs">
                {customerSentiment && (
                  <div className="flex items-start justify-between">
                    <span className="text-slate-400 font-medium">Customer Sentiment</span>
                    <span className="font-semibold text-white text-right">
                      {customerSentiment}
                    </span>
                  </div>
                )}

                {agentTone && (
                  <div className="flex items-start justify-between">
                    <span className="text-slate-400 font-medium">Agent Tone</span>
                    <span className="font-semibold text-white text-right">{agentTone}</span>
                  </div>
                )}

                {resolutionStatus && (
                  <div className="flex items-start justify-between">
                    <span className="text-slate-400 font-medium">Resolution Status</span>
                    <span className="font-semibold text-white text-right">
                      {resolutionStatus}
                    </span>
                  </div>
                )}
              </div>

              {/* Summary Paragraph */}
              {summary50Words && (
                <div className="space-y-1.5 p-3.5 rounded-xl bg-[#080E1C] border border-slate-800 text-xs">
                  <span className="font-semibold text-slate-300 block text-[11px] uppercase tracking-wider">
                    Executive Summary
                  </span>
                  <p className="text-slate-300 leading-relaxed">{summary50Words}</p>
                </div>
              )}

              {/* Audio & Language Details */}
              <div className="p-3.5 rounded-xl bg-[#090F1E] border border-slate-700/60 grid grid-cols-3 gap-3 text-center text-xs">
                {/* Language */}
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Language
                  </span>
                  <span className="font-semibold text-white block mt-0.5">
                    {analysisResult.detected_language || "—"}
                    {analysisResult.auto_detected && (
                      <span className="text-[10px] text-slate-400 block font-normal">
                        (auto-detected)
                      </span>
                    )}
                  </span>
                </div>

                {/* Audio Length */}
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Audio Length
                  </span>
                  <span className="font-semibold font-mono text-white block mt-0.5">
                    {formatCallDuration(analysisResult.audio_duration_sec)}
                  </span>
                </div>

                {/* Audio Channels */}
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Channels
                  </span>
                  <span className="font-semibold text-white block mt-0.5">
                    {formatSpeakerMode(analysisResult.speaker_mode)}
                  </span>
                </div>
              </div>

              {/* All Sentiment Fields Blank Notice */}
              {!hasAnySentimentField && (
                <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60 text-xs text-slate-400 text-center">
                  The analysis didn&apos;t return any sentiment details for this call.
                </div>
              )}

              {/* Collapsed Processing Details Accordion */}
              {analysisResult.timing && (
                <div className="pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setIsProcessingOpen(!isProcessingOpen)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer py-1"
                  >
                    <span>Processing details</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isProcessingOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isProcessingOpen && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#070D1A] border border-slate-800 space-y-2 text-xs">
                      {analysisResult.timing.stt_latency_sec !== undefined && (
                        <div className="flex items-center justify-between text-slate-300">
                          <span className="text-slate-400">Speech-to-text time</span>
                          <span className="font-mono">
                            {analysisResult.timing.stt_latency_sec.toFixed(2)}s
                          </span>
                        </div>
                      )}
                      {analysisResult.timing.ai_latency_sec !== undefined && (
                        <div className="flex items-center justify-between text-slate-300">
                          <span className="text-slate-400">AI analysis time</span>
                          <span className="font-mono">
                            {analysisResult.timing.ai_latency_sec.toFixed(2)}s
                          </span>
                        </div>
                      )}
                      {analysisResult.timing.total_pipeline_sec !== undefined && (
                        <div className="flex items-center justify-between text-slate-300">
                          <span className="text-slate-400">Total pipeline time</span>
                          <span className="font-mono font-semibold text-blue-300">
                            {analysisResult.timing.total_pipeline_sec.toFixed(2)}s
                          </span>
                        </div>
                      )}
                      {sentiment?.ai_model && (
                        <div className="flex items-center justify-between text-slate-300">
                          <span className="text-slate-400">AI Model</span>
                          <span className="font-mono">{sentiment.ai_model}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-[#080E1C]/80 flex items-center justify-end space-x-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Cancel
          </button>
          {!loading && errorMsg && (
            <button
              type="button"
              onClick={() => executeAnalysis(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
