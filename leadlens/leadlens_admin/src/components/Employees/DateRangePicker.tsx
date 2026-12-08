"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { RangePreset, DateRangeState } from "@/types/employee";
import {
  formatISTDate,
  getTodayIST,
  subtractDaysIST,
  getDaysDifference,
} from "@/lib/date-utils";
import { formatDateDisplay } from "@/lib/formatters";

interface DateRangePickerProps {
  range: DateRangeState;
  onChange: (next: DateRangeState) => void;
  className?: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

export function DateRangePicker({
  range,
  onChange,
  className = "",
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<RangePreset>(range.preset);
  const [customFrom, setCustomFrom] = useState(range.from);
  const [customTo, setCustomTo] = useState(range.to);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => getTodayIST(), []);

  // Calendar month/year navigation
  const [viewYear, setViewYear] = useState<number>(() => {
    if (range.to) {
      const y = parseInt(range.to.slice(0, 4), 10);
      if (!isNaN(y)) return y;
    }
    return parseInt(today.slice(0, 4), 10);
  });

  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (range.to) {
      const m = parseInt(range.to.slice(5, 7), 10) - 1;
      if (!isNaN(m) && m >= 0 && m < 12) return m;
    }
    return parseInt(today.slice(5, 7), 10) - 1;
  });

  useEffect(() => {
    setActiveTab(range.preset);
    setCustomFrom(range.from);
    setCustomTo(range.to);
    if (range.to) {
      const y = parseInt(range.to.slice(0, 4), 10);
      const m = parseInt(range.to.slice(5, 7), 10) - 1;
      if (!isNaN(y)) setViewYear(y);
      if (!isNaN(m) && m >= 0 && m < 12) setViewMonth(m);
    }
  }, [range]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setErrorMsg(null);
        setHoveredDate(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setErrorMsg(null);
        setHoveredDate(null);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleApplyPreset = (preset: RangePreset) => {
    setActiveTab(preset);
    let f = today;
    let t = today;
    if (preset === "today") {
      f = today;
      t = today;
    } else if (preset === "yesterday") {
      f = subtractDaysIST(today, 1);
      t = f;
    } else if (preset === "7d") {
      f = subtractDaysIST(today, 6);
      t = today;
    } else if (preset === "30d") {
      f = subtractDaysIST(today, 29);
      t = today;
    }
    setCustomFrom(f);
    setCustomTo(t);

    const y = parseInt(t.slice(0, 4), 10);
    const m = parseInt(t.slice(5, 7), 10) - 1;
    if (!isNaN(y)) setViewYear(y);
    if (!isNaN(m)) setViewMonth(m);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startDayOfWeek = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const days: {
      dateString: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
    }[] = [];

    // Leading days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
      const dateStr = `${prevY}-${String(prevM + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      days.push({
        dateString: dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === today,
      });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      days.push({
        dateString: dateStr,
        dayNumber: i,
        isCurrentMonth: true,
        isToday: dateStr === today,
      });
    }

    // Trailing days
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextM = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
      const dateStr = `${nextY}-${String(nextM + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      days.push({
        dateString: dateStr,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: dateStr === today,
      });
    }

    return days;
  }, [viewYear, viewMonth, today]);

  const handleDateClick = (dateStr: string) => {
    setActiveTab("custom");
    setErrorMsg(null);
    if (!customFrom || (customFrom && customTo)) {
      setCustomFrom(dateStr);
      setCustomTo("");
      setHoveredDate(null);
    } else {
      if (dateStr < customFrom) {
        setCustomTo(customFrom);
        setCustomFrom(dateStr);
      } else {
        setCustomTo(dateStr);
      }
      setHoveredDate(null);
    }
  };

  const isSelectedStart = (d: string) => customFrom === d;
  const isSelectedEnd = (d: string) => customTo === d;

  const isInRange = (d: string) => {
    if (customFrom && customTo) {
      const minD = customFrom < customTo ? customFrom : customTo;
      const maxD = customFrom < customTo ? customTo : customFrom;
      return d >= minD && d <= maxD;
    }
    if (customFrom && !customTo && hoveredDate) {
      const minD = customFrom < hoveredDate ? customFrom : hoveredDate;
      const maxD = customFrom < hoveredDate ? hoveredDate : customFrom;
      return d >= minD && d <= maxD;
    }
    return false;
  };

  const handleApplyCustom = () => {
    if (!customFrom) {
      setErrorMsg("Please select a date range.");
      return;
    }
    const start = customFrom <= (customTo || customFrom) ? customFrom : (customTo || customFrom);
    const end = customFrom <= (customTo || customFrom) ? (customTo || customFrom) : customFrom;
    const days = getDaysDifference(start, end);
    if (days > 366) {
      setErrorMsg("Maximum allowed date range is 366 days.");
      return;
    }
    setErrorMsg(null);
    onChange({ preset: activeTab, from: start, to: end });
    setIsOpen(false);
  };

  const daysSelected =
    customFrom && customTo
      ? Math.max(1, getDaysDifference(customFrom <= customTo ? customFrom : customTo, customFrom <= customTo ? customTo : customFrom))
      : 1;

  const [openUpward, setOpenUpward] = useState<boolean>(false);
  const [maxHeightStyle, setMaxHeightStyle] = useState<number | undefined>(undefined);
  const [horizontalShift, setHorizontalShift] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      const shouldOpenUp = spaceBelow < 390 && spaceAbove > spaceBelow;
      setOpenUpward(shouldOpenUp);

      const availableSpace = shouldOpenUp ? spaceAbove : spaceBelow;
      const calculatedMaxHeight = Math.max(260, Math.min(availableSpace, 450));
      setMaxHeightStyle(calculatedMaxHeight);

      // Prevent horizontal overflow beyond viewport edges
      const popoverWidth = 350;
      if (rect.right - popoverWidth < 12) {
        setHorizontalShift({ left: 0, right: "auto" });
      } else {
        setHorizontalShift({});
      }
    }
  }, [isOpen]);

  const presets = [
    { label: "Today", key: "today" as const, getRange: () => [today, today] },
    { label: "Yesterday", key: "yesterday" as const, getRange: () => [subtractDaysIST(today, 1), subtractDaysIST(today, 1)] },
    { label: "Last 7 days", key: "7d" as const, getRange: () => [subtractDaysIST(today, 6), today] },
    { label: "Last 30 days", key: "30d" as const, getRange: () => [subtractDaysIST(today, 29), today] },
  ];

  return (
    <div className={`relative flex items-center space-x-2 ${className}`} ref={containerRef}>
      {/* Date Pill */}
      <div className="themed-date-trigger hidden sm:flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-[#091224] border border-slate-700/60 text-slate-300 text-xs font-semibold shadow-inner">
        <Calendar className="w-3.5 h-3.5 text-blue-400" />
        <span>
          {formatDateDisplay(range.from)} – {formatDateDisplay(range.to)}
        </span>
      </div>

      {/* Preset Dropdown Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="themed-date-trigger flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-[#0E1A33] hover:bg-[#132347] border border-blue-500/30 text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
        aria-label="Select date range preset"
      >
        <span className="truncate capitalize">{activeTab === "7d" ? "Last 7 days" : activeTab === "30d" ? "Last 30 days" : activeTab}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown Menu & Custom Range Popover */}
      {isOpen && (
        <div
          onWheel={(e) => {
            e.stopPropagation();
          }}
          style={{
            maxHeight: maxHeightStyle ? `${maxHeightStyle}px` : undefined,
            ...horizontalShift,
          }}
          className={`themed-calendar-popover absolute ${
            horizontalShift.left !== undefined ? "" : "right-0"
          } ${
            openUpward ? "bottom-full mb-2" : "top-full mt-2"
          } w-[340px] sm:w-[360px] overflow-y-auto overscroll-contain bg-[#091226] border border-blue-500/30 rounded-2xl shadow-2xl shadow-black/90 z-[9999] p-3 space-y-2 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl ring-1 ring-blue-500/20 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-blue-500/30 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent`}
        >
          {/* Header */}
          <div className="text-xs font-bold text-white tracking-wide pb-2 border-b border-slate-800/90 flex items-center justify-between">
            <span>Date Range</span>
            <span className="text-[10px] text-blue-300 font-mono bg-blue-950/60 border border-blue-500/30 px-2 py-0.5 rounded-full">
              Asia/Kolkata
            </span>
          </div>

          {/* Current Selection Indicators */}
          <div className="flex items-center space-x-2">
            <div className="flex-1 bg-[#050C1B] border border-blue-500/30 rounded-xl p-2.5 text-xs shadow-inner">
              <label className="text-[9px] text-blue-400 block font-bold uppercase tracking-wider">START</label>
              <div className="text-white font-bold font-mono text-xs mt-0.5">
                {customFrom ? formatDateDisplay(customFrom) : "Select date"}
              </div>
            </div>
            <span className="text-blue-400/80 font-bold">–</span>
            <div className="flex-1 bg-[#050C1B] border border-blue-500/30 rounded-xl p-2.5 text-xs shadow-inner">
              <label className="text-[9px] text-blue-400 block font-bold uppercase tracking-wider">END</label>
              <div className="text-white font-bold font-mono text-xs mt-0.5">
                {customTo ? formatDateDisplay(customTo) : "Select date"}
              </div>
            </div>
          </div>

          {/* Quick Presets Grid */}
          <div className="flex flex-wrap gap-1.5 pb-1">
            {presets.map((p) => {
              const [f, t] = p.getRange();
              const isMatch = activeTab === p.key || (customFrom === f && customTo === t);
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleApplyPreset(p.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isMatch
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/40 border border-blue-400/50"
                      : "bg-[#0C1935] text-slate-300 hover:bg-[#142852] hover:text-white border border-blue-500/20 hover:border-blue-400/40"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Month & Year Navigator */}
          <div className="flex items-center justify-between pt-1 pb-1 border-t border-slate-800/80">
            <button
              type="button"
              onClick={prevMonth}
              className="w-7 h-7 rounded-xl bg-[#0C1935] hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/20 flex items-center justify-center transition cursor-pointer shadow-sm"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-white tracking-wide">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              className="w-7 h-7 rounded-xl bg-[#0C1935] hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/20 flex items-center justify-center transition cursor-pointer shadow-sm"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="text-[10px] font-bold uppercase tracking-wider text-cyan-400/90 py-0.5">
                {wd}
              </div>
            ))}
          </div>

          {/* Days Matrix */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((item, idx) => {
              const start = isSelectedStart(item.dateString);
              const end = isSelectedEnd(item.dateString);
              const inRange = isInRange(item.dateString);

              let bgClass = "hover:bg-[#122448] text-slate-200";
              if (!item.isCurrentMonth) {
                bgClass = "text-slate-600 hover:text-slate-400";
              }

              if (start || end) {
                bgClass = "bg-gradient-to-r from-blue-600 to-blue-500 text-white font-extrabold shadow-md shadow-blue-500/40 rounded-xl ring-2 ring-blue-400/60 scale-105";
              } else if (inRange) {
                bgClass = "bg-blue-900/40 text-cyan-200 font-bold rounded-lg border-y border-blue-500/20";
              }

              return (
                <button
                  key={`${item.dateString}-${idx}`}
                  type="button"
                  onClick={() => handleDateClick(item.dateString)}
                  onMouseEnter={() => {
                    if (customFrom && !customTo) {
                      setHoveredDate(item.dateString);
                    }
                  }}
                  className={`h-8 w-full rounded-xl text-xs flex flex-col items-center justify-center relative transition-all cursor-pointer ${bgClass} ${
                    item.isToday && !start && !end ? "ring-1.5 ring-cyan-400/80 text-cyan-300 font-bold bg-cyan-950/20" : ""
                  }`}
                >
                  <span>{item.dayNumber}</span>
                  {item.isToday && !start && !end && (
                    <span className="w-1 h-1 rounded-full bg-cyan-400 absolute bottom-1" />
                  )}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="flex items-center space-x-1.5 text-xs text-red-400 bg-red-950/40 border border-red-500/30 px-3 py-1.5 rounded-xl">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="sticky bottom-0 bg-[#091226] pt-2 pb-0.5 border-t border-slate-800/80 -mx-3 -mb-3 px-3 flex items-center justify-between z-10 shadow-lg">
            <span className="text-xs text-slate-300 font-medium">
              <span className="text-cyan-400 font-bold">{daysSelected}</span> {daysSelected === 1 ? "day" : "days"} selected
            </span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setErrorMsg(null);
                }}
                className="px-3.5 py-1.5 rounded-xl border border-slate-700/80 bg-[#0C1935] hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyCustom}
                disabled={!customFrom}
                className="px-5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-600/40 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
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
