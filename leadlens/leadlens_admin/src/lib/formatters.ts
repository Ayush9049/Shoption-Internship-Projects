import { DashboardEmployee } from "@/types/api";

/**
 * Format number using Indian English locale (en-IN)
 * e.g. 22475 -> "22,475"
 */
export function formatNumber(value: number): string {
  if (value === null || value === undefined || isNaN(value)) return "0";
  return new Intl.NumberFormat("en-IN").format(value);
}

/**
 * Format total seconds into human readable duration
 * e.g. 1559640 -> "433h 14m"
 * e.g. 69 -> "01:09" (for average call length when format = "mmss")
 */
export function formatDuration(seconds: number, format: "hours" | "mmss" = "hours"): string {
  if (!seconds || seconds <= 0) return format === "mmss" ? "00:00" : "0h 0m";
  
  if (format === "mmss") {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const mm = String(mins).padStart(2, "0");
    const ss = String(secs).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  const hours = Math.floor(seconds / 3600);
  const remainingSecs = seconds % 3600;
  const mins = Math.floor(remainingSecs / 60);

  if (hours === 0) {
    return `${mins}m`;
  }
  return `${hours}h ${mins}m`;
}

/**
 * Get current date string formatted YYYY-MM-DD in a specific IANA timezone (e.g. Asia/Kolkata)
 */
export function getTodayInTimezone(timezone: string = "Asia/Kolkata"): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(new Date());
  } catch (e) {
    // fallback if timezone string invalid
    return new Date().toISOString().split("T")[0];
  }
}

/**
 * Subtract N days from a YYYY-MM-DD date string in organization timezone
 */
export function subtractDays(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().split("T")[0];
}

/**
 * Get difference in days between two YYYY-MM-DD date strings
 */
export function getDaysDiff(fromStr: string, toStr: string): number {
  const from = new Date(`${fromStr}T00:00:00Z`).getTime();
  const to = new Date(`${toStr}T00:00:00Z`).getTime();
  const diffTime = Math.abs(to - from);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Format YYYY-MM-DD to display string "Oct 03, 2026"
 */
export function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return "";
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

/**
 * Narrow employee list to manager's subtree based on reports_to_user_id
 */
export function getSubtreeEmployees(
  employees: DashboardEmployee[],
  managerId?: number | null
): DashboardEmployee[] {
  if (!managerId) return employees;

  const directAndIndirectIds = new Set<number>();
  
  // Breadth-first search / iterative subtree traversal
  const queue = [Number(managerId)];
  while (queue.length > 0) {
    const currentManagerId = queue.shift()!;
    const directReports = employees.filter(
      (e) => e.reports_to_user_id != null && Number(e.reports_to_user_id) === currentManagerId
    );
    
    for (const report of directReports) {
      const repId = Number(report.id);
      if (!directAndIndirectIds.has(repId)) {
        directAndIndirectIds.add(repId);
        queue.push(repId);
      }
    }
  }

  return employees.filter((e) => directAndIndirectIds.has(Number(e.id)));
}
