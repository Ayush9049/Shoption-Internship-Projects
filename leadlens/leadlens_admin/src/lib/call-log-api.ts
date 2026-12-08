import {
  CallLogFiltersResponse,
  CallLogsPageResponse,
  GetCallLogsQueryParams,
  ExportCallLogsResult,
  BulkRecordingLinksResponse,
  SingleRecordingResponse,
  AnalysisTicketResponse,
  TranscribeAndAnalyzeResponse,
  DrilldownCallsParams,
  DrilldownCallsResponse,
  DrilldownCallLogItem,
  ActiveAgentsDrilldownParams,
  ActiveAgentsDrilldownResponse,
} from "@/types/call-log";
import {
  AutodialerCallsDrilldownParams,
  AutodialerCallsDrilldownResponse,
  AutodialerWarriorsDrilldownParams,
  AutodialerWarriorsDrilldownResponse,
  AutodialerLeadsDrilldownParams,
  AutodialerLeadsDrilldownResponse,
} from "@/types/autodialer-drilldown";
import { getStoredToken, dispatchApiError, ApiErrorEventDetail } from "@/lib/api";
import { getTodayIST } from "@/lib/date-utils";
import { normalizeCallLogItem } from "@/lib/call-log-utils";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

// Read ANALYSIS_BASE_URL strictly from env, fallback to localhost:8001
const ANALYSIS_BASE_URL =
  process.env.ANALYSIS_BASE_URL ||
  process.env.NEXT_PUBLIC_ANALYSIS_BASE_URL ||
  "http://localhost:8001";

/**
 * Common headers with authentication and tenant info
 */
function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };

  if (typeof window !== "undefined") {
    const tenant =
      localStorage.getItem("tenant_subdomain") ||
      localStorage.getItem("tenant_domain");
    if (tenant) {
      headers["X-Tenant-Domain"] = tenant;
    }
  }

  return headers;
}

/**
 * Handles API errors uniformly using standard response parsing
 */
async function handleResponseError(res: Response): Promise<never> {
  let code = "UNKNOWN_ERROR";
  let message = `Request failed with status ${res.status}`;

  try {
    const body = await res.json();
    if (body.code) code = body.code;
    if (body.detail) {
      if (typeof body.detail === "string") {
        message = body.detail;
      } else if (Array.isArray(body.detail)) {
        message = body.detail
          .map((d: any) => d.msg || `${d.loc?.slice(1).join(".")}: ${d.type}`)
          .join("; ");
      }
    } else if (body.message) {
      message = body.message;
    }
  } catch {
    // Non-JSON error payload
    message = res.statusText || message;
  }

  const errorObj = { code, message, status: res.status };
  dispatchApiError(errorObj);
  throw errorObj;
}

// ==============================================================================
// ROUTE 1: GET /admin/call-logs/filters
// ==============================================================================
export async function getCallLogFilters(): Promise<CallLogFiltersResponse> {
  const url = `${BASE_URL.replace(/\/$/, "")}/admin/call-logs/filters`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleResponseError(res);
  }

  return await res.json();
}

