"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";

interface CalendarDatePickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  minDate?: string;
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

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function parseDate(val: string): Date {
  if (!val || !val.trim()) return new Date();
  const trimmed = val.trim();

  // Format: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parts = trimmed.split("T")[0].split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  // Format: DD MMM YYYY or DD-MM-YYYY
  const tokens = trimmed.split(/[\s-]+/);
  if (tokens.length >= 3) {
    const day = parseInt(tokens[0], 10);
    const mStr = tokens[1].toLowerCase().slice(0, 3);
    const mIdx = MONTH_SHORT.findIndex((m) => m.toLowerCase() === mStr);
    const year = parseInt(tokens[2], 10);
    if (!isNaN(day) && mIdx !== -1 && !isNaN(year)) {
      return new Date(year, mIdx, day);
    }
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? new Date() : d;
}

function formatDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, "0");
  const m = MONTH_SHORT[date.getMonth()];
  const y = date.getFullYear();
  return `${d} ${m} ${y}`;
}

export function CalendarDatePicker({
  label,
  value,
  onChange,
  required = false,
  placeholder = "Select date",
}: CalendarDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => parseDate(value), [value]);

  const [viewYear, setViewYear] = useState<number>(() => selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => selectedDate.getMonth());

  const handleToggleOpen = () => {
    if (!isOpen) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
    setIsOpen((prev) => !prev);
  };

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Navigate months
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Calendar grid computation
  const calendarDays = useMemo(() => {
    const days: { date: Date; isCurrentMonth: boolean }[] = [];

    // First day of current view month
    const firstDay = new Date(viewYear, viewMonth, 1);
    // 0 = Sunday, 1 = Monday, etc. Adjust for Monday start:
    let startingDay = firstDay.getDay() - 1;
    if (startingDay < 0) startingDay = 6;

    // Days in previous month
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startingDay - 1; i >= 0; i--) {
      days.push({
        date: new Date(viewYear, viewMonth - 1, prevMonthDays - i),
        isCurrentMonth: false,
      });
    }

    // Days in current month
    const currentMonthDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    for (let i = 1; i <= currentMonthDays; i++) {
      days.push({
        date: new Date(viewYear, viewMonth, i),
        isCurrentMonth: true,
      });
    }

    // Fill remaining to 42 cells (6 rows of 7 days)
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        date: new Date(viewYear, viewMonth + 1, i),
        isCurrentMonth: false,
      });
    }

    return days;
  }, [viewYear, viewMonth]);

  const isSameDay = (d1: Date, d2: Date) => {
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  const today = new Date();

  const handleSelectDay = (day: Date) => {
    onChange(formatDate(day));
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
    onChange(formatDate(t));
    setIsOpen(false);
  };

  const handleSelectQuickOffset = (daysToAdd: number) => {
    const target = new Date();
    target.setDate(target.getDate() + daysToAdd);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    onChange(formatDate(target));
    setIsOpen(false);
  };

  // Generate Year range (2024 - 2035)
  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = 2024; y <= 2035; y++) {
      list.push(y);
    }
    return list;
  }, []);

  return (
    <div ref={containerRef} className="relative w-full">
      <label className="text-xs font-medium text-slate-300 block mb-1.5">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      {/* Input container */}
      <div
        onClick={handleToggleOpen}
        className={`relative flex items-center bg-[#050B16] border rounded-xl pl-9 pr-3 py-2 cursor-pointer transition-all ${
          isOpen
            ? "border-blue-500 ring-1 ring-blue-500/20"
            : "border-slate-800 hover:border-slate-700"
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleOpen();
          }}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-blue-400 transition-colors"
          title="Open calendar"
        >
          <CalendarIcon className="w-4 h-4 text-blue-400" />
        </button>

        <input
          type="text"
          readOnly
          value={value}
          placeholder={placeholder}
          className="w-full bg-transparent text-xs text-white outline-none cursor-pointer font-medium"
        />

        <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 shrink-0 select-none">
          {isOpen ? "Close" : "Pick"}
        </div>
      </div>

      {/* Calendar Dropdown Popup */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 rounded-2xl bg-[#091122]/98 border border-slate-700/80 p-3.5 shadow-2xl shadow-black/95 z-50 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md">
          {/* Header: Month / Year Selectors + Prev/Next buttons */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
              title="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center space-x-1.5">
              {/* Month Selector */}
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="bg-[#0D182E] border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg px-2 py-1 outline-none focus:border-blue-500 cursor-pointer"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>

              {/* Year Selector */}
              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="bg-[#0D182E] border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg px-2 py-1 outline-none focus:border-blue-500 cursor-pointer"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors ml-1 cursor-pointer"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Weekday Names Header */}
          <div className="grid grid-cols-7 gap-1 text-center py-2 text-[11px] font-semibold text-slate-400 select-none">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          {/* Day Grid */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {calendarDays.map((cell, idx) => {
              const isSelected = isSameDay(cell.date, selectedDate);
              const isCurrentDay = isSameDay(cell.date, today);

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectDay(cell.date)}
                  className={`h-8 w-8 sm:h-9 sm:w-9 mx-auto rounded-xl flex items-center justify-center text-[12px] transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#2F80ED] text-white font-bold shadow-md shadow-blue-500/30 scale-105"
                      : !cell.isCurrentMonth
                      ? "text-slate-600 hover:text-slate-400 hover:bg-slate-800/40"
                      : isCurrentDay
                      ? "border border-blue-400/60 text-blue-300 font-semibold hover:bg-blue-500/20"
                      : "text-slate-200 hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  {cell.date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts Footer */}
          <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-800/80 text-[11px]">
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={handleSelectToday}
                className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white font-medium transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handleSelectQuickOffset(30)}
                className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white font-medium transition-colors cursor-pointer"
              >
                +30d
              </button>
              <button
                type="button"
                onClick={() => handleSelectQuickOffset(90)}
                className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white font-medium transition-colors cursor-pointer"
              >
                +90d
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-blue-400 hover:text-blue-300 font-semibold px-2 py-1 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
