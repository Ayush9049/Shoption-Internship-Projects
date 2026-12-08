"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  ChevronDown,
  X,
  RotateCcw,
  Check,
  Filter,
} from "lucide-react";
import { CallLogFiltersResponse } from "@/types/call-log";
import {
  CallLogDateRangePicker,
  CallLogDateRangeState,
} from "./CallLogDateRangePicker";

export interface StagedCallFilters {
  search: string;
  campaign_id?: number | string;
  employee_id?: number | string;
  status?: string;
  disposition?: string;
  response_status?: "responded" | "unresponded" | "";
  range: CallLogDateRangeState;
}

interface CallLogFilterBarProps {
  filtersData: CallLogFiltersResponse | null;
  appliedFilters: StagedCallFilters;
  onApply: (filters: StagedCallFilters) => void;
  onReset: () => void;
  onRemoveChip: (key: keyof StagedCallFilters) => void;
  onRefresh: () => void;
  loading: boolean;
}

export function CallLogFilterBar({
  filtersData,
  appliedFilters,
  onApply,
  onReset,
  onRemoveChip,
  onRefresh,
  loading,
}: CallLogFilterBarProps) {
  // Staged state
  const [stagedSearch, setStagedSearch] = useState(appliedFilters.search);
  const [stagedCampaignId, setStagedCampaignId] = useState<number | string | undefined>(
    appliedFilters.campaign_id
  );
  const [stagedEmployeeId, setStagedEmployeeId] = useState<number | string | undefined>(
    appliedFilters.employee_id
  );
  const [stagedStatus, setStagedStatus] = useState<string | undefined>(
    appliedFilters.status
  );
  const [stagedDisposition, setStagedDisposition] = useState<string | undefined>(
    appliedFilters.disposition
  );
  const [stagedResponseStatus, setStagedResponseStatus] = useState<"responded" | "unresponded" | "" | undefined>(
    appliedFilters.response_status
  );
  const [stagedRange, setStagedRange] = useState<CallLogDateRangeState>(
    appliedFilters.range
  );

  // Dropdown open states
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [employeeOpen, setEmployeeOpen] = useState(false);
  const [outcomeOpen, setOutcomeOpen] = useState(false);

  // Search inside dropdowns
  const [campaignSearch, setCampaignSearch] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [outcomeSearch, setOutcomeSearch] = useState("");

  const campaignRef = useRef<HTMLDivElement>(null);
  const employeeRef = useRef<HTMLDivElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);

  // Synchronize staged state whenever appliedFilters change from outside (e.g. URL reload)
  useEffect(() => {
    setStagedSearch(appliedFilters.search);
    setStagedCampaignId(appliedFilters.campaign_id);
    setStagedEmployeeId(appliedFilters.employee_id);
    setStagedStatus(appliedFilters.status);
    setStagedDisposition(appliedFilters.disposition);
    setStagedResponseStatus(appliedFilters.response_status);
    setStagedRange(appliedFilters.range);
  }, [appliedFilters]);

  // Click outside listener for all dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (campaignRef.current && !campaignRef.current.contains(target)) {
        setCampaignOpen(false);
      }
      if (employeeRef.current && !employeeRef.current.contains(target)) {
        setEmployeeOpen(false);
      }
      if (outcomeRef.current && !outcomeRef.current.contains(target)) {
        setOutcomeOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleApply = () => {
    onApply({
      search: stagedSearch,
      campaign_id: stagedCampaignId,
      employee_id: stagedEmployeeId,
      status: stagedStatus,
      disposition: stagedDisposition,
      response_status: stagedResponseStatus,
      range: stagedRange,
    });
  };

  const handleReset = () => {
    setStagedSearch("");
    setStagedCampaignId(undefined);
    setStagedEmployeeId(undefined);
    setStagedStatus(undefined);
    setStagedDisposition(undefined);
    setStagedResponseStatus("");
    onReset();
  };

  // Label resolvers
  const selectedCampaignName = stagedCampaignId
    ? filtersData?.campaigns.find((c) => String(c.id) === String(stagedCampaignId))?.name || "Campaign"
    : "All Campaigns";

  const selectedEmployeeName = stagedEmployeeId
    ? filtersData?.employees.find((e) => String(e.id) === String(stagedEmployeeId))?.full_name || "Employee"
    : "All Employees";

  const selectedOutcomeLabel = stagedStatus
    ? filtersData?.result_options.find((r) => r.key === stagedStatus)?.label || stagedStatus
    : stagedDisposition
    ? filtersData?.disposition_options.find((d) => d.key === stagedDisposition)?.label || stagedDisposition
    : "Outcomes";

  // Filtered dropdown lists
  const filteredCampaigns = (filtersData?.campaigns || []).filter((c) =>
    c.name.toLowerCase().includes(campaignSearch.toLowerCase())
  );

  const filteredEmployees = (filtersData?.employees || []).filter(
    (e) =>
      e.full_name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
      (e.designation_title && e.designation_title.toLowerCase().includes(employeeSearch.toLowerCase()))
  );

  const filteredResults = (filtersData?.result_options || []).filter((r) =>
    r.label.toLowerCase().includes(outcomeSearch.toLowerCase())
  );

  const filteredDispositions = (filtersData?.disposition_options || []).filter((d) =>
    d.label.toLowerCase().includes(outcomeSearch.toLowerCase())
  );

  // Active chips calculation from APPLIED filters
  const appliedCampaignObj = appliedFilters.campaign_id
    ? filtersData?.campaigns.find((c) => String(c.id) === String(appliedFilters.campaign_id))
    : null;

  const appliedEmployeeObj = appliedFilters.employee_id
    ? filtersData?.employees.find((e) => String(e.id) === String(appliedFilters.employee_id))
    : null;

  const appliedOutcomeLabel = appliedFilters.status
    ? filtersData?.result_options.find((r) => r.key === appliedFilters.status)?.label || appliedFilters.status
    : appliedFilters.disposition
    ? filtersData?.disposition_options.find((d) => d.key === appliedFilters.disposition)?.label || appliedFilters.disposition
    : null;

  const hasActiveChips =
    Boolean(appliedFilters.search && appliedFilters.search.trim().length >= 3) ||
    Boolean(appliedFilters.campaign_id) ||
    Boolean(appliedFilters.employee_id) ||
    Boolean(appliedFilters.status || appliedFilters.disposition) ||
    Boolean(appliedFilters.response_status);

  return (
    <div className="space-y-3">
      {/* Filter Container */}
      <div className="mirror-glass-card rounded-2xl p-3 border border-slate-700/60 shadow-xl">
        <div className="space-y-2.5">
          {/* Row 1: Search + Dropdowns + Date/Reset/Apply */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={stagedSearch}
                onChange={(e) => setStagedSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleApply();
                }}
                placeholder="Search by employee, lead name or phone…"
                className="w-full bg-[#080E1C] border border-slate-700/70 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 shadow-inner"
                aria-label="Search by employee, lead name or phone"
              />
              {stagedSearch && (
                <button
                  type="button"
                  onClick={() => setStagedSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

          {/* 1. All Campaigns Dropdown */}
          <div className="relative" ref={campaignRef}>
            <button
              type="button"
              onClick={() => {
                setCampaignOpen(!campaignOpen);
                setEmployeeOpen(false);
                setOutcomeOpen(false);
              }}
              className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                stagedCampaignId
                  ? "bg-[#11203B] text-blue-300 border-blue-500/40"
                  : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
              }`}
            >
              <span className="truncate max-w-[120px]">{selectedCampaignName}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  campaignOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {campaignOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-60 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                {(filtersData?.campaigns || []).length > 8 && (
                  <div className="p-1 mb-1.5 border-b border-slate-800">
                    <input
                      type="text"
                      value={campaignSearch}
                      onChange={(e) => setCampaignSearch(e.target.value)}
                      placeholder="Search campaigns…"
                      className="w-full bg-[#060B16] border border-slate-700/70 rounded-lg px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStagedCampaignId(undefined);
                      setCampaignOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      !stagedCampaignId
                        ? "bg-blue-600 text-white"
                        : "text-slate-300 hover:bg-[#121E36]"
                    }`}
                  >
                    <span>All Campaigns</span>
                    {!stagedCampaignId && <Check className="w-3.5 h-3.5" />}
                  </button>
                  {filteredCampaigns.map((c) => {
                    const isSelected = String(stagedCampaignId) === String(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setStagedCampaignId(c.id);
                          setCampaignOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                          isSelected
                            ? "bg-blue-600 text-white"
                            : "text-slate-300 hover:bg-[#121E36]"
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                      </button>
                    );
                  })}
                  {filteredCampaigns.length === 0 && (
                    <div className="px-2.5 py-2 text-[11px] text-slate-500 text-center">
                      No campaigns found
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. All Employees Dropdown */}
          <div className="relative" ref={employeeRef}>
            <button
              type="button"
              onClick={() => {
                setEmployeeOpen(!employeeOpen);
                setCampaignOpen(false);
                setOutcomeOpen(false);
              }}
              className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                stagedEmployeeId
                  ? "bg-[#11203B] text-blue-300 border-blue-500/40"
                  : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
              }`}
            >
              <span className="truncate max-w-[120px]">{selectedEmployeeName}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  employeeOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {employeeOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-64 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                {(filtersData?.employees || []).length > 8 && (
                  <div className="p-1 mb-1.5 border-b border-slate-800">
                    <input
                      type="text"
                      value={employeeSearch}
                      onChange={(e) => setEmployeeSearch(e.target.value)}
                      placeholder="Search employees…"
                      className="w-full bg-[#060B16] border border-slate-700/70 rounded-lg px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStagedEmployeeId(undefined);
                      setEmployeeOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      !stagedEmployeeId
                        ? "bg-blue-600 text-white"
                        : "text-slate-300 hover:bg-[#121E36]"
                    }`}
                  >
                    <span>All Employees</span>
                    {!stagedEmployeeId && <Check className="w-3.5 h-3.5" />}
                  </button>
                  {filteredEmployees.map((e) => {
                    const isSelected = String(stagedEmployeeId) === String(e.id);
                    return (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => {
                          setStagedEmployeeId(e.id);
                          setEmployeeOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                          isSelected
                            ? "bg-blue-600 text-white"
                            : "text-slate-300 hover:bg-[#121E36]"
                        }`}
                      >
                        <div className="truncate">
                          <div className="truncate text-white">{e.full_name}</div>
                          {e.designation_title && (
                            <div className="text-[10px] text-slate-400 truncate">
                              {e.designation_title}
                            </div>
                          )}
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                      </button>
                    );
                  })}
                  {filteredEmployees.length === 0 && (
                    <div className="px-2.5 py-2 text-[11px] text-slate-500 text-center">
                      No employees found
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3. Grouped Outcomes Dropdown */}
          <div className="relative" ref={outcomeRef}>
            <button
              type="button"
              onClick={() => {
                setOutcomeOpen(!outcomeOpen);
                setCampaignOpen(false);
                setEmployeeOpen(false);
              }}
              className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                stagedStatus || stagedDisposition
                  ? "bg-[#11203B] text-blue-300 border-blue-500/40"
                  : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
              }`}
            >
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate max-w-[120px]">{selectedOutcomeLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  outcomeOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {outcomeOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-64 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                {((filtersData?.result_options.length || 0) +
                  (filtersData?.disposition_options.length || 0)) > 8 && (
                  <div className="p-1 mb-1.5 border-b border-slate-800">
                    <input
                      type="text"
                      value={outcomeSearch}
                      onChange={(e) => setOutcomeSearch(e.target.value)}
                      placeholder="Search outcomes…"
                      className="w-full bg-[#060B16] border border-slate-700/70 rounded-lg px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                <div className="max-h-60 overflow-y-auto space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStagedStatus(undefined);
                      setStagedDisposition(undefined);
                      setOutcomeOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      !stagedStatus && !stagedDisposition
                        ? "bg-blue-600 text-white"
                        : "text-slate-300 hover:bg-[#121E36]"
                    }`}
                  >
                    <span>All Outcomes</span>
                    {!stagedStatus && !stagedDisposition && (
                      <Check className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {/* Group 1: Call result (sets status) */}
                  {filteredResults.length > 0 && (
                    <div className="space-y-0.5">
                      <div className="px-2 pt-1 pb-0.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Call Result
                      </div>
                      {filteredResults.map((r) => {
                        const isSelected = stagedStatus === r.key;
                        return (
                          <button
                            key={r.key}
                            type="button"
                            onClick={() => {
                              setStagedStatus(r.key);
                              setStagedDisposition(undefined); // only one value can be picked
                              setOutcomeOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                              isSelected
                                ? "bg-blue-600 text-white"
                                : "text-slate-300 hover:bg-[#121E36]"
                            }`}
                          >
                            <span>{r.label}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Group 2: Disposition (sets disposition) */}
                  {filteredDispositions.length > 0 && (
                    <div className="space-y-0.5 pt-1 border-t border-slate-800">
                      <div className="px-2 pt-1 pb-0.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Disposition
                      </div>
                      {filteredDispositions.map((d) => {
                        const isSelected = stagedDisposition === d.key;
                        return (
                          <button
                            key={d.key}
                            type="button"
                            onClick={() => {
                              setStagedDisposition(d.key);
                              setStagedStatus(undefined); // only one value can be picked
                              setOutcomeOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                              isSelected
                                ? "bg-blue-600 text-white"
                                : "text-slate-300 hover:bg-[#121E36]"
                            }`}
                          >
                            <span>{d.label}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Date Range Picker, Reset & Apply — pinned to the right */}
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <CallLogDateRangePicker
              range={stagedRange}
              onChange={(nextRange) => setStagedRange(nextRange)}
            />
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Reset all filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
              aria-label="Apply filters"
            >
              <span>Apply</span>
            </button>
          </div>
          </div>

          {/* Row 2: Response Status */}
          <div className="flex items-center p-0.5 rounded-xl bg-[#090F1E] border border-slate-700/60 w-fit">
            <button
              type="button"
              onClick={() => setStagedResponseStatus("")}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                !stagedResponseStatus ? "bg-slate-800 text-white shadow-xs" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setStagedResponseStatus("responded")}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                stagedResponseStatus === "responded"
                  ? "bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shadow-xs"
                  : "text-slate-400 hover:text-emerald-400"
              }`}
            >
              Responded
            </button>
            <button
              type="button"
              onClick={() => setStagedResponseStatus("unresponded")}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                stagedResponseStatus === "unresponded"
                  ? "bg-rose-600/30 text-rose-300 border border-rose-500/40 shadow-xs"
                  : "text-slate-400 hover:text-rose-400"
              }`}
            >
              Pending
            </button>
          </div>
        </div>
      </div>

      {/* Applied Filters Removable Chips */}
      {hasActiveChips && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-medium text-slate-400">Active filters:</span>

          {appliedFilters.search && appliedFilters.search.trim().length >= 3 && (
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-500/30 text-blue-300 text-xs">
              <span>Search: &ldquo;{appliedFilters.search.trim()}&rdquo;</span>
              <button
                type="button"
                onClick={() => onRemoveChip("search")}
                className="hover:text-white cursor-pointer"
                aria-label="Remove search filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {appliedCampaignObj && (
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-500/30 text-blue-300 text-xs">
              <span>Campaign: {appliedCampaignObj.name}</span>
              <button
                type="button"
                onClick={() => onRemoveChip("campaign_id")}
                className="hover:text-white cursor-pointer"
                aria-label="Remove campaign filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {appliedEmployeeObj && (
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-500/30 text-blue-300 text-xs">
              <span>Employee: {appliedEmployeeObj.full_name}</span>
              <button
                type="button"
                onClick={() => onRemoveChip("employee_id")}
                className="hover:text-white cursor-pointer"
                aria-label="Remove employee filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {appliedOutcomeLabel && (
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-500/30 text-blue-300 text-xs">
              <span>Outcome: {appliedOutcomeLabel}</span>
              <button
                type="button"
                onClick={() => {
                  if (appliedFilters.status) onRemoveChip("status");
                  if (appliedFilters.disposition) onRemoveChip("disposition");
                }}
                className="hover:text-white cursor-pointer"
                aria-label="Remove outcome filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {appliedFilters.response_status && (
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-500/30 text-blue-300 text-xs">
              <span>Status: {appliedFilters.response_status === "responded" ? "Responded" : "Pending Callback"}</span>
              <button
                type="button"
                onClick={() => onRemoveChip("response_status")}
                className="hover:text-white cursor-pointer"
                aria-label="Remove response status filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
