"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from "lucide-react";
import { formatISTDate, getTodayIST, subtractDaysIST, getDaysDifference } from "@/lib/date-utils";
import { formatDateDisplay } from "@/lib/formatters";

export interface ThemedDateRangePickerProps {
  startDate: string;
  endDate: string;
  onChange: (startDate: string, endDate: string) => void;
  placeholder?: string;
  align?: "left" | "right";
  className?: string;
  compact?: boolean;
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

export function ThemedDateRangePicker({
  startDate,
  endDate,
  onChange,
  placeholder = "Filter by date",
  align = "right",
  className = "",
  compact = false,
}: ThemedDateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const [tempStart, setTempStart] = useState<string>(startDate);
  const [tempEnd, setTempEnd] = useState<string>(endDate);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string>("");

  const todayStr = useMemo(() => getTodayIST(), []);

  // Calendar month/year navigation
  const [viewYear, setViewYear] = useState<number>(() => {
    if (endDate) {
      const y = parseInt(endDate.slice(0, 4), 10);
      if (!isNaN(y)) return y;
    }
    return parseInt(todayStr.slice(0, 4), 10);
  });

  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (endDate) {
      const m = parseInt(endDate.slice(5, 7), 10) - 1;
      if (!isNaN(m) && m >= 0 && m < 12) return m;
    }
    return parseInt(todayStr.slice(5, 7), 10) - 1;
  });

  useEffect(() => {
    setTempStart(startDate);
    setTempEnd(endDate);
    if (endDate) {
      const y = parseInt(endDate.slice(0, 4), 10);
      const m = parseInt(endDate.slice(5, 7), 10) - 1;
      if (!isNaN(y)) setViewYear(y);
      if (!isNaN(m) && m >= 0 && m < 12) setViewMonth(m);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
    if (!tempStart || (tempStart && tempEnd)) {
      setTempStart(dateStr);
      setTempEnd("");
      setHoveredDate(null);
    } else {
      if (dateStr < tempStart) {
        setTempEnd(tempStart);
        setTempStart(dateStr);
      } else {
        setTempEnd(dateStr);
      }
      setHoveredDate(null);
    }
  };

  const isSelectedStart = (d: string) => tempStart === d;
  const isSelectedEnd = (d: string) => tempEnd === d;

  const isInRange = (d: string) => {
    if (tempStart && tempEnd) {
      const minD = tempStart < tempEnd ? tempStart : tempEnd;
      const maxD = tempStart < tempEnd ? tempEnd : tempStart;
      return d >= minD && d <= maxD;
    }
    if (tempStart && !tempEnd && hoveredDate) {
      const minD = tempStart < hoveredDate ? tempStart : hoveredDate;
      const maxD = tempStart < hoveredDate ? hoveredDate : tempStart;
      return d >= minD && d <= maxD;
    }
    return false;
  };

  const presets = [
    { label: "Today", getRange: () => [todayStr, todayStr] },
    { label: "Yesterday", getRange: () => [subtractDaysIST(todayStr, 1), subtractDaysIST(todayStr, 1)] },
    { label: "Last 7 days", getRange: () => [subtractDaysIST(todayStr, 6), todayStr] },
    { label: "Last 30 days", getRange: () => [subtractDaysIST(todayStr, 29), todayStr] },
    { label: "This month", getRange: () => [`${todayStr.slice(0, 7)}-01`, todayStr] },
  ];

  const applyPreset = (label: string, f: string, t: string) => {
    setActivePreset(label);
    setTempStart(f);
    setTempEnd(t);

    const y = parseInt(t.slice(0, 4), 10);
    const m = parseInt(t.slice(5, 7), 10) - 1;
    if (!isNaN(y)) setViewYear(y);
    if (!isNaN(m)) setViewMonth(m);
  };

  const handleApply = () => {
    if (!tempStart) return;
    const finalStart = tempStart <= (tempEnd || tempStart) ? tempStart : (tempEnd || tempStart);
    const finalEnd = tempStart <= (tempEnd || tempStart) ? (tempEnd || tempStart) : tempStart;
    onChange(finalStart, finalEnd);
    setIsOpen(false);
  };

  const handleClear = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setTempStart("");
    setTempEnd("");
    setActivePreset("");
    setHoveredDate(null);
    onChange("", "");
    setIsOpen(false);
  };

  const hasSelection = Boolean(startDate || endDate);

  const daysSelected =
    tempStart && tempEnd
      ? Math.max(1, getDaysDifference(tempStart <= tempEnd ? tempStart : tempEnd, tempStart <= tempEnd ? tempEnd : tempStart))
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
      if (align === "right") {
        if (rect.right - popoverWidth < 12) {
          setHorizontalShift({ left: 0, right: "auto" });
        } else {
          setHorizontalShift({});
        }
      } else {
        if (rect.left + popoverWidth > window.innerWidth - 12) {
          setHorizontalShift({ right: 0, left: "auto" });
        } else {
          setHorizontalShift({});
        }
      }
    }
  }, [isOpen, align]);

  // Display label on the trigger button
  const displayLabel = useMemo(() => {
    if (startDate && endDate) {
      if (startDate === endDate) {
        return formatDateDisplay(startDate);
      }
      return `${formatDateDisplay(startDate)} – ${formatDateDisplay(endDate)}`;
    }
    if (startDate) {
      return `From ${formatDateDisplay(startDate)}`;
    }
    if (endDate) {
      return `To ${formatDateDisplay(endDate)}`;
    }
    return placeholder;
  }, [startDate, endDate, placeholder]);

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef}>
      {/* Trigger Button */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            setIsOpen((prev) => !prev);
          }
        }}
        className={`themed-date-trigger flex items-center gap-2 bg-[#091224] hover:bg-[#0E1A33] border ${
          hasSelection
            ? "border-cyan-500/50 text-cyan-200 shadow-sm shadow-cyan-500/10"
            : "border-slate-800 hover:border-slate-700 text-slate-300"
        } rounded-xl px-3 ${
          compact ? "py-1.5 text-xs" : "py-2 text-xs"
        } font-medium transition-all cursor-pointer select-none`}
        title={hasSelection ? `${displayLabel} (Click to change)` : placeholder}
      >
        <CalendarIcon
          className={`shrink-0 ${
            compact ? "w-3.5 h-3.5" : "w-4 h-4"
          } ${hasSelection ? "text-cyan-400" : "text-slate-400"}`}
        />

        <span className="truncate max-w-[210px] text-xs font-semibold">
          {displayLabel}
        </span>

        {hasSelection ? (
          <button
            type="button"
            onClick={handleClear}
            className="p-0.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0 ml-0.5"
            title="Clear date filter"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 shrink-0 ml-0.5 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        )}
      </div>

      {/* Themed Custom Calendar Popover (Matching media_1794831721823_330256b6.png with enhanced vivid styling) */}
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
            horizontalShift.left !== undefined || horizontalShift.right !== undefined
              ? ""
              : align === "right"
              ? "right-0"
              : "left-0"
          } ${
            openUpward ? "bottom-full mb-2" : "top-full mt-2"
          } w-[340px] sm:w-[360px] overflow-y-auto overscroll-contain bg-[#091226] border border-blue-500/30 rounded-2xl shadow-2xl shadow-black/90 z-[9999] p-3 space-y-2 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl ring-1 ring-blue-500/20 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-blue-500/30 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent`}
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/90">
            <span className="text-xs font-bold text-white tracking-wide">Date Range</span>
            <span className="text-[10px] text-blue-300 font-mono bg-blue-950/60 border border-blue-500/30 px-2 py-0.5 rounded-full">
              Asia/Kolkata
            </span>
          </div>

          {/* Current Selection Indicators */}
          <div className="flex items-center space-x-2">
            <div className="flex-1 bg-[#050C1B] border border-blue-500/30 rounded-xl p-2 text-xs shadow-inner">
              <label className="text-[9px] text-blue-400 block font-bold uppercase tracking-wider">START</label>
              <div className="text-white font-bold font-mono text-xs mt-0.5">
                {tempStart ? formatDateDisplay(tempStart) : "Select date"}
              </div>
            </div>
            <span className="text-blue-400/80 font-bold">–</span>
            <div className="flex-1 bg-[#050C1B] border border-blue-500/30 rounded-xl p-2 text-xs shadow-inner">
              <label className="text-[9px] text-blue-400 block font-bold uppercase tracking-wider">END</label>
              <div className="text-white font-bold font-mono text-xs mt-0.5">
                {tempEnd ? formatDateDisplay(tempEnd) : "Select date"}
              </div>
            </div>
          </div>

          {/* Presets Grid */}
          <div className="flex flex-wrap gap-1.5 pb-0.5">
            {presets.map((p) => {
              const [f, t] = p.getRange();
              const isMatch = activePreset === p.label || (tempStart === f && tempEnd === t);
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

          {/* Calendar Weekday Headers (MO, TU, WE, TH, FR, SA, SU) */}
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
                    if (tempStart && !tempEnd) {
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

          {/* Action Buttons: days selected on left, Cancel & Apply on right */}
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
                disabled={!tempStart}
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