export async function getCallLogs(
  params: GetCallLogsQueryParams = {},
  signal?: AbortSignal
): Promise<CallLogsPageResponse> {
  const query = new URLSearchParams();

  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.search && params.search.trim().length >= 3) {
    query.set("search", params.search.trim());
  }
  if (params.campaign_id !== undefined && params.campaign_id !== null && params.campaign_id !== "") {
    query.set("campaign_id", String(params.campaign_id));
  }
  if (params.manager_id !== undefined && params.manager_id !== null && params.manager_id !== "") {
    query.set("manager_id", String(params.manager_id));
  }
  if (params.employee_id !== undefined && params.employee_id !== null && params.employee_id !== "") {
    query.set("employee_id", String(params.employee_id));
  }
  if (params.status) query.set("status", params.status);
  if (params.disposition) query.set("disposition", params.disposition);
  if (params.response_status) query.set("response_status", params.response_status);
  if (params.direction) query.set("direction", params.direction);
  if (params.call_source) query.set("call_source", params.call_source);
  if (params.sort) query.set("sort", params.sort);
  if (params.order) query.set("order", params.order);
  if (params.page !== undefined && params.page !== null) query.set("page", String(params.page));
  if (params.page_size !== undefined && params.page_size !== null) {
    query.set("page_size", String(params.page_size));
  }
  if (params.include_summary !== undefined && params.include_summary !== null) {
    query.set("include_summary", String(params.include_summary));
  }
  if (params.call_id !== undefined && params.call_id !== null && params.call_id !== "") {
    query.set("call_id", String(params.call_id));
  }

  const url = `${BASE_URL.replace(/\/$/, "")}/admin/call-logs?${query.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
    signal,
  });

  if (!res.ok) {
    await handleResponseError(res);
  }

  const data: CallLogsPageResponse = await res.json();
  if (data?.items && Array.isArray(data.items)) {
    data.items = data.items.map(normalizeCallLogItem);
    if (params.status?.toLowerCase() === "missed") {
      data.items = data.items.filter((item) => (item.duration_seconds || 0) === 0);
    }
  }
  return data;
}

// ==============================================================================
// ROUTE 3: GET /admin/call-logs/export
// ==============================================================================
export async function exportCallLogsFile(
  format: "csv" | "xlsx" | "pdf",
  params: Omit<GetCallLogsQueryParams, "page" | "page_size" | "include_summary"> = {}
): Promise<ExportCallLogsResult> {
  const query = new URLSearchParams();
  query.set("format", format);

  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.search && params.search.trim().length >= 3) {
    query.set("search", params.search.trim());
  }
  if (params.campaign_id !== undefined && params.campaign_id !== null && params.campaign_id !== "") {
    query.set("campaign_id", String(params.campaign_id));
  }
  if (params.manager_id !== undefined && params.manager_id !== null && params.manager_id !== "") {
    query.set("manager_id", String(params.manager_id));
  }
  if (params.employee_id !== undefined && params.employee_id !== null && params.employee_id !== "") {
    query.set("employee_id", String(params.employee_id));
  }
  if (params.status) query.set("status", params.status);
  if (params.disposition) query.set("disposition", params.disposition);
  if (params.response_status) query.set("response_status", params.response_status);
  if (params.direction) query.set("direction", params.direction);
  if (params.call_source) query.set("call_source", params.call_source);
  if (params.sort) query.set("sort", params.sort);
  if (params.order) query.set("order", params.order);
  if (params.call_id !== undefined && params.call_id !== null && params.call_id !== "") {
    query.set("call_id", String(params.call_id));
  }

  const url = `${BASE_URL.replace(/\/$/, "")}/admin/call-logs/export?${query.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    if (res.status === 429) {
      throw { code: "RATE_LIMITED", message: "Please wait a minute and try again", status: 429 };
    }
    await handleResponseError(res);
  }

  const truncated = res.headers.get("X-Export-Truncated");
  const total = res.headers.get("X-Export-Total");
  let truncatedMsg: string | null = null;
  if (truncated) {
    truncatedMsg = total
      ? `Exported the newest ${truncated} of ${total} rows`
      : `Exported the newest ${truncated} rows`;
  }

  const blob = await res.blob();
  const filename = `call_logs_${getTodayIST()}.${format}`;

  return { blob, filename, truncatedMsg };
}

