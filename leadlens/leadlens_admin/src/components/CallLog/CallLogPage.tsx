"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  ShieldAlert,
  Loader2,
} from "lucide-react";
import {
  CallLogFiltersResponse,
  CallLogsPageResponse,
  CallLogItem,
  CallRangePreset,
} from "@/types/call-log";
import {
  getCallLogFilters,
  getCallLogs,
  exportCallLogsFile,
  getBulkRecordingLinks,
} from "@/lib/call-log-api";
import { computeCallLogDateRange } from "@/lib/date-utils";
import { useSession } from "@/lib/session";
import { CallLogKPIs } from "./CallLogKPIs";
import {
  CallLogFilterBar,
  StagedCallFilters,
} from "./CallLogFilterBar";
import { CallLogActionRow } from "./CallLogActionRow";
import { CallLogTable } from "./CallLogTable";
import { CallLogDetailsDrawer } from "./CallLogDetailsDrawer";
import { CallAnalysisModal } from "./CallAnalysisModal";

export function CallLogPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { can, hasOrgFeature, addToast } = useSession();

  // Page Permission Check: can("view_call_logs") && hasOrgFeature("admin_dashboard")
  const hasPageAccess = can("view_call_logs") && hasOrgFeature("admin_dashboard");

  // Read initial states from URL Search Params
  const urlRange = (searchParams.get("range") as CallRangePreset) || "7d";
  const urlFrom = searchParams.get("from");
  const urlTo = searchParams.get("to");
  const initialDateRange = computeCallLogDateRange(urlRange, urlFrom, urlTo);

  const initialSearch = searchParams.get("search") || "";
  const initialCampaignId = searchParams.get("campaign_id") || undefined;
  const initialEmployeeId = searchParams.get("employee_id") || undefined;
  const initialStatus = searchParams.get("status") || undefined;
  const initialDisposition = searchParams.get("disposition") || undefined;
  const initialResponseStatus = (searchParams.get("response_status") as "responded" | "unresponded") || undefined;
  const initialSort = (searchParams.get("sort") as "call_timestamp" | "duration_seconds") || "call_timestamp";
  const initialOrder = (searchParams.get("order") as "asc" | "desc") || "desc";
  const initialPage = Number(searchParams.get("page")) || 1;
  const initialPageSize = Number(searchParams.get("page_size")) || 25;
  const initialCallId = searchParams.get("call") ? Number(searchParams.get("call")) : null;

  // Filters Options from Route 1
  const [filtersData, setFiltersData] = useState<CallLogFiltersResponse | null>(null);

  // Applied Filters State
  const [appliedFilters, setAppliedFilters] = useState<StagedCallFilters>({
    search: initialSearch,
    campaign_id: initialCampaignId,
    employee_id: initialEmployeeId,
    status: initialStatus,
    disposition: initialDisposition,
    response_status: initialResponseStatus,
    range: initialDateRange,
  });

  // Table & Pagination States
  const [sort, setSort] = useState<"call_timestamp" | "duration_seconds">(initialSort);
  const [order, setOrder] = useState<"asc" | "desc">(initialOrder);
  const [page, setPage] = useState<number>(initialPage);
  const [pageSize, setPageSize] = useState<number>(initialPageSize);

  // Selected row IDs for bulk recording download (resets on page or filter change)
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Call Logs Page Data & Loading State
  const [data, setData] = useState<CallLogsPageResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Details Panel State
  const [selectedCall, setSelectedCall] = useState<CallLogItem | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [drawerAutoPlay, setDrawerAutoPlay] = useState<boolean>(false);

  // Analysis Modal State
  const [analysisCall, setAnalysisCall] = useState<CallLogItem | null>(null);
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState<boolean>(false);

  // Export & Download States
  const [exportingExcel, setExportingExcel] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [downloadingRecordings, setDownloadingRecordings] = useState<boolean>(false);

  // AbortController for in-flight page queries
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync URL search parameters helper
  const updateUrlParams = useCallback(
    (updates: Record<string, string | number | null | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === undefined || value === "") {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      });
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  // Fetch filter options (Route 1) once on mount
  useEffect(() => {
    if (!hasPageAccess) return;
    getCallLogFilters()
      .then((res) => setFiltersData(res))
      .catch((err) => {
        console.warn("Failed to load call log filter options:", err);
      });
  }, [hasPageAccess]);

  // Main fetch function for Call Logs (Route 2)
  const fetchLogs = useCallback(
    async (targetPage: number = page, targetPageSize: number = pageSize) => {
      if (!hasPageAccess) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoading(true);
      setError(null);

      // Request include_summary only on page 1
      const includeSummary = targetPage === 1;

      try {
        const res = await getCallLogs(
          {
            range: appliedFilters.range.preset,
            from: appliedFilters.range.from,
            to: appliedFilters.range.to,
            search: appliedFilters.search,
            campaign_id: appliedFilters.campaign_id,
            employee_id: appliedFilters.employee_id,
            status: appliedFilters.status,
            disposition: appliedFilters.disposition,
            response_status: appliedFilters.response_status,
            sort,
            order,
            page: targetPage,
            page_size: targetPageSize,
            include_summary: includeSummary,
          },
          controller.signal
        );

        setData((prev) => {
          // If summary wasn't requested on subsequent pages, preserve previous summary
          if (!res.summary && prev?.summary) {
            return { ...res, summary: prev.summary };
          }
          return res;
        });

        // Check if URL has ?call={id} and find that call
        const currentUrlCallId = searchParams.get("call") ? Number(searchParams.get("call")) : null;
        if (currentUrlCallId) {
          const found = res.items.find((item) => item.id === currentUrlCallId);
          if (found) {
            setSelectedCall(found);
            setIsDrawerOpen(true);
          } else {
            // If ?call is set but row is not on current page, fetch single row using call_id override
            getCallLogs({ call_id: currentUrlCallId, page: 1, page_size: 10 })
              .then((singleRes) => {
                const single = singleRes.items.find((c) => c.id === currentUrlCallId);
                if (single) {
                  setSelectedCall(single);
                  setIsDrawerOpen(true);
                }
              })
              .catch(() => {});
          }
        }
      } catch (err: any) {
        if (controller.signal.aborted) return;
        setError(err.message || "Failed to load call records");
      } finally {
        setLoading(false);
      }
    },
    [hasPageAccess, appliedFilters, sort, order, page, pageSize, searchParams]
  );

  // Trigger fetchLogs whenever applied filters, sort, order, page, or pageSize change
  useEffect(() => {
    fetchLogs(page, pageSize);
  }, [fetchLogs, page, pageSize]);

  // Reset selection checkboxes whenever page or filters change
  useEffect(() => {
    setSelectedIds([]);
  }, [page, appliedFilters]);

  // Handle Apply from Filter Bar
  const handleApplyFilters = (next: StagedCallFilters) => {
    setAppliedFilters(next);
    setPage(1);
    updateUrlParams({
      range: next.range.preset,
      from: next.range.from,
      to: next.range.to,
      search: next.search || null,
      campaign_id: next.campaign_id || null,
      employee_id: next.employee_id || null,
      status: next.status || null,
      disposition: next.disposition || null,
      response_status: next.response_status || null,
      page: 1,
    });
  };

  // Handle Reset from Filter Bar
  const handleResetFilters = () => {
    const defaultRange = computeCallLogDateRange("7d");
    const cleared: StagedCallFilters = {
      search: "",
      campaign_id: undefined,
      employee_id: undefined,
      status: undefined,
      disposition: undefined,
      response_status: undefined,
      range: defaultRange,
    };
    setAppliedFilters(cleared);
    setPage(1);
    updateUrlParams({
      range: "7d",
      from: null,
      to: null,
      search: null,
      campaign_id: null,
      employee_id: null,
      status: null,
      disposition: null,
      response_status: null,
      page: 1,
    });
  };

  // Handle Removing Individual Filter Chip
  const handleRemoveChip = (key: keyof StagedCallFilters) => {
    const updated = { ...appliedFilters };
    if (key === "search") updated.search = "";
    else if (key === "campaign_id") updated.campaign_id = undefined;
    else if (key === "employee_id") updated.employee_id = undefined;
    else if (key === "status") updated.status = undefined;
    else if (key === "disposition") updated.disposition = undefined;
    else if (key === "response_status") updated.response_status = undefined;
    handleApplyFilters(updated);
  };

  // Handle Table Sorting
  const handleSortChange = (field: "call_timestamp" | "duration_seconds") => {
    let nextOrder: "asc" | "desc" = "desc";
    if (sort === field) {
      nextOrder = order === "desc" ? "asc" : "desc";
    }
    setSort(field);
    setOrder(nextOrder);
    setPage(1);
    updateUrlParams({ sort: field, order: nextOrder, page: 1 });
  };

  // Table Selection Handlers
  const handleToggleSelectAll = () => {
    if (!data?.items) return;
    const allIds = data.items.map((i) => i.id);
    const isAll = allIds.every((id) => selectedIds.includes(id));
    if (isAll) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allIds);
    }
  };

  const handleToggleSelectRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Row Click opens details drawer and syncs ?call={id} to URL
  const handleRowClick = (call: CallLogItem) => {
    setSelectedCall(call);
    setDrawerAutoPlay(false);
    setIsDrawerOpen(true);
    updateUrlParams({ call: call.id });
  };

  // Row Play Button opens details drawer and starts audio playback
  const handlePlayClick = (call: CallLogItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedCall(call);
    setDrawerAutoPlay(true);
    setIsDrawerOpen(true);
    updateUrlParams({ call: call.id });
  };

  // Close Details Drawer
  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
    setSelectedCall(null);
    updateUrlParams({ call: null });
  };

  // View Analysis Click (row button or drawer button)
  const handleOpenAnalysis = (call: CallLogItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setAnalysisCall(call);
    setIsAnalysisModalOpen(true);
  };

  // Export Excel Action (Route 3)
  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    try {
      const result = await exportCallLogsFile("xlsx", {
        range: appliedFilters.range.preset,
        from: appliedFilters.range.from,
        to: appliedFilters.range.to,
        search: appliedFilters.search,
        campaign_id: appliedFilters.campaign_id,
        employee_id: appliedFilters.employee_id,
        status: appliedFilters.status,
        disposition: appliedFilters.disposition,
        response_status: appliedFilters.response_status,
        sort,
        order,
      });

      const blobUrl = window.URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);

      if (result.truncatedMsg) {
        addToast(result.truncatedMsg, "warning");
      } else {
        addToast("Call logs exported to Excel successfully", "success");
      }
    } catch (err: any) {
      addToast(err.message || "Failed to export Excel file", "error");
    } finally {
      setExportingExcel(false);
    }
  };

  // Export PDF Action (Route 3)
  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const result = await exportCallLogsFile("pdf", {
        range: appliedFilters.range.preset,
        from: appliedFilters.range.from,
        to: appliedFilters.range.to,
        search: appliedFilters.search,
        campaign_id: appliedFilters.campaign_id,
        employee_id: appliedFilters.employee_id,
        status: appliedFilters.status,
        disposition: appliedFilters.disposition,
        response_status: appliedFilters.response_status,
        sort,
        order,
      });

      const blobUrl = window.URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);

      if (result.truncatedMsg) {
        addToast(result.truncatedMsg, "warning");
      } else {
        addToast("Call logs exported to PDF successfully", "success");
      }
    } catch (err: any) {
      addToast(err.message || "Failed to export PDF file", "error");
    } finally {
      setExportingPdf(false);
    }
  };

  // Download Selected Recordings (Route 4 with sequential 700ms gap)
  const handleDownloadRecordings = async () => {
    if (!data?.items || downloadingRecordings) return;

    // Filter selected call IDs that actually have a recording
    const targetCalls = data.items.filter(
      (item) => selectedIds.includes(item.id) && item.has_recording
    );

    if (targetCalls.length === 0) {
      addToast("None of the selected calls have recordings", "warning");
      return;
    }

    if (targetCalls.length > 20) {
      addToast("Select up to 20 calls with recordings", "warning");
      return;
    }

    setDownloadingRecordings(true);
    addToast(
      "Starting download. Please allow multiple downloads if prompted by your browser.",
      "info"
    );

    try {
      const res = await getBulkRecordingLinks(targetCalls.map((c) => c.id));

      if (res.skipped && res.skipped.length > 0) {
        addToast(
          `${res.skipped.length} recording(s) were skipped (${res.skipped[0].reason})`,
          "warning"
        );
      }

      // Download one at a time with ~700 ms delay between them
      for (let i = 0; i < res.items.length; i++) {
        const item = res.items[i];
        addToast(`Downloading ${i + 1} of ${res.items.length}…`, "info");

        // Hidden anchor click
        const a = document.createElement("a");
        a.href = item.url;
        a.download = item.filename;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();

        if (i < res.items.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 700));
        }
      }

      addToast("All recordings downloaded successfully", "success");
    } catch (err: any) {
      addToast(err.message || "Failed to download recordings", "error");
    } finally {
      setDownloadingRecordings(false);
    }
  };

  // Count selected calls on current page that have a recording
  const selectedCallsWithRecording =
    data?.items.filter((i) => selectedIds.includes(i.id) && i.has_recording).length || 0;

  // Calm In-Page Unauthorized State if permission denied
  if (!hasPageAccess) {
    return (
      <div className="p-8 max-w-xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-950/40 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-xl">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-white">Access Restricted</h2>
        <p className="text-xs text-slate-400">
          You don&apos;t have permission to view calling analytics call logs. Please contact your organization administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* 1. Five KPI Cards */}
      <CallLogKPIs summary={data?.summary} loading={loading} />

      {/* 2. Filter Bar (staged Apply/Reset, search, dropdowns, 92-day date range) */}
      <CallLogFilterBar
        filtersData={filtersData}
        appliedFilters={appliedFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        onRemoveChip={handleRemoveChip}
        onRefresh={() => fetchLogs(page, pageSize)}
        loading={loading}
      />

      {/* 4. Action Row (Export Excel, Export PDF, Download Recordings, Pagination controls) */}
      <CallLogActionRow
        canExport={data?.capabilities?.can_export ?? true}
        exportingExcel={exportingExcel}
        exportingPdf={exportingPdf}
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
        canPlayRecordings={data?.capabilities?.can_play_recordings ?? true}
        selectedCountWithRecording={selectedCallsWithRecording}
        downloadingRecordings={downloadingRecordings}
        onDownloadRecordings={handleDownloadRecordings}
        page={page}
        pageSize={pageSize}
        totalCount={data?.total_count ?? 0}
        totalPages={data?.total_pages ?? 1}
        onPageChange={(nextP) => {
          setPage(nextP);
          updateUrlParams({ page: nextP });
        }}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
          updateUrlParams({ page_size: nextSize, page: 1 });
        }}
      />

      {/* 5. Main Call Log Table */}
      <CallLogTable
        items={data?.items || []}
        loading={loading}
        selectedIds={selectedIds}
        selectedCallId={selectedCall?.id}
        capabilities={data?.capabilities}
        sort={sort}
        order={order}
        onSortChange={handleSortChange}
        onToggleSelectAll={handleToggleSelectAll}
        onToggleSelectRow={handleToggleSelectRow}
        onRowClick={handleRowClick}
        onPlayClick={handlePlayClick}
        onViewAnalysisClick={handleOpenAnalysis}
        onRetry={() => fetchLogs(page, pageSize)}
        error={error}
      />

      {/* 6. Right Details Drawer */}
      <CallLogDetailsDrawer
        call={selectedCall}
        isOpen={isDrawerOpen}
        canPlayRecordings={data?.capabilities?.can_play_recordings ?? true}
        canAnalyze={data?.capabilities?.can_analyze ?? true}
        autoPlay={drawerAutoPlay}
        onClose={handleCloseDrawer}
        onViewAnalysis={(call) => handleOpenAnalysis(call)}
      />

      {/* 7. View Analysis Modal */}
      <CallAnalysisModal
        isOpen={isAnalysisModalOpen}
        call={analysisCall}
        onClose={() => {
          setIsAnalysisModalOpen(false);
          setAnalysisCall(null);
        }}
      />
    </div>
  );
}
