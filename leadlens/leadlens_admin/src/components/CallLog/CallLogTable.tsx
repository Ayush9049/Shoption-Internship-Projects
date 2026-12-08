"use client";

import React from "react";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Play,
  Sparkles,
  Phone,
  AlertCircle,
  HelpCircle,
  Users,
} from "lucide-react";
import { CallLogItem, CallLogCapabilities } from "@/types/call-log";
import {
  formatISTDate,
  formatISTTime,
  formatCallDuration,
} from "@/lib/date-utils";
import { getOutcomeStyle } from "@/lib/call-log-utils";

interface CallLogTableProps {
  items: CallLogItem[];
  loading: boolean;
  selectedIds: number[];
  selectedCallId?: number | null;
  capabilities?: CallLogCapabilities;
  sort: "call_timestamp" | "duration_seconds";
  order: "asc" | "desc";
  onSortChange: (field: "call_timestamp" | "duration_seconds") => void;
  onToggleSelectAll: () => void;
  onToggleSelectRow: (id: number) => void;
  onRowClick: (call: CallLogItem) => void;
  onPlayClick: (call: CallLogItem, e: React.MouseEvent) => void;
  onViewAnalysisClick: (call: CallLogItem, e: React.MouseEvent) => void;
  onRetry?: () => void;
  error?: string | null;
}