// ==============================================================================
// ROUTE 4: GET /admin/call-logs/recordings/links?ids=1,2,3 (max 20)
// ==============================================================================
export async function getBulkRecordingLinks(
  callLogIds: number[]
): Promise<BulkRecordingLinksResponse> {
  if (callLogIds.length === 0) {
    return { items: [], skipped: [] };
  }
  if (callLogIds.length > 20) {
    throw { code: "VALIDATION_ERROR", message: "Select up to 20 calls", status: 400 };
  }

  const idsStr = callLogIds.join(",");
  const url = `${BASE_URL.replace(/\/$/, "")}/admin/call-logs/recordings/links?ids=${encodeURIComponent(idsStr)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleResponseError(res);
  }

  return await res.json();
}

// ==============================================================================
// ROUTE 5: GET /admin/call-logs/{id}/recording?download=false|true
// ==============================================================================
export async function getSingleRecording(
  callLogId: number,
  download: boolean = false
): Promise<SingleRecordingResponse> {
  const url = `${BASE_URL.replace(/\/$/, "")}/admin/call-logs/${callLogId}/recording?download=${download}`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleResponseError(res);
  }

  return await res.json();
}

// ==============================================================================
// ROUTE 6: GET /admin/call-logs/{id}/analysis-ticket
// ==============================================================================
export async function getAnalysisTicket(
  callLogId: number
): Promise<AnalysisTicketResponse> {
  const url = `${BASE_URL.replace(/\/$/, "")}/admin/call-logs/${callLogId}/analysis-ticket`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleResponseError(res);
  }

  return await res.json();
}

// ==============================================================================
// ROUTE 7: POST {ANALYSIS_BASE_URL}/transcribe-and-analyze
// ==============================================================================
export async function callTranscribeAndAnalyze(
  ticketData: AnalysisTicketResponse,
  signal?: AbortSignal
): Promise<TranscribeAndAnalyzeResponse> {
  const targetUrl = `${ANALYSIS_BASE_URL.replace(/\/$/, "")}/transcribe-and-analyze`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (ticketData.ticket) {
    headers["Authorization"] = `Bearer ${ticketData.ticket}`;
  }

  const body = JSON.stringify({
    url: ticketData.url,
    language: ticketData.language,
    decoding: ticketData.decoding,
  });

  let res: Response;
  try {
    res = await fetch(targetUrl, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers,
      body,
      signal,
    });
  } catch (err: any) {
    if (err.name === "AbortError") {
      throw err;
    }
    // Network or CORS failure
    throw {
      code: "ANALYSIS_NETWORK_ERROR",
      message: "Couldn't reach the analysis service",
      status: 0,
    };
  }

  if (!res.ok) {
    if (res.status >= 400 && res.status < 500) {
      throw {
        code: "ANALYSIS_REJECTED",
        message: "The analysis service rejected this request",
        status: res.status,
      };
    }
    throw {
      code: "ANALYSIS_FAILED",
      message: "The analysis failed. Try again",
      status: res.status,
    };
  }

  const data: TranscribeAndAnalyzeResponse = await res.json();
  if (data.status && data.status.toLowerCase() !== "success") {
    throw {
      code: "ANALYSIS_FAILED",
      message: "The analysis failed. Try again",
      status: 500,
    };
  }

  return data;
}

// ==============================================================================
// IN-MEMORY CACHE & IN-FLIGHT DEDUPLICATION FOR CALL ANALYSIS
// ==============================================================================
const analysisCache = new Map<number, TranscribeAndAnalyzeResponse>();
const inFlightAnalysis = new Map<number, Promise<TranscribeAndAnalyzeResponse>>();

export function getCachedAnalysis(callLogId: number): TranscribeAndAnalyzeResponse | undefined {
  return analysisCache.get(callLogId);
}

export function clearAnalysisCache(): void {
  analysisCache.clear();
  inFlightAnalysis.clear();
}

/**
 * Executes full analysis flow:
 * 1. Checks in-memory cache
 * 2. Checks in-flight promise
 * 3. Fetches ticket (route 6), then executes external POST (route 7)
 * 4. Supports 120s timeout and AbortSignal
 * 5. Caches successful result
 */
export async function runCallAnalysis(
  callLogId: number,
  forceRefresh: boolean = false,
  callerSignal?: AbortSignal
): Promise<TranscribeAndAnalyzeResponse> {
  if (!forceRefresh) {
    const cached = analysisCache.get(callLogId);
    if (cached) return cached;

    const existingPromise = inFlightAnalysis.get(callLogId);
    if (existingPromise) return existingPromise;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(new Error("Analysis request timed out after 120 seconds"));
  }, 120000);

  const abortListener = () => {
    controller.abort();
  };

  if (callerSignal) {
    callerSignal.addEventListener("abort", abortListener);
  }

  const analysisPromise = (async () => {
    try {
      // Always get fresh ticket on execution
      const ticketData = await getAnalysisTicket(callLogId);
      const result = await callTranscribeAndAnalyze(ticketData, controller.signal);

      // Cache successful response in memory
      analysisCache.set(callLogId, result);
      return result;
    } catch (err: any) {
      if (err.name === "AbortError" && !callerSignal?.aborted) {
        throw {
          code: "TIMEOUT",
          message: "This is taking longer than usual",
          status: 408,
        };
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (callerSignal) {
        callerSignal.removeEventListener("abort", abortListener);
      }
      inFlightAnalysis.delete(callLogId);
    }
  })();

  inFlightAnalysis.set(callLogId, analysisPromise);
  return analysisPromise;
}

// ==============================================================================
// DRILLDOWN: GET /admin/dashboard/drilldown/calls
// ==============================================================================
export async function fetchDashboardCallsDrilldown(
  params: DrilldownCallsParams,
  signal?: AbortSignal
): Promise<DrilldownCallsResponse> {
  const query = new URLSearchParams();
  query.set("category", params.category);
  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.employee_id) query.set("employee_id", String(params.employee_id));
  if (params.manager_id) query.set("manager_id", String(params.manager_id));
  if (params.designation_id) query.set("designation_id", String(params.designation_id));
  if (params.call_source) query.set("call_source", params.call_source);
  if (params.search && params.search.trim().length >= 3) query.set("search", params.search.trim());
  if (params.page) query.set("page", String(params.page));
  if (params.page_size) query.set("page_size", String(params.page_size));

  const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/drilldown/calls?${query.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
    signal,
  });

  if (!res.ok) {
    await handleResponseError(res);
  }

  const data: DrilldownCallsResponse = await res.json();
  return data;
}

// ==============================================================================
// DRILLDOWN: GET /admin/dashboard/drilldown/agents
// ==============================================================================
export async function fetchActiveAgentsDrilldown(
  params: ActiveAgentsDrilldownParams,
  signal?: AbortSignal
): Promise<ActiveAgentsDrilldownResponse> {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.range) query.set("range", params.range);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.manager_id) query.set("manager_id", String(params.manager_id));
  if (params.search && params.search.trim().length >= 3) query.set("search", params.search.trim());
  if (params.sort_by) query.set("sort_by", params.sort_by);
  if (params.sort_order) query.set("sort_order", params.sort_order);
  if (params.page) query.set("page", String(params.page));
  if (params.page_size) query.set("page_size", String(params.page_size));

  const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/drilldown/agents?${query.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
    signal,
  });

  if (!res.ok) {
    await handleResponseError(res);
  }

  return await res.json();
}

// ==============================================================================
// AUTODIALER DRILLDOWN: GET /admin/dashboard/autodialer/drilldown/calls
// ==============================================================================
export async function fetchAutodialerCallsDrilldown(
  params: AutodialerCallsDrilldownParams,
  signal?: AbortSignal
): Promise<AutodialerCallsDrilldownResponse> {
  const query = new URLSearchParams();
  query.set("category", params.category);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.campaign_id != null) query.set("campaign_id", String(params.campaign_id));
  if (params.user_id != null) query.set("user_id", String(params.user_id));
  if (params.designation_id != null) query.set("designation_id", String(params.designation_id));
  if (params.search && params.search.trim().length >= 3) query.set("search", params.search.trim());
  if (params.page) query.set("page", String(params.page));
  if (params.page_size) query.set("page_size", String(params.page_size));

  const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/drilldown/calls?${query.toString()}`;
  const res = await fetch(url, { method: "GET", headers: getAuthHeaders(), signal });
  if (!res.ok) await handleResponseError(res);
  return await res.json();
}

