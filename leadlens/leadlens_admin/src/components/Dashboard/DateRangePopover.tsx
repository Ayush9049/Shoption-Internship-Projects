"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { formatDateDisplay, getDaysDiff, subtractDays, getTodayInTimezone } from "@/lib/formatters";

interface DateRangePopoverProps {
  from: string;
  to: string;
  timezone: string;
  onApply: (from: string, to: string) => void;
  onClear?: () => void;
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

export function DateRangePopover({ from, to, timezone, onApply, onClear }: DateRangePopoverProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [tempFrom, setTempFrom] = useState<string>(from);
  const [tempTo, setTempTo] = useState<string>(to);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string>("Last 7 days");
  const popoverRef = useRef<HTMLDivElement>(null);

  const todayStr = useMemo(() => getTodayInTimezone(timezone), [timezone]);

  // Calendar month & year view
  const [viewYear, setViewYear] = useState<number>(() => {
    if (to) {
      const y = parseInt(to.slice(0, 4), 10);
      if (!isNaN(y)) return y;
    }
    return parseInt(todayStr.slice(0, 4), 10);
  });

  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (to) {
      const m = parseInt(to.slice(5, 7), 10) - 1;
      if (!isNaN(m) && m >= 0 && m < 12) return m;
    }
    return parseInt(todayStr.slice(5, 7), 10) - 1;
  });

  useEffect(() => {
    setTempFrom(from);
    setTempTo(to);
    if (to) {
      const y = parseInt(to.slice(0, 4), 10);
      const m = parseInt(to.slice(5, 7), 10) - 1;
      if (!isNaN(y)) setViewYear(y);
      if (!isNaN(m) && m >= 0 && m < 12) setViewMonth(m);
    }
  }, [from, to]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setHoveredDate(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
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

  const handleApply = () => {
    const start = tempFrom <= tempTo ? tempFrom : tempTo;
    const end = tempFrom <= tempTo ? tempTo : tempFrom;
    const days = getDaysDiff(start, end);
    if (days > 92) {
      alert("Maximum date range is 92 days.");
      return;
    }
    onApply(start, end);
    setIsOpen(false);
  };

  const applyPreset = (label: string, calcFrom: string, calcTo: string) => {
    setActivePreset(label);
    setTempFrom(calcFrom);
    setTempTo(calcTo);

    const y = parseInt(calcTo.slice(0, 4), 10);
    const m = parseInt(calcTo.slice(5, 7), 10) - 1;
    if (!isNaN(y)) setViewYear(y);
    if (!isNaN(m)) setViewMonth(m);
  };

  const presets = [
    { label: "Today", getRange: () => [todayStr, todayStr] },
    { label: "Yesterday", getRange: () => [subtractDays(todayStr, 1), subtractDays(todayStr, 1)] },
    { label: "Last 7 days", getRange: () => [subtractDays(todayStr, 6), todayStr] },
    { label: "Last 30 days", getRange: () => [subtractDays(todayStr, 29), todayStr] },
    { label: "This month", getRange: () => [`${todayStr.slice(0, 7)}-01`, todayStr] },
  ];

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
        isToday: dateStr === todayStr,
      });
    }

    // Month days
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      days.push({
        dateString: dateStr,
        dayNumber: i,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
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
        isToday: dateStr === todayStr,
      });
    }

    return days;
  }, [viewYear, viewMonth, todayStr]);

  const handleDateClick = (dateStr: string) => {
    setActivePreset("");
    if (!tempFrom || (tempFrom && tempTo)) {
      setTempFrom(dateStr);
      setTempTo("");
      setHoveredDate(null);
    } else {
      if (dateStr < tempFrom) {
        setTempTo(tempFrom);
        setTempFrom(dateStr);
      } else {
        setTempTo(dateStr);
      }
      setHoveredDate(null);
    }
  };

  const isSelectedStart = (d: string) => tempFrom === d;
  const isSelectedEnd = (d: string) => tempTo === d;

  const isInRange = (d: string) => {
    if (tempFrom && tempTo) {
      const minD = tempFrom < tempTo ? tempFrom : tempTo;
      const maxD = tempFrom < tempTo ? tempTo : tempFrom;
      return d >= minD && d <= maxD;
    }
    if (tempFrom && !tempTo && hoveredDate) {
      const minD = tempFrom < hoveredDate ? tempFrom : hoveredDate;
      const maxD = tempFrom < hoveredDate ? hoveredDate : tempFrom;
      return d >= minD && d <= maxD;
    }
    return false;
  };

  const daysSelected = tempFrom && tempTo ? getDaysDiff(tempFrom, tempTo) : 1;
  const isTooLong = daysSelected > 92;

  const [openUpward, setOpenUpward] = useState<boolean>(false);
  const [maxHeightStyle, setMaxHeightStyle] = useState<number | undefined>(undefined);
  const [horizontalShift, setHorizontalShift] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (isOpen && popoverRef.current) {
      const rect = popoverRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      const shouldOpenUp = spaceBelow < 390 && spaceAbove > spaceBelow;
      setOpenUpward(shouldOpenUp);

      const availableSpace = shouldOpenUp ? spaceAbove : spaceBelow;
      const calculatedMaxHeight = Math.max(260, Math.min(availableSpace, 450));
      setMaxHeightStyle(calculatedMaxHeight);

      // Prevent horizontal overflow
      const popoverWidth = 350;
      if (rect.left + popoverWidth > window.innerWidth - 12) {
        setHorizontalShift({ right: 0, left: "auto" });
      } else {
        setHorizontalShift({});
      }
    }
  }, [isOpen]);

  return (
    <div className="relative" ref={popoverRef}>
      {/* Date Range Selector Button */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="themed-date-trigger flex items-center space-x-2.5 px-3.5 py-2 rounded-xl bg-[#091224] border border-slate-700/60 text-slate-200 hover:border-slate-500 transition-colors text-xs font-medium cursor-pointer shadow-inner"
      >
        <Calendar className="w-4 h-4 text-blue-400 shrink-0" />
        <span>
          {formatDateDisplay(from)} – {formatDateDisplay(to)}
        </span>
        {onClear && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onClear(); }}
            title="Clear date filter"
            className="p-0.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0 ml-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Themed Date Range Popover Card */}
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
            horizontalShift.right !== undefined ? "" : "left-0"
          } ${
            openUpward ? "bottom-full mb-2" : "top-full mt-2"
          } w-[340px] sm:w-[360px] overflow-y-auto overscroll-contain bg-[#091226] border border-blue-500/30 rounded-2xl shadow-2xl shadow-black/90 z-[9999] p-3 space-y-2 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl ring-1 ring-blue-500/20 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-blue-500/30 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent`}
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/90">
            <span className="text-xs font-bold text-white tracking-wide">Date Range</span>
            <span className="text-[10px] text-blue-300 font-mono bg-blue-950/60 border border-blue-500/30 px-2 py-0.5 rounded-full">
              {timezone}
            </span>
          </div>

          {/* Current Selection Indicators */}
          <div className="flex items-center space-x-2">
            <div className="flex-1 bg-[#050C1B] border border-blue-500/30 rounded-xl p-2 text-xs shadow-inner">
              <label className="text-[9px] text-blue-400 block font-bold uppercase tracking-wider">START</label>
              <div className="text-white font-bold font-mono text-xs mt-0.5">
                {tempFrom ? formatDateDisplay(tempFrom) : "Select date"}
              </div>
            </div>
            <span className="text-blue-400/80 font-bold">–</span>
            <div className="flex-1 bg-[#050C1B] border border-blue-500/30 rounded-xl p-2 text-xs shadow-inner">
              <label className="text-[9px] text-blue-400 block font-bold uppercase tracking-wider">END</label>
              <div className="text-white font-bold font-mono text-xs mt-0.5">
                {tempTo ? formatDateDisplay(tempTo) : "Select date"}
              </div>
            </div>
          </div>

          {/* Presets Grid */}
          <div className="flex flex-wrap gap-1.5 pb-0.5">
            {presets.map((p) => {
              const [f, t] = p.getRange();
              const isMatch = activePreset === p.label || (tempFrom === f && tempTo === t);
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.label, f, t)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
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

          {/* Calendar Month Navigation */}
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

          {/* Calendar Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="text-[10px] font-bold uppercase tracking-wider text-cyan-400/90 py-0.5">
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Days Matrix */}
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
                    if (tempFrom && !tempTo) {
                      setHoveredDate(item.dateString);
                    }
                  }}
                  className={`h-7 sm:h-7.5 w-full rounded-xl text-xs flex flex-col items-center justify-center relative transition-all cursor-pointer ${bgClass} ${
                    item.isToday && !start && !end ? "ring-1.5 ring-cyan-400/80 text-cyan-300 font-bold bg-cyan-950/20" : ""
                  }`}
                >
                  <span>{item.dayNumber}</span>
                  {item.isToday && !start && !end && (
                    <span className="w-1 h-1 rounded-full bg-cyan-400 absolute bottom-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Warning / Hint */}
          {isTooLong && (
            <div className="text-[11px] text-red-400 font-semibold bg-red-500/10 p-2 rounded-xl border border-red-500/20">
              Selected range ({daysSelected} days) exceeds 92 days maximum.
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
                onClick={() => setIsOpen(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-700/80 bg-[#0C1935] hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isTooLong || !tempFrom || !tempTo}
                onClick={handleApply}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-600/40 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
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
