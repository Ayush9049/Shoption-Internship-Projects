"use client";

import React from "react";
import { Download, FileSpreadsheet, FileText, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { formatIndianNumber } from "@/lib/date-utils";

interface CallLogActionRowProps {
  // Export states
  canExport: boolean;
  exportingExcel: boolean;
  exportingPdf: boolean;
  onExportExcel: () => void;
  onExportPdf: () => void;

  // Bulk recording download
  canPlayRecordings: boolean;
  selectedCountWithRecording: number;
  downloadingRecordings: boolean;
  onDownloadRecordings: () => void;

  // Pagination states
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextPageSize: number) => void;
}

export function CallLogActionRow({
  canExport,
  exportingExcel,
  exportingPdf,
  onExportExcel,
  onExportPdf,
  canPlayRecordings,
  selectedCountWithRecording,
  downloadingRecordings,
  onDownloadRecordings,
  page,
  pageSize,
  totalCount,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: CallLogActionRowProps) {
  // Calculate range label: e.g. "1–25 of 1,248"
  const startRow = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(page * pageSize, totalCount);

  // Bulk download validation: disabled at 0 and > 20
  const isBulkDisabled =
    selectedCountWithRecording === 0 ||
    selectedCountWithRecording > 20 ||
    downloadingRecordings;

  const bulkTooltip =
    selectedCountWithRecording > 20
      ? "Select up to 20 calls"
      : selectedCountWithRecording === 0
      ? "Select calls with recordings to download"
      : `Download ${selectedCountWithRecording} recordings`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
      {/* Left Action Buttons matching screenshot */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Export Excel Button */}
        {canExport && (
          <button
            type="button"
            onClick={onExportExcel}
            disabled={exportingExcel}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/60 text-slate-300 hover:text-white font-medium transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-inner"
            aria-label="Export to Excel"
          >
            {exportingExcel ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>Export Excel</span>
          </button>
        )}

        {/* Export PDF Button */}
        {canExport && (
          <button
            type="button"
            onClick={onExportPdf}
            disabled={exportingPdf}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#090F1E] hover:bg-[#0E172C] border border-slate-700/60 text-slate-300 hover:text-white font-medium transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-inner"
            aria-label="Export to PDF"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-rose-400" />
            )}
            <span>Export PDF</span>
          </button>
        )}

        {/* Download Recordings Button */}
        {canPlayRecordings && (
          <div className="relative group">
            <button
              type="button"
              onClick={onDownloadRecordings}
              disabled={isBulkDisabled}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl border font-medium transition-all shadow-inner ${
                isBulkDisabled
                  ? "bg-[#090F1E]/50 border-slate-800 text-slate-500 cursor-not-allowed"
                  : "bg-[#090F1E] hover:bg-[#0E172C] border-blue-500/40 text-blue-300 hover:text-white cursor-pointer shadow-blue-500/10"
              }`}
              aria-label="Download selected recordings"
            >
              {downloadingRecordings ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
              ) : (
                <Download className="w-3.5 h-3.5 text-blue-400" />
              )}
              <span>
                Download Recordings{" "}
                {selectedCountWithRecording > 0 ? `(${selectedCountWithRecording})` : ""}
              </span>
            </button>
            {/* Tooltip */}
            <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block whitespace-nowrap rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-[11px] text-slate-300 shadow-xl z-50">
              {bulkTooltip}
            </div>
          </div>
        )}
      </div>

      {/* Right Pagination & Rows Per Page Controls matching screenshot */}
      <div className="flex items-center space-x-3 text-slate-400">
        <div className="flex items-center space-x-1.5">
          <span className="text-[11px]">Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="bg-[#080E1C] border border-slate-700/70 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500 cursor-pointer"
            aria-label="Rows per page"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        {/* Range Summary */}
        <span className="text-[11px] font-medium text-slate-300">
          {startRow}–{endRow} of {formatIndianNumber(totalCount)}
        </span>

        {/* Arrows */}
        <div className="flex items-center space-x-1">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="p-1 rounded-lg bg-[#090F1E] border border-slate-700/60 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="p-1 rounded-lg bg-[#090F1E] border border-slate-700/60 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
