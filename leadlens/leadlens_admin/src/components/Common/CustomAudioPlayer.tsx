"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Loader2,
} from "lucide-react";

interface CustomAudioPlayerProps {
  src: string;
  initialDuration?: number;
  className?: string;
  autoPlay?: boolean;
}

export function CustomAudioPlayer({
  src,
  initialDuration = 0,
  className = "",
  autoPlay = false,
}: CustomAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initialDuration);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Dragging / Scrubbing state to prevent timeUpdate from resetting thumb position
  const [isDragging, setIsDragging] = useState(false);
  const [dragValue, setDragValue] = useState(0);

  // Route external URLs (e.g. Azure Blob, S3) through our Range-enabled stream proxy
  const resolvedSrc = useMemo(() => {
    if (!src) return "";
    if (src.startsWith("/") || src.startsWith("blob:") || src.startsWith("data:")) {
      return src;
    }
    return `/api/call-recording/stream?url=${encodeURIComponent(src)}`;
  }, [src]);

  // Keep dragValue in sync when not dragging
  useEffect(() => {
    if (!isDragging) {
      setDragValue(currentTime);
    }
  }, [currentTime, isDragging]);

  // Sync initial duration if passed
  useEffect(() => {
    if (initialDuration > 0 && (!duration || duration <= 0)) {
      setDuration(initialDuration);
    }
  }, [initialDuration, duration]);

  // Reset player state when audio source changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDragValue(0);
    setIsDragging(false);
    setHasError(false);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.muted = isMuted;
    }
  }, [src]);

  // Pause when other audios start playing on the page
  useEffect(() => {
    const handleOtherAudioPlay = (e: Event) => {
      const customEvent = e as CustomEvent<{ sourceAudio: HTMLAudioElement }>;
      if (audioRef.current && customEvent.detail?.sourceAudio !== audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };

    window.addEventListener("leadlens:audio_play", handleOtherAudioPlay);
    return () => {
      window.removeEventListener("leadlens:audio_play", handleOtherAudioPlay);
    };
  }, []);

  const formatTime = (secs: number) => {
    if (!secs || isNaN(secs) || secs < 0) return "00:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !src) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      setIsLoading(true);
      window.dispatchEvent(
        new CustomEvent("leadlens:audio_play", { detail: { sourceAudio: audio } })
      );

      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsLoading(false);
        })
        .catch((err) => {
          console.warn("Audio play failed:", err);
          setIsPlaying(false);
          setIsLoading(false);
        });
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current && !isDragging) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      const audioDuration = audioRef.current.duration;
      if (audioDuration && !isNaN(audioDuration) && isFinite(audioDuration)) {
        setDuration(audioDuration);
      }
      setIsLoading(false);
    }
  };

  // Commit seek to audio element
  const commitSeek = (targetTime: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDur = duration > 0 ? duration : (audio.duration || initialDuration || 100);
    const clamped = Math.max(0, Math.min(maxDur, targetTime));
    setCurrentTime(clamped);
    setDragValue(clamped);
    try {
      if ("fastSeek" in audio && typeof (audio as any).fastSeek === "function") {
        (audio as any).fastSeek(clamped);
      } else {
        audio.currentTime = clamped;
      }
    } catch (err) {
      console.warn("Failed to seek audio:", err);
    }
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setDragValue(val);
  };

  const handleSeekCommit = (val: number) => {
    setIsDragging(false);
    commitSeek(val);
  };

  // Forward (+10s) or Rewind (-10s)
  const handleSkip = (seconds: number) => {
    const baseTime = isDragging ? dragValue : currentTime;
    commitSeek(baseTime + seconds);
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const cycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2];
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    const nextSpeed = speeds[nextIdx];
    setPlaybackRate(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  const displayTime = isDragging ? dragValue : currentTime;
  const effectiveDuration = duration > 0 ? duration : (initialDuration || 100);
  const progressPercent = effectiveDuration > 0
    ? Math.min(100, Math.max(0, (displayTime / effectiveDuration) * 100))
    : 0;

  return (
    <div
      className={`flex items-center gap-2 sm:gap-2.5 p-2 px-3 rounded-xl bg-slate-900/90 dark:bg-[#070D19]/90 border border-slate-700/60 dark:border-slate-800 text-slate-200 shadow-sm transition-all ${className}`}
    >
      <audio
        ref={audioRef}
        src={resolvedSrc}
        preload="auto"
        autoPlay={autoPlay}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={handleLoadedMetadata}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => {
          setIsLoading(false);
          setHasError(false);
        }}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
          setDragValue(0);
        }}
      />

      {/* Play / Pause circular button */}
      <button
        type="button"
        onClick={togglePlay}
        disabled={!src || hasError}
        className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-600/30 transition-transform active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        title={isPlaying ? "Pause" : "Play"}
        aria-label={isPlaying ? "Pause audio" : "Play audio"}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </button>

      {/* Rewind -10s */}
      <button
        type="button"
        onClick={() => handleSkip(-10)}
        disabled={!src || hasError}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
        title="Rewind 10 seconds"
        aria-label="Rewind 10 seconds"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>

      {/* Forward +10s */}
      <button
        type="button"
        onClick={() => handleSkip(10)}
        disabled={!src || hasError}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
        title="Forward 10 seconds"
        aria-label="Forward 10 seconds"
      >
        <RotateCw className="w-3.5 h-3.5" />
      </button>

      {/* Elapsed / Total Duration Timestamp */}
      <span className="font-mono text-[11px] text-slate-300 select-none whitespace-nowrap min-w-[70px]">
        {formatTime(displayTime)} / {formatTime(duration || initialDuration)}
      </span>

      {/* Interactive Seek Range Slider with Dynamic Progress Fill */}
      <div className="flex-1 flex items-center min-w-[100px]">
        <input
          type="range"
          min={0}
          max={effectiveDuration}
          step="0.1"
          value={displayTime}
          onMouseDown={() => setIsDragging(true)}
          onTouchStart={() => setIsDragging(true)}
          onChange={handleSeekChange}
          onMouseUp={(e) => handleSeekCommit(parseFloat(e.currentTarget.value))}
          onTouchEnd={(e) => handleSeekCommit(parseFloat(e.currentTarget.value))}
          onKeyUp={(e) => handleSeekCommit(parseFloat(e.currentTarget.value))}
          disabled={!src || hasError}
          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-blue-500 bg-slate-700/80 disabled:opacity-50"
          style={{
            background: `linear-gradient(to right, #3b82f6 ${progressPercent}%, rgba(51, 65, 85, 0.7) ${progressPercent}%)`,
          }}
          aria-label="Audio seek bar"
        />
      </div>

      {/* Speed Rate Toggle (1x, 1.25x, 1.5x, 2x) */}
      <button
        type="button"
        onClick={cycleSpeed}
        disabled={!src || hasError}
        className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/70 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
        title="Playback Speed"
      >
        {playbackRate}x
      </button>

      {/* Volume Mute Toggle */}
      <button
        type="button"
        onClick={toggleMute}
        disabled={!src || hasError}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
        title={isMuted ? "Unmute" : "Mute"}
        aria-label={isMuted ? "Unmute" : "Mute"}
      >
        {isMuted ? (
          <VolumeX className="w-3.5 h-3.5 text-rose-400" />
        ) : (
          <Volume2 className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  );
}
