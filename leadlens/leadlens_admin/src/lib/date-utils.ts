import { RangePreset, DateRangeState } from "@/types/employee";

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000; // +05:30 in milliseconds

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/**
 * Returns UTC Date object adjusted to fixed Indian Standard Time (+05:30)
 */
function getISTDateParts(instant: string | number | Date): {
  year: number;
  month: number; // 0-11
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
} {
  const date = new Date(instant);
  if (isNaN(date.getTime())) {
    return { year: 1970, month: 0, day: 1, hours: 0, minutes: 0, seconds: 0 };
  }
  // Convert UTC timestamp to IST shifted timestamp
  const istTimeMs = date.getTime() + IST_OFFSET_MS;
  const istDate = new Date(istTimeMs);

  return {
    year: istDate.getUTCFullYear(),
    month: istDate.getUTCMonth(),
    day: istDate.getUTCDate(),
    hours: istDate.getUTCHours(),
    minutes: istDate.getUTCMinutes(),
    seconds: istDate.getUTCSeconds(),
  };
}

/**
 * Formats an ISO 8601 instant to fixed IST date string: "06 Oct 2026"
 */
export function formatISTDate(isoOrDate: string | number | Date | null | undefined): string {
  if (!isoOrDate) return "—";
  const { year, month, day } = getISTDateParts(isoOrDate);
  const dd = String(day).padStart(2, "0");
  const mmm = MONTHS_SHORT[month] || "Jan";
  return `${dd} ${mmm} ${year}`;
}

/**
 * Formats an ISO 8601 instant to fixed IST time string: "04:17 PM"
 */
export function formatISTTime(isoOrDate: string | number | Date | null | undefined): string {
  if (!isoOrDate) return "—";
  const { hours, minutes } = getISTDateParts(isoOrDate);
  const ampm = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const hh = String(h12).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  return `${hh}:${mm} ${ampm}`;
}

/**
 * Formats an ISO 8601 instant to fixed IST combined string: "06 Oct 2026 • 04:17 PM"
 */
export function formatISTDateTime(isoOrDate: string | number | Date | null | undefined): string {
  if (!isoOrDate) return "—";
  return `${formatISTDate(isoOrDate)} • ${formatISTTime(isoOrDate)}`;
}

/**
 * Formats duration in seconds into:
 * - "mm:ss" (e.g. 69s -> "01:09")
 * - "hh:mm:ss" over an hour (e.g. 3665s -> "01:01:05")
 * - Returns "—" if 0 or null
 */
export function formatCallDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "—";
  const totalSecs = Math.floor(seconds);
  const hours = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  if (hours > 0) {
    const hh = String(hours).padStart(2, "0");
    const mm = String(mins).padStart(2, "0");
    const ss = String(secs).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return `${mm}:${ss}`;
}

/**
 * Formats large talk times:
 * e.g. 151080 -> "41h 58m"
 * e.g. 172 -> "2m 52s"
 */
export function formatTalkTimeLarge(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "0h 0m";
  const totalSecs = Math.floor(seconds);
  const hours = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);

  if (hours === 0) {
    return `${mins}m`;
  }
  return `${hours}h ${mins}m`;
}

/**
 * Formats number using Indian English grouping (en-IN): e.g. 1460 -> "1,460"
 */
export function formatIndianNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return "0";
  return new Intl.NumberFormat("en-IN").format(value);
}

/**
 * Generates today's date in YYYY-MM-DD in IST
 */
