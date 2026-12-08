"use client";

import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from "lucide-react";
import { formatISTDate, getTodayIST, subtractDaysIST } from "@/lib/date-utils";
import { formatDateDisplay } from "@/lib/formatters";

export interface ThemedDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
  align?: "left" | "right";
  className?: string;
  required?: boolean;
  disabled?: boolean;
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

export function ThemedDatePicker({
  value,
  onChange,
  placeholder = "Select date",
  minDate,
  maxDate,
  align = "left",
  className = "",
  required = false,
  disabled = false,
}: ThemedDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const todayStr = useMemo(() => getTodayIST(), []);

  const [tempValue, setTempValue] = useState<string>(value);

  // View year and month (0-indexed)
  const [viewYear, setViewYear] = useState<number>(() => {
    if (value) {
      const y = parseInt(value.slice(0, 4), 10);
      if (!isNaN(y)) return y;
    }
    return parseInt(todayStr.slice(0, 4), 10);
  });

  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (value) {
      const m = parseInt(value.slice(5, 7), 10) - 1;
      if (!isNaN(m) && m >= 0 && m < 12) return m;
    }
    return parseInt(todayStr.slice(5, 7), 10) - 1;
  });

  useEffect(() => {
    setTempValue(value);
    if (value) {
      const y = parseInt(value.slice(0, 4), 10);
      const m = parseInt(value.slice(5, 7), 10) - 1;
      if (!isNaN(y)) setViewYear(y);
      if (!isNaN(m) && m >= 0 && m < 12) setViewMonth(m);
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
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
      isDisabled: boolean;
    }[] = [];

    // Leading days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
      const dateStr = `${prevY}-${String(prevM + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const isDisabled = (minDate ? dateStr < minDate : false) || (maxDate ? dateStr > maxDate : false);
      days.push({
        dateString: dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isDisabled,
      });
    }

    // Days in current month
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      const isDisabled = (minDate ? dateStr < minDate : false) || (maxDate ? dateStr > maxDate : false);
      days.push({
        dateString: dateStr,
        dayNumber: i,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        isDisabled,
      });
    }

    // Trailing days
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextM = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
      const dateStr = `${nextY}-${String(nextM + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      const isDisabled = (minDate ? dateStr < minDate : false) || (maxDate ? dateStr > maxDate : false);
      days.push({
        dateString: dateStr,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isDisabled,
      });
    }

    return days;
  }, [viewYear, viewMonth, todayStr, minDate, maxDate]);

  const handleDateSelect = (dateStr: string) => {
    setTempValue(dateStr);
    onChange(dateStr);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setTempValue("");
    onChange("");
    setIsOpen(false);
  };

  const [openUpward, setOpenUpward] = useState<boolean>(false);
  const [maxHeightStyle, setMaxHeightStyle] = useState<number | undefined>(undefined);
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({ visibility: "hidden" });

  useLayoutEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      const shouldOpenUp = spaceBelow < 380 && spaceAbove > spaceBelow;
      setOpenUpward(shouldOpenUp);

      const availableSpace = shouldOpenUp ? spaceAbove : spaceBelow;
      const calculatedMaxHeight = Math.max(260, Math.min(availableSpace, 450));
      setMaxHeightStyle(calculatedMaxHeight);

      const popoverWidth = 320;
      let left = align === "right" ? rect.right - popoverWidth : rect.left;
      left = Math.max(12, Math.min(left, window.innerWidth - popoverWidth - 12));

      setPopoverStyle(
        shouldOpenUp
          ? { position: "fixed", left, bottom: window.innerHeight - rect.top + 8, width: popoverWidth, visibility: "visible" }
          : { position: "fixed", left, top: rect.bottom + 8, width: popoverWidth, visibility: "visible" }
      );
    } else {
      setPopoverStyle({ visibility: "hidden" });
    }
  }, [isOpen, align]);

  return (
    <div className={`relative inline-block w-full ${className}`} ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 bg-[#0B1324] hover:bg-[#0E1830] border ${
          value
            ? "border-cyan-500/50 text-slate-100"
            : "border-slate-700/80 hover:border-slate-600 text-slate-400"
        } rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all cursor-pointer select-none ${
          disabled ? "opacity-50 cursor-not-allowed" : ""
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <CalendarIcon
            className={`w-4 h-4 shrink-0 ${value ? "text-cyan-400" : "text-slate-400"}`}
          />
          <span className="truncate font-semibold">
            {value ? formatDateDisplay(value) : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && !required && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="p-1 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Clear date"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>

      {/* Themed Custom Calendar Popover (Matching media_1794831721823_330256b6.png exactly) */}
      {isOpen && (
        <div
          onWheel={(e) => { e.stopPropagation(); }}
          style={{
            ...popoverStyle,
            maxHeight: maxHeightStyle ? `${maxHeightStyle}px` : undefined,
            zIndex: 9999,
          }}
          className="themed-calendar-popover overflow-y-auto overscroll-contain bg-[#0B1324] border border-slate-700/80 rounded-2xl shadow-2xl shadow-black/80 p-3 space-y-2 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-blue-500/30 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-xs font-bold text-slate-100">Select Date</span>
            <span className="text-[10px] text-slate-400 font-mono">Asia/Kolkata</span>
          </div>

          {/* Current Selection Indicator */}
          <div className="bg-[#060B16] border border-slate-700/60 rounded-xl p-2 text-xs">
            <label className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">DATE</label>
            <div className="text-slate-100 font-semibold font-mono text-xs mt-0.5">
              {tempValue ? formatDateDisplay(tempValue) : "Select date"}
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5 pb-1">
            {[
              { label: "Today", value: todayStr },
              { label: "Yesterday", value: subtractDaysIST(todayStr, 1) },
            ].map((p) => {
              const isMatch = tempValue === p.value;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleDateSelect(p.value)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isMatch
                      ? "bg-[#1D68FE] text-white font-semibold shadow-sm shadow-blue-500/30"
                      : "bg-[#070D1A] text-slate-300 hover:bg-slate-800 border border-slate-800"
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
              className="p-1 rounded-lg bg-[#070D1A] hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition cursor-pointer"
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
              className="p-1 rounded-lg bg-[#070D1A] hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday headers (MO, TU, WE, TH, FR, SA, SU) */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-[10px] font-bold uppercase tracking-wider text-slate-400 py-0.5"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((item, idx) => {
              const isSelected = tempValue === item.dateString;

              let bgClass = "hover:bg-slate-800 text-slate-200";
              if (!item.isCurrentMonth) {
                bgClass = "text-slate-600 hover:text-slate-400 hover:bg-slate-900";
              }
              if (item.isDisabled) {
                bgClass = "text-slate-700 opacity-40 cursor-not-allowed";
              } else if (isSelected) {
                bgClass =
                  "bg-[#1D68FE] text-white font-bold shadow-md shadow-blue-500/30";
              }

              return (
                <button
                  key={`${item.dateString}-${idx}`}
                  type="button"
                  disabled={item.isDisabled}
                  onClick={() => !item.isDisabled && handleDateSelect(item.dateString)}
                  className={`h-7 w-full rounded-lg text-xs flex flex-col items-center justify-center relative transition-all cursor-pointer ${bgClass} ${
                    item.isToday && !isSelected
                      ? "ring-1 ring-cyan-400/50 font-bold text-cyan-300"
                      : ""
                  }`}
                >
                  <span>{item.dayNumber}</span>
                  {item.isToday && !isSelected && (
                    <span className="w-1 h-1 rounded-full bg-cyan-400 absolute bottom-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Bottom Actions */}
          <div className="sticky bottom-0 bg-[#0B1324] pt-2 pb-0.5 border-t border-slate-800 -mx-3 -mb-3 px-3 flex items-center justify-between z-10 shadow-lg">
            {!required && (
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-1.5 rounded-xl border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}

            <div className="flex items-center space-x-2 ml-auto">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              {tempValue && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(tempValue);
                    setIsOpen(false);
                  }}
                  className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors shadow-md shadow-blue-600/30 cursor-pointer"
                >
                  Apply
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
