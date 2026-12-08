import { describe, it, expect } from "vitest";
import {
  formatNumber,
  formatDuration,
  getSubtreeEmployees,
  getDaysDiff,
  subtractDays
} from "../formatters";
import { DashboardEmployee } from "@/types/api";

describe("Number and Duration Formatters", () => {
  it("formats numbers using en-IN locale", () => {
    expect(formatNumber(22475)).toBe("22,475");
    expect(formatNumber(1000000)).toBe("10,00,000");
    expect(formatNumber(0)).toBe("0");
  });

  it("formats total seconds into hours and minutes", () => {
    expect(formatDuration(1559640, "hours")).toBe("433h 14m");
    expect(formatDuration(3600, "hours")).toBe("1h 0m");
    expect(formatDuration(120, "hours")).toBe("2m");
    expect(formatDuration(0, "hours")).toBe("0h 0m");
  });

  it("formats total seconds into mm:ss average format", () => {
    expect(formatDuration(69, "mmss")).toBe("01:09");
    expect(formatDuration(300, "mmss")).toBe("05:00");
    expect(formatDuration(0, "mmss")).toBe("00:00");
  });
});

describe("Date Math & Timezone Helpers", () => {
  it("calculates days difference correctly", () => {
    expect(getDaysDiff("2026-10-03", "2026-10-09")).toBe(7);
    expect(getDaysDiff("2026-10-01", "2026-10-01")).toBe(1);
  });

  it("subtracts days correctly crossing month boundary", () => {
    expect(subtractDays("2026-10-03", 5)).toBe("2026-09-28");
  });
});

describe("Filter Subtree Narrowing", () => {
  const employees: DashboardEmployee[] = [
    { id: 1, full_name: "Manager 1", designation_id: 1, designation_title: "Leader", reports_to_user_id: null },
    { id: 2, full_name: "Sub Manager 1.1", designation_id: 2, designation_title: "Leader", reports_to_user_id: 1 },
    { id: 3, full_name: "Warrior 1.1.1", designation_id: 3, designation_title: "Warrior", reports_to_user_id: 2 },
    { id: 4, full_name: "Manager 2", designation_id: 1, designation_title: "Leader", reports_to_user_id: null },
    { id: 5, full_name: "Warrior 2.1", designation_id: 3, designation_title: "Warrior", reports_to_user_id: 4 },
  ];

  it("narrows employees list to selected manager's subtree", () => {
    const subtreeManager1 = getSubtreeEmployees(employees, 1);
    const ids1 = subtreeManager1.map((e) => e.id);
    expect(ids1).toEqual([2, 3]);

    const subtreeManager2 = getSubtreeEmployees(employees, 4);
    const ids2 = subtreeManager2.map((e) => e.id);
    expect(ids2).toEqual([5]);
  });

  it("returns all employees when managerId is null", () => {
    expect(getSubtreeEmployees(employees, null)).toHaveLength(5);
  });
});