export function getTodayIST(): string {
  const { year, month, day } = getISTDateParts(Date.now());
  const mm = String(month + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

/**
 * Subtracts N days from a YYYY-MM-DD string
 */
export function subtractDaysIST(dateStr: string, days: number): string {
  const parts = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  date.setUTCDate(date.getUTCDate() - days);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns difference in days between two YYYY-MM-DD dates inclusive
 */
export function getDaysDifference(from: string, to: string): number {
  const f = new Date(`${from}T00:00:00Z`).getTime();
  const t = new Date(`${to}T00:00:00Z`).getTime();
  const diff = Math.abs(t - f);
  return Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Compute date range state from preset or explicit from/to params
 */
export function computeDateRange(presetOrParam?: string | null, customFrom?: string | null, customTo?: string | null): DateRangeState {
  const today = getTodayIST();

  if (presetOrParam === "today") {
    return { preset: "today", from: today, to: today };
  }
  if (presetOrParam === "yesterday") {
    const yest = subtractDaysIST(today, 1);
    return { preset: "yesterday", from: yest, to: yest };
  }
  if (presetOrParam === "7d") {
    return { preset: "7d", from: subtractDaysIST(today, 6), to: today };
  }
  if (presetOrParam === "30d" || !presetOrParam) {
    if (customFrom && customTo) {
      // Validate up to 366 days
      const days = getDaysDifference(customFrom, customTo);
      if (days <= 366) {
        return { preset: "custom", from: customFrom, to: customTo };
      }
    }
    return { preset: "30d", from: subtractDaysIST(today, 29), to: today };
  }

  if (presetOrParam === "custom" && customFrom && customTo) {
    const days = getDaysDifference(customFrom, customTo);
    if (days > 366) {
      // capped at 366 days
      return { preset: "custom", from: subtractDaysIST(customTo, 365), to: customTo };
    }
    return { preset: "custom", from: customFrom, to: customTo };
  }

  return { preset: "30d", from: subtractDaysIST(today, 29), to: today };
}

/**
 * Compute date range specifically for Call Logs (default 7d, custom capped at 92 days)
 */
export function computeCallLogDateRange(
  presetOrParam?: string | null,
  customFrom?: string | null,
  customTo?: string | null
): { preset: "today" | "yesterday" | "7d" | "30d" | "custom"; from: string; to: string } {
  const today = getTodayIST();

  if (presetOrParam === "today") {
    return { preset: "today", from: today, to: today };
  }
  if (presetOrParam === "yesterday") {
    const yest = subtractDaysIST(today, 1);
    return { preset: "yesterday", from: yest, to: yest };
  }
  if (presetOrParam === "30d") {
    return { preset: "30d", from: subtractDaysIST(today, 29), to: today };
  }
  if (presetOrParam === "custom" && customFrom && customTo) {
    const days = getDaysDifference(customFrom, customTo);
    if (days > 92) {
      return { preset: "custom", from: subtractDaysIST(customTo, 91), to: customTo };
    }
    return { preset: "custom", from: customFrom, to: customTo };
  }

  // Default is 7d
  return { preset: "7d", from: subtractDaysIST(today, 6), to: today };
}

/**
 * Returns stable avatar initials (e.g. "Akash Madan Sapkal" -> "AS")
 */
export function getInitials(name: string | null | undefined): string {
  if (!name) return "—";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Stable avatar background color generated deterministically from full name
 */
export function getAvatarColor(name: string | null | undefined): { bg: string; text: string; border: string } {
  const palette = [
    { bg: "bg-blue-950/80", text: "text-blue-300", border: "border-blue-700/50" },
    { bg: "bg-emerald-950/80", text: "text-emerald-300", border: "border-emerald-700/50" },
    { bg: "bg-purple-950/80", text: "text-purple-300", border: "border-purple-700/50" },
    { bg: "bg-amber-950/80", text: "text-amber-300", border: "border-amber-700/50" },
    { bg: "bg-cyan-950/80", text: "text-cyan-300", border: "border-cyan-700/50" },
    { bg: "bg-pink-950/80", text: "text-pink-300", border: "border-pink-700/50" },
    { bg: "bg-indigo-950/80", text: "text-indigo-300", border: "border-indigo-700/50" },
    { bg: "bg-teal-950/80", text: "text-teal-300", border: "border-teal-700/50" },
  ];

  if (!name) return palette[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % palette.length;
  return palette[index];
}
