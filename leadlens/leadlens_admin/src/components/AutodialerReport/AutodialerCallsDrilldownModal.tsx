"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { X, Search, ChevronLeft, ChevronRight, ChevronDown, Loader2, Phone } from "lucide-react";
import {
  AutodialerCallsDrilldownCategory,
  AutodialerCallItem,
  AutodialerCallsDrilldownResponse,
} from "@/types/autodialer-drilldown";
import { fetchAutodialerCallsDrilldown } from "@/lib/call-log-api";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";

const CATEGORY_LABELS: Record<AutodialerCallsDrilldownCategory, string> = {
  all: "Total Call Attempts",
  connected: "Connected Calls",
  unsuccessful: "Unsuccessful Calls",
  callbacks: "Call Backs Scheduled",
};

function formatDuration(seconds: number): string {
  if (!seconds) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatTimestamp(ts: string): string {
  try {
    return new Date(ts).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return ts;
  }
}

interface Props {
  category: AutodialerCallsDrilldownCategory;
  from: string;
  to: string;
  campaignId?: number | null;
  userId?: number | null;
  designationId?: number | null;
  onClose: () => void;
}

export function AutodialerCallsDrilldownModal({
  category,
  from,
  to,
  campaignId,
  userId,
  designationId,
  onClose,
}: Props) {
  const [data, setData] = useState<AutodialerCallsDrilldownResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isPageSizeOpen, setIsPageSizeOpen] = useState(false);
  const [currentPageSize, setCurrentPageSize] = useState(15);
  const [localFrom, setLocalFrom] = useState(from);
  const [localTo, setLocalTo] = useState(to);
  const abortRef = useRef<AbortController | null>(null);
  const pageSizeRef = useRef<HTMLDivElement>(null);

  const fetchData = useCallback(
    async (
      overridePage = page,
      overrideSearch = search,
      overridePageSize = currentPageSize,
      overrideFrom = localFrom,
      overrideTo = localTo
    ) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const res = await fetchAutodialerCallsDrilldown(
          {
            category,
            from: overrideFrom,
            to: overrideTo,
            campaign_id: campaignId,
            user_id: userId,
            designation_id: designationId,
            search: overrideSearch,
            page: overridePage,
            page_size: overridePageSize,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setData(res);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Autodialer calls drilldown error:", err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    },
    [category, localFrom, localTo, campaignId, userId, designationId, page, search, currentPageSize]
  );

  useEffect(() => {
    fetchData(1, "", currentPageSize, localFrom, localTo);
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pageSizeRef.current && !pageSizeRef.current.contains(e.target as Node)) {
        setIsPageSizeOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = (val: string) => {
    setSearch(val);
    setPage(1);
    fetchData(1, val, currentPageSize, localFrom, localTo);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    fetchData(newPage, search, currentPageSize, localFrom, localTo);
  };

  const handlePageSizeChange = (size: number) => {
    setCurrentPageSize(size);
    setPage(1);
    setIsPageSizeOpen(false);
    fetchData(1, search, size, localFrom, localTo);
  };

  const handleDateChange = (start: string, end: string) => {
    setLocalFrom(start);
    setLocalTo(end);
    setPage(1);
    fetchData(1, search, currentPageSize, start, end);
  };

  const items: AutodialerCallItem[] = data?.items ?? [];
  const totalCount = data?.total_count ?? 0;
  const totalPages = data?.total_pages ?? 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#0B1324] border border-slate-700/80 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
              <Phone className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{CATEGORY_LABELS[category]}</h3>
              <p className="text-[11px] text-slate-400">{localFrom} – {localTo}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + Date Picker */}
        <div className="px-6 py-3 border-b border-slate-800/60 flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search lead name, number, campaign..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full bg-[#080E1E] border border-slate-700/70 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
          <ThemedDateRangePicker
            startDate={localFrom}
            endDate={localTo}
            onChange={handleDateChange}
            align="right"
            compact={true}
          />
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center py-16 space-x-2">
              <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
              <span className="text-sm text-slate-400">Loading...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="flex items-center justify-center py-16">
              <span className="text-sm text-slate-400">No records found.</span>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0B1324]">
                <tr className="border-b border-slate-800/90 text-slate-400 font-semibold text-[10px] uppercase tracking-wider">
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Lead</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Disposition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      {formatTimestamp(item.call_timestamp)}
                    </td>
                    <td className="py-3 px-4 font-medium text-white whitespace-nowrap">
                      <div>{item.user_name}</div>
                      {item.designation_title && (
                        <div className="text-[10px] text-slate-500">{item.designation_title}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-[130px] truncate">
                      {item.lead_name ?? "—"}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {item.lead_phone ?? "—"}
                    </td>
                    <td className="py-3 px-4 text-slate-400 max-w-[130px] truncate">
                      {item.campaign_name}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 border border-blue-500/30 text-blue-400">
                        {item.call_category}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {formatDuration(item.duration_seconds)}
                    </td>
                    <td className="py-3 px-4 text-slate-400 max-w-[120px] truncate">
                      {item.disposition ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer / Pagination */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-800/80 text-xs">
          <span className="text-slate-400">
            Total: <span className="font-bold text-white">{totalCount.toLocaleString("en-IN")}</span>
          </span>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => handlePageChange(page - 1)}
                disabled={page <= 1}
                className="w-7 h-7 rounded-lg bg-[#090F1E] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePageChange(p)}
                  className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    page === p
                      ? "bg-[#1D68FE] text-white shadow-sm"
                      : "bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {p}
                </button>
              ))}
              {totalPages > 5 && (
                <>
                  <span className="text-slate-500 px-1">...</span>
                  <button
                    type="button"
                    onClick={() => handlePageChange(totalPages)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      page === totalPages
                        ? "bg-[#1D68FE] text-white shadow-sm"
                        : "bg-[#090F1E] border border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {totalPages}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => handlePageChange(page + 1)}
                disabled={page >= totalPages}
                className="w-7 h-7 rounded-lg bg-[#090F1E] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="relative" ref={pageSizeRef}>
              <button
                type="button"
                onClick={() => setIsPageSizeOpen(!isPageSizeOpen)}
                className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-[#090F1E] border border-slate-800 rounded-lg text-xs text-slate-300 font-medium cursor-pointer"
              >
                <span>{currentPageSize}/page</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {isPageSizeOpen && (
                <div className="absolute right-0 bottom-full mb-1 w-24 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-xl z-20 py-1">
                  {[15, 25, 50].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handlePageSizeChange(size)}
                      className={`w-full text-left px-3 py-1.5 text-xs ${
                        currentPageSize === size
                          ? "text-blue-400 font-semibold bg-blue-500/10"
                          : "text-slate-300 hover:bg-slate-800/70"
                      }`}
                    >
                      {size}/page
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
