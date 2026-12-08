import { LeadStageBehavior } from "@/types/api";
import { formatISTDate, formatISTTime, formatISTDateTime } from "./date-utils";

export const STAGE_BEHAVIOR_OPTIONS: Array<{
  value: LeadStageBehavior;
  label: string;
  description: string;
}> = [
  {
    value: "none",
    label: "Nothing extra",
    description: "Caller picks stage with standard progression; no special triggers",
  },
  {
    value: "followup",
    label: "Ask the caller for a follow-up time",
    description: "Prompts caller for a mandatory future callback date and time",
  },
  {
    value: "stop_dialing",
    label: "Stop auto-dialing this lead",
    description: "Pauses or removes the lead from the automated dialing queue",
  },
  {
    value: "do_not_call",
    label: "Mark as Do Not Call",
    description: "Blocks lead from all future automated calls and flags as DNC",
  },
];

export const BEHAVIOR_LABEL_MAP: Record<LeadStageBehavior, string> = {
  none: "Nothing extra",
  followup: "Follow-up required",
  stop_dialing: "Stop auto-dialing",
  do_not_call: "Do Not Call",
};

export const COLOR_PALETTE = [
  "#3B82F6", // Blue
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EF4444", // Rose
  "#8B5CF6", // Purple
  "#EC4899", // Pink
  "#06B6D4", // Cyan
  "#14B8A6", // Teal
  "#6366F1", // Indigo
  "#F97316", // Orange
  "#64748B", // Slate
  "#84CC16", // Lime
];

export const CRM_ERROR_CODE_MESSAGES: Record<string, string> = {
  STAGE_NAME_EXISTS: "A stage with this name already exists in your organization.",
  DEFAULT_STAGE: "The default stage cannot be archived or removed.",
  VALIDATION_ERROR: "Please verify all required fields and try again.",
  TAG_EXISTS: "A tag with this name already exists.",
  TAG_INVALID: "The tag name is invalid.",
  TAG_LIMIT_PER_LEAD: "Maximum tags limit reached for this lead.",
  TAG_LIMIT_ORG: "Maximum tag limit reached for your organization.",
  TAG_ARCHIVED: "This tag is archived and cannot be applied.",
  REMARK_REQUIRED: "A remark is required when selecting this stage.",
  FOLLOWUP_REQUIRED: "A future follow-up date and time is required for this stage.",
  FOLLOWUP_IN_PAST: "Follow-up time must be in the future (Indian Standard Time).",
  STAGE_ARCHIVED: "This stage is archived and cannot be assigned.",
  STAGE_LOCKED: "This stage is locked from assignment.",
  PERMISSION_DENIED: "You don't have permission to perform this lead action.",
  TOKEN_EXPIRED: "Session expired. Please log in again.",
};

export function getCrmErrorMessage(code?: string, fallbackMessage?: string): string {
  if (code && CRM_ERROR_CODE_MESSAGES[code]) {
    return CRM_ERROR_CODE_MESSAGES[code];
  }
  return fallbackMessage || "An unexpected error occurred. Please try again.";
}

/**
 * Re-export IST formatters with guaranteed +05:30 offset
 */
export { formatISTDate, formatISTTime, formatISTDateTime };

/**
 * Format a Date or ISO string into an `<input type="datetime-local">` compatible string in IST (+05:30)
 * Format: "YYYY-MM-DDTHH:mm"
 */
export function toISTInputString(instant: Date | string = new Date()): string {
  const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
  const d = new Date(instant);
  if (isNaN(d.getTime())) return "";
  const istDate = new Date(d.getTime() + IST_OFFSET_MS);
  
  const yyyy = istDate.getUTCFullYear();
  const mm = String(istDate.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(istDate.getUTCDate()).padStart(2, "0");
  const hh = String(istDate.getUTCHours()).padStart(2, "0");
  const min = String(istDate.getUTCMinutes()).padStart(2, "0");
  
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/**
 * Parses an `<input type="datetime-local">` string value as an IST instant and converts to ISO 8601 with +05:30 offset
 */
export function fromISTInputStringToISO(inputVal: string): string | null {
  if (!inputVal) return null;
  // inputVal format: YYYY-MM-DDTHH:mm
  const parts = inputVal.split("T");
  if (parts.length !== 2) return null;
  return `${inputVal}:00+05:30`;
}

/**
 * Checks if an IST datetime input is in the future
 */
export function isISTFuture(inputVal: string): boolean {
  const iso = fromISTInputStringToISO(inputVal);
  if (!iso) return false;
  const selectedDate = new Date(iso);
  const now = new Date();
  return selectedDate.getTime() > now.getTime();
}

/**
 * Reorders an array by moving item from sourceIndex to targetIndex
 */
export function reorderArray<T>(list: T[], startIndex: number, endIndex: number): T[] {
  const result = Array.from(list);
  const [removed] = result.splice(startIndex, 1);
  result.splice(endIndex, 0, removed);
  return result;
}