export function CallLogTable({
  items,
  loading,
  selectedIds,
  selectedCallId,
  capabilities,
  sort,
  order,
  onSortChange,
  onToggleSelectAll,
  onToggleSelectRow,
  onRowClick,
  onPlayClick,
  onViewAnalysisClick,
  onRetry,
  error,
}: CallLogTableProps) {
  const isAllSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id));
  const isSomeSelected =
    items.some((item) => selectedIds.includes(item.id)) && !isAllSelected;

  const canPlay = capabilities?.can_play_recordings ?? true;
  const canAnalyze = capabilities?.can_analyze ?? true;

  // Error State with Retry
  if (error) {
    return (
      <div className="mirror-glass-card rounded-2xl p-8 border border-red-500/30 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
        <h3 className="text-sm font-semibold text-white">Failed to load call logs</h3>
        <p className="text-xs text-slate-400 max-w-sm mx-auto">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  // Empty State
  if (!loading && items.length === 0) {
    return (
      <div className="mirror-glass-card rounded-2xl p-12 border border-slate-700/60 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-blue-950/40 border border-blue-500/20 flex items-center justify-center text-blue-400 mx-auto">
          <Phone className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-white">No calls match these filters</h3>
        <p className="text-xs text-slate-400 max-w-sm mx-auto">
          Try clearing search, resetting outcome filters, or selecting a broader date range.
        </p>
      </div>
    );
  }

  const renderSortIcon = (field: "call_timestamp" | "duration_seconds") => {
    if (sort !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-500 group-hover:text-slate-300 ml-1" />;
    }
    return order === "asc" ? (
      <ArrowUp className="w-3 h-3 text-blue-400 ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-400 ml-1" />
    );
  };

  return (
    <div className="mirror-glass-card rounded-2xl border border-slate-700/60 overflow-hidden shadow-2xl relative">
      {/* Subtle top loading progress line to keep previous rows visible while loading */}
      {loading && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-blue-500 animate-pulse z-20" />
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs" role="table">
          <thead>
            <tr className="border-b border-slate-800 bg-[#070D1A]/80 text-[11px] font-semibold text-slate-400 uppercase tracking-wider select-none">
              {/* Select All Checkbox */}
              <th className="py-3.5 pl-4 pr-2 w-10 text-center">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = isSomeSelected;
                  }}
                  onChange={onToggleSelectAll}
                  className="rounded border-slate-700 text-blue-600 focus:ring-0 focus:ring-offset-0 bg-[#060B16] cursor-pointer"
                  aria-label="Select all calls on current page"
                />
              </th>

              {/* DATE & TIME (sortable) */}
              <th
                onClick={() => onSortChange("call_timestamp")}
                className="py-3.5 px-3 cursor-pointer group hover:text-white transition-colors"
                scope="col"
                aria-sort={
                  sort === "call_timestamp"
                    ? order === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                <div className="flex items-center">
                  <span>DATE & TIME</span>
                  {renderSortIcon("call_timestamp")}
                </div>
              </th>

              {/* EMPLOYEE */}
              <th className="py-3.5 px-3" scope="col">
                EMPLOYEE
              </th>

              {/* LEAD / PHONE */}
              <th className="py-3.5 px-3" scope="col">
                LEAD / PHONE
              </th>

              {/* CAMPAIGN */}
              <th className="py-3.5 px-3" scope="col">
                CAMPAIGN
              </th>

              {/* DURATION (sortable) */}
              <th
                onClick={() => onSortChange("duration_seconds")}
                className="py-3.5 px-3 cursor-pointer group hover:text-white transition-colors"
                scope="col"
                aria-sort={
                  sort === "duration_seconds"
                    ? order === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                <div className="flex items-center">
                  <span>DURATION</span>
                  {renderSortIcon("duration_seconds")}
                </div>
              </th>

              {/* OUTCOME */}
              <th className="py-3.5 px-3" scope="col">
                OUTCOME
              </th>

              {/* RECORDING */}
              <th className="py-3.5 px-3" scope="col">
                RECORDING
              </th>

              {/* ACTION */}
              <th className="py-3.5 px-3 pr-4 text-right" scope="col">
                ACTION
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/80">
            {items.map((call) => {
              const isSelected = selectedIds.includes(call.id);
              const isRowActive = selectedCallId === call.id;
              const isPickedUp = (call.duration_seconds || 0) > 0;
              const isMissedOutcome =
                call.outcome?.label?.toLowerCase() === "missed" ||
                call.outcome?.key?.toLowerCase() === "missed";
              const effectiveOutcome =
                isPickedUp && isMissedOutcome
                  ? { ...call.outcome, key: "completed", label: "Connected" }
                  : call.outcome;
              const outcomeStyle = getOutcomeStyle(effectiveOutcome?.label);

              return (
                <tr
                  key={call.id}
                  onClick={() => onRowClick(call)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onRowClick(call);
                    }
                  }}
                  className={`group transition-colors duration-150 cursor-pointer ${
                    isRowActive
                      ? "bg-[#11203B]/90 border-l-2 border-l-blue-500"
                      : isSelected
                      ? "bg-blue-950/20"
                      : "hover:bg-[#0B1426]/70"
                  }`}
                >
                  {/* Row Checkbox */}
                  <td
                    className="py-3 pl-4 pr-2 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelectRow(call.id)}
                      className="rounded border-slate-700 text-blue-600 focus:ring-0 focus:ring-offset-0 bg-[#060B16] cursor-pointer"
                      aria-label={`Select call ${call.id}`}
                    />
                  </td>

                  {/* 1. Date & Time (2 lines: IST Date above, IST Time below) */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-semibold text-white">
                      {formatISTDate(call.call_timestamp)}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {formatISTTime(call.call_timestamp)}
                    </div>
                  </td>

                  {/* 2. Employee (Name above, Designation below) */}
                  <td className="py-3 px-3">
                    <div className="font-semibold text-white truncate max-w-[150px]">
                      {call.employee.full_name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate max-w-[150px]">
                      {call.employee.designation_title || "—"}
                    </div>
                  </td>

                  {/* 3. Lead / Phone (Company Number, Personal Number, Lead, or Unknown) */}
                  <td className="py-3 px-3">
                    {call.colleague ? (
                      <>
                        <div className="flex items-center gap-1.5 max-w-[170px]">
                          <span
                            className={`font-semibold truncate ${
                              call.colleague.phone_type === "personal"
                                ? "text-purple-200"
                                : "text-sky-200"
                            }`}
                          >
                            {call.colleague.full_name}
                          </span>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold whitespace-nowrap ${
                              call.colleague.phone_type === "personal"
                                ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                                : "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                            }`}
                          >
                            {call.colleague.phone_type === "personal"
                              ? "Personal Number"
                              : "Company Number"}
                          </span>
                        </div>
                        <div
                          className={`text-[11px] truncate max-w-[170px] ${
                            call.colleague.phone_type === "personal"
                              ? "text-purple-400/80"
                              : "text-sky-400/80"
                          }`}
                        >
                          {call.colleague.designation_title || "Team Member"} •{" "}
                          <span className="font-mono text-slate-400">
                            {call.phone_number}
                          </span>
                        </div>
                      </>
                    ) : (call.contact_type === "lead" || call.lead || call.campaign) ? (
                      <>
                        <div className="flex items-center gap-1.5 max-w-[170px]">
                          <span className="font-semibold text-emerald-200 truncate">
                            {call.lead?.name || call.phone_number}
                          </span>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                            Lead
                          </span>
                        </div>
                        {call.lead?.name ? (
                          <div className="text-[11px] text-slate-400 font-mono">
                            {call.phone_number}
                          </div>
                        ) : call.campaign?.name ? (
                          <div className="text-[11px] text-slate-400 truncate">
                            {call.campaign.name}
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 max-w-[170px]">
                        <span className="font-semibold text-slate-200 font-mono truncate">
                          {call.phone_number}
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-700/40 text-slate-400 border border-slate-600/30 whitespace-nowrap">
                          Unknown
                        </span>
                      </div>
                    )}
                  </td>

                  {/* 4. Campaign */}
                  <td className="py-3 px-3 text-slate-300 truncate max-w-[140px]">
                    {call.campaign?.name ||
                      (call.colleague || call.is_internal ? (
                        <span className="text-purple-400/90 text-[11px] font-medium">
                          Internal
                        </span>
                      ) : (
                        "—"
                      ))}
                  </td>

                  {/* 5. Duration (mm:ss or —) */}
                  <td className="py-3 px-3 font-mono text-slate-300 whitespace-nowrap">
                    {formatCallDuration(call.duration_seconds)}
                  </td>

                  {/* 6. Outcome (Colored chip from outcome.label with optional pending / reason & response status badge) */}
                  <td className="py-3 px-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${outcomeStyle.container}`}
                        >
                          {effectiveOutcome?.label}
                        </span>
                        {call.responded === true && (
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                            title="Incoming missed call followed up by an agent"
                          >
                            Responded
                          </span>
                        )}
                        {call.responded === false && (
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30"
                            title="Incoming missed call still pending callback"
                          >
                            Pending Callback
                          </span>
                        )}
                      </div>
                      {call.not_connected_reason && (
                        <div className="text-[10px] text-slate-400 italic">
                          {call.not_connected_reason}
                        </div>
                      )}
                      {call.disposition_pending && (
                        <div className="text-[10px] text-amber-400">
                          Outcome pending
                        </div>
                      )}
                    </div>
                  </td>

                  {/* 7. Recording (Play button with duration if has_recording, otherwise —) */}
                  <td
                    className="py-3 px-3 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {call.has_recording ? (
                      <button
                        type="button"
                        onClick={(e) => onPlayClick(call, e)}
                        disabled={!canPlay}
                        className={`inline-flex items-center space-x-1.5 px-2 py-1 rounded-xl text-xs font-semibold transition-all ${
                          canPlay
                            ? "bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 cursor-pointer shadow-sm"
                            : "opacity-40 cursor-not-allowed bg-slate-800 text-slate-400"
                        }`}
                        aria-label={`Play recording for call ${call.id}`}
                      >
                        <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center text-white shrink-0">
                          <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                        </div>
                        <span className="font-mono text-[11px]">
                          {formatCallDuration(call.duration_seconds)}
                        </span>
                      </button>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>

                  {/* 8. Action (View Analysis Button) */}
                  <td
                    className="py-3 px-3 pr-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-block relative group/tip">
                      <button
                        type="button"
                        onClick={(e) => onViewAnalysisClick(call, e)}
                        disabled={!canAnalyze}
                        className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                          canAnalyze
                            ? "bg-[#0A1326] hover:bg-[#101D38] border-slate-700/80 text-slate-200 hover:text-white cursor-pointer shadow-sm hover:border-blue-500/40"
                            : "bg-[#090F1E]/50 border-slate-800 text-slate-500 cursor-not-allowed"
                        }`}
                        aria-label={`View analysis for call ${call.id}`}
                      >
                        <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                        <span>View Analysis</span>
                      </button>

                      {!canAnalyze && (
                        <div className="pointer-events-none absolute right-0 bottom-full mb-1.5 hidden group-hover/tip:block whitespace-nowrap rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-[11px] text-amber-300 shadow-xl z-50">
                          Sentiment analysis is on the Gold plan
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
