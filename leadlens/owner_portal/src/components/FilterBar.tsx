'use client';

import React from 'react';
import { Search, Download, ChevronDown, X } from 'lucide-react';
import { CompanyRegistration } from '@/types/registration';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedIndustry: string;
  onIndustryChange: (industry: string) => void;
  selectedSize: string;
  onSizeChange: (size: string) => void;
  selectedStatus: string;
  onStatusChange: (status: string) => void;
  industries: string[];
  companySizes: string[];
  onClearFilters: () => void;
  hasActiveFilters: boolean;
  viewMode: 'table' | 'grid';
  onViewModeChange: (mode: 'table' | 'grid') => void;
  onExportCsv: () => void;
  filteredCount: number;
  totalCount: number;
  registrations?: CompanyRegistration[];
}

export const FilterBar: React.FC<FilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedIndustry,
  onIndustryChange,
  selectedSize,
  onSizeChange,
  selectedStatus,
  onStatusChange,
  industries,
  companySizes,
  onClearFilters,
  hasActiveFilters,
  onExportCsv,
  registrations = [],
}) => {
  // 100% Realtime dynamic counts calculation from registrations array
  const totalAll = registrations.length;
  const pendingCount = registrations.filter((reg) => {
    const s = (reg.status || '').toString().toLowerCase().trim();
    return s === 'new' || s === 'pending' || s === 'reviewed' || !s;
  }).length;
  const approvedCount = registrations.filter((reg) => {
    const s = (reg.status || '').toString().toLowerCase().trim();
    return s === 'approved' || s.includes('approve');
  }).length;
  const rejectedCount = registrations.filter((reg) => {
    const s = (reg.status || '').toString().toLowerCase().trim();
    return s === 'rejected' || s.includes('reject');
  }).length;

  const tabs = [
    { id: '', label: 'All Registrations', count: totalAll },
    { id: 'New', label: 'Needs Review', count: pendingCount },
    { id: 'Approved', label: 'Approved', count: approvedCount },
    { id: 'Rejected', label: 'Rejected', count: rejectedCount },
  ];

  return (
    <div className="space-y-4 mb-5">
      {/* Row 1: Status Filter Tabs on Left + Export CSV on Far Right */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Status Filter Tabs matching screenshot */}
        <div className="flex items-center space-x-2">
          {tabs.map((tab) => {
            const isActive = selectedStatus === tab.id || (tab.id === 'New' && selectedStatus === 'pending');
            return (
              <button
                key={tab.id || 'all'}
                type="button"
                onClick={() => onStatusChange(tab.id)}
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-md shadow-blue-900/40 font-bold'
                    : 'bg-[#0B1220] border border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                    isActive
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-[#152138] text-slate-300 border border-slate-700/50'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Export CSV Button */}
        <button
          onClick={onExportCsv}
          className="flex items-center space-x-1.5 bg-[#0B1220] hover:bg-slate-800/80 border border-slate-800 text-slate-300 hover:text-white rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer"
          title="Export filtered registrations to CSV"
        >
          <Download className="w-3.5 h-3.5 text-slate-400" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Row 2: Search input + Dropdown Filters Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Search Input Box */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search company name, contact person, email, GSTIN, phone..."
            className="w-full bg-[#0B1220] border border-slate-800/80 focus:border-blue-500 rounded-xl pl-10 pr-10 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500/50 transition-all font-sans"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dropdowns Group */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Industry dropdown */}
          <div className="relative">
            <select
              value={selectedIndustry}
              onChange={(e) => onIndustryChange(e.target.value)}
              className="appearance-none bg-[#0B1220] border border-slate-800/80 text-slate-300 hover:text-white rounded-xl pl-3.5 pr-8 py-2 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">All Industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Business Type dropdown */}
          <div className="relative">
            <select
              value={selectedSize}
              onChange={(e) => onSizeChange(e.target.value)}
              className="appearance-none bg-[#0B1220] border border-slate-800/80 text-slate-300 hover:text-white rounded-xl pl-3.5 pr-8 py-2 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">All Business Types</option>
              {companySizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* All States dropdown */}
          <div className="relative">
            <select
              defaultValue=""
              className="appearance-none bg-[#0B1220] border border-slate-800/80 text-slate-300 hover:text-white rounded-xl pl-3.5 pr-8 py-2 text-xs font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">All States</option>
              <option value="MH">Maharashtra</option>
              <option value="KA">Karnataka</option>
              <option value="TN">Tamil Nadu</option>
              <option value="DL">Delhi</option>
              <option value="GJ">Gujarat</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <button
              onClick={onClearFilters}
              className="flex items-center space-x-1 text-xs text-rose-400 hover:text-rose-300 font-medium px-2.5 py-1.5 rounded-xl bg-rose-950/40 border border-rose-900/50 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
