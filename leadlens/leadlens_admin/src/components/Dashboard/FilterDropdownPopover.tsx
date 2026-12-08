"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, Check } from "lucide-react";

export interface FilterOption {
  id: number | null;
  label: string;
  subtitle?: string;
}

interface FilterDropdownPopoverProps {
  defaultLabel: string;
  options: FilterOption[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}

export function FilterDropdownPopover({
  defaultLabel,
  options,
  selectedId,
  onSelect,
}: FilterDropdownPopoverProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedOption = options.find((o) => o.id === selectedId);
  const buttonText = selectedOption ? selectedOption.label : defaultLabel;

  const filteredOptions = options.filter((o) =>
    o.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const showSearch = options.length > 8;

  return (
    <div className="relative" ref={popoverRef}>
      {/* Dropdown Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
          selectedId !== null
            ? "bg-blue-600/15 border-blue-500/50 text-blue-300"
            : "bg-[#0B1324] border-slate-700/60 text-slate-300 hover:border-slate-500"
        }`}
      >
        <span className="truncate max-w-[140px]">{buttonText}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {/* Radio List Popover Dropdown (Image 2 style) */}
      {isOpen && (
        <div className="absolute left-0 mt-2 w-60 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-50 p-2.5 space-y-2">
          {/* Optional Search */}
          {showSearch && (
            <div className="flex items-center space-x-2 px-2.5 py-1.5 rounded-lg bg-[#060B16] border border-slate-700/60 text-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full bg-transparent text-slate-100 placeholder-slate-500 focus:outline-none text-xs"
              />
            </div>
          )}

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {filteredOptions.map((opt) => {
              const isSelected = selectedId === opt.id;
              return (
                <button
                  key={opt.id === null ? "all" : opt.id}
                  onClick={() => {
                    onSelect(opt.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-blue-600/20 text-blue-300 font-semibold"
                      : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate">
                    {/* Custom Radio Circle */}
                    <div
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected ? "border-blue-400 bg-blue-500" : "border-slate-600"
                      }`}
                    >
                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <span className="truncate">{opt.label}</span>
                  </div>
                  {opt.subtitle && (
                    <span className="text-[10px] text-slate-500 ml-2 shrink-0">{opt.subtitle}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
