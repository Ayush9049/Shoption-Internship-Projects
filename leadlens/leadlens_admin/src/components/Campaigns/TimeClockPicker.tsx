"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Clock, ChevronUp, ChevronDown, Check, X, Sparkles } from "lucide-react";

interface TimeClockPickerProps {
  id?: string;
  label: string;
  value: string; // "HH:MM" (24h format, e.g. "09:30")
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
}

export function TimeClockPicker({
  id,
  label,
  value,
  onChange,
  required = false,
  placeholder = "Select or type time (HH:MM)",
  error,
  disabled = false,
}: TimeClockPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeView, setActiveView] = useState<"clock" | "presets">("clock");
  const [clockMode, setClockMode] = useState<"hour" | "minute">("hour");
  const containerRef = useRef<HTMLDivElement>(null);
  const nativeInputRef = useRef<HTMLInputElement>(null);

  // Parse current value into 12-hour format components
  const parsed = useMemo(() => {
    if (!value || !value.includes(":")) {
      return { hour24: 9, hour12: 9, minute: 0, period: "AM" as const };
    }
    const [hStr, mStr] = value.split(":");
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    const validH = isNaN(h) ? 9 : Math.min(23, Math.max(0, h));
    const validM = isNaN(m) ? 0 : Math.min(59, Math.max(0, m));

    let h12 = validH % 12;
    if (h12 === 0) h12 = 12;
    const period: "AM" | "PM" = validH >= 12 ? "PM" : "AM";

    return { hour24: validH, hour12: h12, minute: validM, period };
  }, [value]);

  const [selectedHour12, setSelectedHour12] = useState<number>(parsed.hour12);
  const [selectedMinute, setSelectedMinute] = useState<number>(parsed.minute);
  const [selectedPeriod, setSelectedPeriod] = useState<"AM" | "PM">(parsed.period);
  const [typedInput, setTypedInput] = useState<string>(value || "");

  // Synchronize internal state with external value changes
  useEffect(() => {
    setSelectedHour12(parsed.hour12);
    setSelectedMinute(parsed.minute);
    setSelectedPeriod(parsed.period);
    setTypedInput(value || "");
  }, [value, parsed]);

  // Convert 12h + period to 24h formatted string "HH:MM"
  const formatTo24H = (h12: number, min: number, period: "AM" | "PM"): string => {
    let h24 = h12 % 12;
    if (period === "PM") h24 += 12;
    return `${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  };

  // Close popup on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  // Handle direct manual typing
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setTypedInput(raw);

    // Validate 24h format (HH:MM or H:MM)
    const match = raw.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (match) {
      const h = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      const normalized = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      onChange(normalized);
    }
  };

  const handleInputBlur = () => {
    // If input is e.g. "9" or "930", attempt friendly correction
    const trimmed = typedInput.trim();
    if (!trimmed) {
      return;
    }
    const match = trimmed.match(/^([01]?\d|2[0-3]):?([0-5]\d)?$/);
    if (match) {
      const h = parseInt(match[1], 10);
      const m = match[2] ? parseInt(match[2], 10) : 0;
      const normalized = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      setTypedInput(normalized);
      onChange(normalized);
    } else {
      // Revert to valid value
      setTypedInput(value);
    }
  };

  // Apply hour selection
  const handleSelectHour = (h: number) => {
    setSelectedHour12(h);
    const newTime = formatTo24H(h, selectedMinute, selectedPeriod);
    setTypedInput(newTime);
    onChange(newTime);
    // Auto switch to minute view for quick 2-click flow
    setClockMode("minute");
  };

  // Apply minute selection
  const handleSelectMinute = (m: number) => {
    setSelectedMinute(m);
    const newTime = formatTo24H(selectedHour12, m, selectedPeriod);
    setTypedInput(newTime);
    onChange(newTime);
  };

  // Toggle AM / PM
  const handlePeriodToggle = (period: "AM" | "PM") => {
    setSelectedPeriod(period);
    const newTime = formatTo24H(selectedHour12, selectedMinute, period);
    setTypedInput(newTime);
    onChange(newTime);
  };

  // Minute step adjustment
  const handleAdjustMinute = (delta: number) => {
    let nextMin = (selectedMinute + delta) % 60;
    if (nextMin < 0) nextMin += 60;
    setSelectedMinute(nextMin);
    const newTime = formatTo24H(selectedHour12, nextMin, selectedPeriod);
    setTypedInput(newTime);
    onChange(newTime);
  };

  // Hour step adjustment
  const handleAdjustHour = (delta: number) => {
    let nextHour = selectedHour12 + delta;
    if (nextHour > 12) nextHour = 1;
    if (nextHour < 1) nextHour = 12;
    setSelectedHour12(nextHour);
    const newTime = formatTo24H(nextHour, selectedMinute, selectedPeriod);
    setTypedInput(newTime);
    onChange(newTime);
  };

  // Quick preset selection
  const handlePresetSelect = (time24: string) => {
    setTypedInput(time24);
    onChange(time24);
    setIsOpen(false);
  };

  // Set current time
  const handleSetCurrentTime = () => {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    const time24 = `${h}:${m}`;
    setTypedInput(time24);
    onChange(time24);
  };

  // Clock Dial Geometry
  const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const MINUTES_5 = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  // Fast business presets
  const COMMON_PRESETS = [
    { label: "09:00 AM", time: "09:00" },
    { label: "09:30 AM", time: "09:30" },
    { label: "10:00 AM", time: "10:00" },
    { label: "11:00 AM", time: "11:00" },
    { label: "01:00 PM", time: "13:00" },
    { label: "02:30 PM", time: "14:30" },
    { label: "05:00 PM", time: "17:00" },
    { label: "06:00 PM", time: "18:00" },
    { label: "07:00 PM", time: "19:00" },
    { label: "08:00 PM", time: "20:00" },
  ];

  return (
    <div className="relative" ref={containerRef}>
      <label htmlFor={id} className="text-xs font-semibold text-slate-300 block mb-1.5">
        {label} {required && <span className="text-red-400">*</span>}
      </label>

      {/* Input Group with Typing & Clock Trigger Button */}
      <div
        className={`w-full flex items-center bg-[#050C1A] border rounded-xl px-3 py-2 text-xs sm:text-sm text-white transition shadow-inner ${
          error
            ? "border-red-500/80 focus-within:border-red-500"
            : isOpen
            ? "border-blue-500 ring-1 ring-blue-500/30"
            : "border-slate-700/80 hover:border-slate-600 focus-within:border-blue-500"
        } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
      >
        {/* Clickable Clock Icon button to toggle interactive clock popover */}
        <button
          type="button"
          onClick={() => !disabled && setIsOpen(!isOpen)}
          title="Click to open visual clock time picker"
          className="text-blue-400 hover:text-blue-300 p-1 -ml-1 rounded-lg hover:bg-slate-800/60 transition cursor-pointer shrink-0"
        >
          <Clock className="w-4 h-4" />
        </button>

        {/* Direct Text Input for typing ANY custom time (e.g. 09:15, 14:45, 18:22) */}
        <input
          id={id}
          type="text"
          value={typedInput}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          disabled={disabled}
          placeholder={placeholder}
          className="flex-1 bg-transparent px-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none font-mono"
        />

        {/* 12h display badge & Native Time Picker Trigger */}
        <div className="flex items-center space-x-1.5 shrink-0">
          {value && (
            <span className="text-[11px] font-mono font-medium text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700/60">
              {parsed.hour12}:{String(parsed.minute).padStart(2, "0")} {parsed.period}
            </span>
          )}

          {/* Native Clock Trigger Fallback */}
          <input
            ref={nativeInputRef}
            type="time"
            value={value || ""}
            onChange={(e) => {
              if (e.target.value) {
                setTypedInput(e.target.value);
                onChange(e.target.value);
              }
            }}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={() => !disabled && setIsOpen(!isOpen)}
            className="p-1 text-slate-400 hover:text-slate-200 rounded-md hover:bg-slate-800 transition cursor-pointer"
            title="Toggle Clock Picker"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {error && <p className="text-[11px] text-red-400 mt-1">{error}</p>}

      {/* Interactive Visual Clock Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 sm:right-auto sm:w-[320px] mt-2 z-50 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-4 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl">
          {/* Popover Header: Large Time Display with AM/PM */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <div className="flex items-center space-x-1 font-mono">
              <button
                type="button"
                onClick={() => {
                  setActiveView("clock");
                  setClockMode("hour");
                }}
                className={`text-2xl font-bold px-2.5 py-1 rounded-xl transition cursor-pointer ${
                  clockMode === "hour" && activeView === "clock"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                    : "bg-[#0E1729] text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {String(selectedHour12).padStart(2, "0")}
              </button>
              <span className="text-xl font-bold text-slate-500 animate-pulse">:</span>
              <button
                type="button"
                onClick={() => {
                  setActiveView("clock");
                  setClockMode("minute");
                }}
                className={`text-2xl font-bold px-2.5 py-1 rounded-xl transition cursor-pointer ${
                  clockMode === "minute" && activeView === "clock"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                    : "bg-[#0E1729] text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {String(selectedMinute).padStart(2, "0")}
              </button>

              {/* AM / PM Toggle Buttons */}
              <div className="flex flex-col ml-2 space-y-1">
                <button
                  type="button"
                  onClick={() => handlePeriodToggle("AM")}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md transition cursor-pointer ${
                    selectedPeriod === "AM"
                      ? "bg-blue-500 text-white shadow"
                      : "bg-[#0E1729] text-slate-400 hover:text-white"
                  }`}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => handlePeriodToggle("PM")}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md transition cursor-pointer ${
                    selectedPeriod === "PM"
                      ? "bg-blue-500 text-white shadow"
                      : "bg-[#0E1729] text-slate-400 hover:text-white"
                  }`}
                >
                  PM
                </button>
              </div>
            </div>

            {/* View Mode Switcher: Clock vs Quick Presets */}
            <div className="flex items-center space-x-1 bg-[#0E1729] p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveView("clock")}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition cursor-pointer ${
                  activeView === "clock"
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Clock
              </button>
              <button
                type="button"
                onClick={() => setActiveView("presets")}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition cursor-pointer ${
                  activeView === "presets"
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Presets
              </button>
            </div>
          </div>

          {/* VIEW 1: Visual Interactive Circular Clock Dial */}
          {activeView === "clock" && (
            <div className="pt-3 space-y-3">
              {/* Steppers & Switcher */}
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span className="font-semibold text-slate-200">
                  Select {clockMode === "hour" ? "Hour (1-12)" : "Minute (00-59)"}
                </span>

                <div className="flex items-center space-x-1">
                  <button
                    type="button"
                    onClick={() => (clockMode === "hour" ? handleAdjustHour(-1) : handleAdjustMinute(-1))}
                    className="p-1 rounded-lg bg-[#0E1729] hover:bg-slate-800 text-slate-300 hover:text-white transition"
                    title={`Subtract 1 ${clockMode}`}
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xs text-blue-400 font-bold px-1">
                    {clockMode === "hour" ? `${selectedHour12}h` : `${selectedMinute}m`}
                  </span>
                  <button
                    type="button"
                    onClick={() => (clockMode === "hour" ? handleAdjustHour(1) : handleAdjustMinute(1))}
                    className="p-1 rounded-lg bg-[#0E1729] hover:bg-slate-800 text-slate-300 hover:text-white transition"
                    title={`Add 1 ${clockMode}`}
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Circular Clock Dial */}
              <div className="relative w-52 h-52 mx-auto rounded-full bg-[#070D1A] border border-slate-800 flex items-center justify-center shadow-inner">
                {/* Center Pivot Point */}
                <div className="w-3 h-3 rounded-full bg-blue-500 z-20 shadow-md"></div>

                {/* Clock Hand pointing to selected angle */}
                {(() => {
                  let angle = 0;
                  if (clockMode === "hour") {
                    angle = (selectedHour12 % 12) * 30; // 360 / 12 = 30 deg
                  } else {
                    angle = selectedMinute * 6; // 360 / 60 = 6 deg
                  }
                  return (
                    <div
                      className="absolute top-1/2 left-1/2 origin-bottom w-0.5 bg-blue-500 transition-transform duration-200 pointer-events-none z-10"
                      style={{
                        height: "70px",
                        transform: `translate(-50%, -100%) rotate(${angle}deg)`,
                      }}
                    >
                      <div className="w-6 h-6 rounded-full bg-blue-600/30 border border-blue-400 absolute -top-3 -left-[11px] shadow"></div>
                    </div>
                  );
                })()}

                {/* Dial Numbers: Hour Numbers (12-hour circular layout) */}
                {clockMode === "hour" &&
                  HOURS.map((h, i) => {
                    const angle = i * 30 - 90; // Start at top (12 o'clock)
                    const radius = 80;
                    const x = radius * Math.cos((angle * Math.PI) / 180);
                    const y = radius * Math.sin((angle * Math.PI) / 180);
                    const isSelected = selectedHour12 === h;

                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleSelectHour(h)}
                        style={{
                          transform: `translate(${x}px, ${y}px)`,
                        }}
                        className={`absolute w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all z-20 cursor-pointer ${
                          isSelected
                            ? "bg-blue-600 text-white shadow-lg shadow-blue-500/50 scale-110"
                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}

                {/* Dial Numbers: Minute Numbers (5-minute circular layout) */}
                {clockMode === "minute" &&
                  MINUTES_5.map((m, i) => {
                    const angle = i * 30 - 90; // Start at top (00)
                    const radius = 80;
                    const x = radius * Math.cos((angle * Math.PI) / 180);
                    const y = radius * Math.sin((angle * Math.PI) / 180);
                    const isSelected = selectedMinute === m;

                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelectMinute(m)}
                        style={{
                          transform: `translate(${x}px, ${y}px)`,
                        }}
                        className={`absolute w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono font-bold transition-all z-20 cursor-pointer ${
                          isSelected
                            ? "bg-blue-600 text-white shadow-lg shadow-blue-500/50 scale-110"
                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        {String(m).padStart(2, "0")}
                      </button>
                    );
                  })}
              </div>

              {/* Mode Toggle: Hour vs Minute buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setClockMode("hour")}
                  className={`py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    clockMode === "hour"
                      ? "bg-blue-600/20 border-blue-500/50 text-blue-300 font-bold"
                      : "bg-[#0E1729] border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Hours Dial
                </button>
                <button
                  type="button"
                  onClick={() => setClockMode("minute")}
                  className={`py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    clockMode === "minute"
                      ? "bg-blue-600/20 border-blue-500/50 text-blue-300 font-bold"
                      : "bg-[#0E1729] border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Minutes Dial
                </button>
              </div>
            </div>
          )}

          {/* VIEW 2: Quick Presets Grid */}
          {activeView === "presets" && (
            <div className="pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Popular Shift Times</span>
                <button
                  type="button"
                  onClick={handleSetCurrentTime}
                  className="text-blue-400 hover:text-blue-300 text-[11px] font-semibold flex items-center space-x-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Now</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {COMMON_PRESETS.map((p) => (
                  <button
                    key={p.time}
                    type="button"
                    onClick={() => handlePresetSelect(p.time)}
                    className={`px-3 py-2 rounded-xl text-xs font-mono transition text-left flex items-center justify-between cursor-pointer border ${
                      value === p.time
                        ? "bg-blue-600 text-white border-blue-500 shadow-md font-bold"
                        : "bg-[#0E1729] border-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    <span>{p.label}</span>
                    {value === p.time && <Check className="w-3 h-3" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Popover Footer: Clear, Now & Done */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleSetCurrentTime}
              className="text-[11px] font-semibold text-slate-400 hover:text-white transition cursor-pointer"
            >
              Set Current Time
            </button>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => {
                  setTypedInput("");
                  onChange("");
                  setIsOpen(false);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-red-400 transition cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-md shadow-blue-600/30"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