// ==============================================================================
// AUTODIALER DRILLDOWN: GET /admin/dashboard/autodialer/drilldown/warriors
// ==============================================================================
export async function fetchAutodialerWarriorsDrilldown(
  params: AutodialerWarriorsDrilldownParams,
  signal?: AbortSignal
): Promise<AutodialerWarriorsDrilldownResponse> {
  const query = new URLSearchParams();
  query.set("status", params.status);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.campaign_id != null) query.set("campaign_id", String(params.campaign_id));
  if (params.designation_id != null) query.set("designation_id", String(params.designation_id));
  if (params.search && params.search.trim().length >= 3) query.set("search", params.search.trim());
  if (params.page) query.set("page", String(params.page));
  if (params.page_size) query.set("page_size", String(params.page_size));

  const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/drilldown/warriors?${query.toString()}`;
  const res = await fetch(url, { method: "GET", headers: getAuthHeaders(), signal });
  if (!res.ok) await handleResponseError(res);
  return await res.json();
}

// ==============================================================================
// AUTODIALER DRILLDOWN: GET /admin/dashboard/autodialer/drilldown/leads
// ==============================================================================
export async function fetchAutodialerLeadsDrilldown(
  params: AutodialerLeadsDrilldownParams,
  signal?: AbortSignal
): Promise<AutodialerLeadsDrilldownResponse> {
  const query = new URLSearchParams();
  query.set("category", params.category);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.campaign_id != null) query.set("campaign_id", String(params.campaign_id));
  if (params.user_id != null) query.set("user_id", String(params.user_id));
  if (params.search && params.search.trim().length >= 3) query.set("search", params.search.trim());
  if (params.page) query.set("page", String(params.page));
  if (params.page_size) query.set("page_size", String(params.page_size));

  const url = `${BASE_URL.replace(/\/$/, "")}/admin/dashboard/autodialer/drilldown/leads?${query.toString()}`;
  const res = await fetch(url, { method: "GET", headers: getAuthHeaders(), signal });
  if (!res.ok) await handleResponseError(res);
  return await res.json();
}
