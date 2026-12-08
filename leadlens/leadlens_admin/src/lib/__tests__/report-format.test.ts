import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getReportOrganizationInfo,
  escapeCsvCell,
  buildReportHeaderLines,
  buildKpiSummarySection,
  buildTableSection,
  buildReportFooterLines,
} from "../report-format-utils";
import {
  MOCK_AUTODIALER_REPORT,
  MOCK_WARRIOR_PERFORMANCE_REPORT,
  MOCK_SESSIONS_PAUSES_REPORT,
  MOCK_LEAD_OUTCOMES_REPORT,
  exportAutodialerReportCsv,
  exportWarriorPerformanceCsv,
  exportSessionsPausesCsv,
  exportLeadOutcomesCsv,
} from "../autodialer-report-api";

// Mock localStorage and DOM for node test environment
const mockStorage: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (key: string) => mockStorage[key] ?? null,
  setItem: (key: string, value: string) => {
    mockStorage[key] = String(value);
  },
  removeItem: (key: string) => {
    delete mockStorage[key];
  },
  clear: () => {
    for (const key in mockStorage) {
      delete mockStorage[key];
    }
  },
};

vi.stubGlobal("localStorage", mockLocalStorage);
vi.stubGlobal("window", { localStorage: mockLocalStorage });
vi.stubGlobal("document", {
  body: {
    appendChild: vi.fn(),
    removeChild: vi.fn(),
  },
  createElement: vi.fn(() => ({
    href: "",
    download: "",
    click: vi.fn(),
  })),
});
vi.stubGlobal("URL", {
  createObjectURL: vi.fn(() => "blob:mock-url"),
  revokeObjectURL: vi.fn(),
});

describe("Report Formatting & Organization Header Utility", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
  });

  describe("escapeCsvCell", () => {
    it("handles null and undefined values", () => {
      expect(escapeCsvCell(null)).toBe('""');
      expect(escapeCsvCell(undefined)).toBe('""');
      expect(escapeCsvCell("")).toBe('""');
    });

    it("wraps strings with commas in double quotes", () => {
      expect(escapeCsvCell("Aptra Agro, PVT LTD")).toBe('"Aptra Agro, PVT LTD"');
    });

    it("doubles existing internal quotes", () => {
      expect(escapeCsvCell('Call "VIP" Campaign')).toBe('"Call ""VIP"" Campaign"');
    });

    it("escapes percentages and numbers with spaces", () => {
      expect(escapeCsvCell("68.5%")).toBe('"68.5%"');
      expect(escapeCsvCell("14h 20m")).toBe('"14h 20m"');
    });
  });

  describe("getReportOrganizationInfo", () => {
    it("returns enterprise defaults when localStorage is empty", () => {
      const info = getReportOrganizationInfo();
      expect(info.orgName).toBe("Aptra Agro PVT LTD");
      expect(info.orgCode).toBe("APTRA01");
      expect(info.timezone).toBe("Asia/Kolkata");
    });

    it("reads custom organization details from localStorage", () => {
      mockLocalStorage.setItem("tenant_org_name", "Global Retail Logistics");
      mockLocalStorage.setItem("tenant_subdomain", "globalretail");
      mockLocalStorage.setItem("user_full_name", "Priya Sharma");
      mockLocalStorage.setItem("user_email", "priya@globalretail.com");

      const info = getReportOrganizationInfo();
      expect(info.orgName).toBe("Global Retail Logistics");
      expect(info.orgCode).toBe("globalretail");
      expect(info.userName).toBe("Priya Sharma");
      expect(info.userEmail).toBe("priya@globalretail.com");
    });
  });

  describe("buildReportHeaderLines", () => {
    it("generates a complete executive header block with organization specs", () => {
      mockLocalStorage.setItem("tenant_org_name", "Acme Corp");
      mockLocalStorage.setItem("tenant_subdomain", "acme");

      const lines = buildReportHeaderLines({
        reportTitle: "Auto Dialer - Executive Overview Report",
        dateRange: "10 Oct 2026 - 16 Oct 2026",
        filters: {
          Campaign: "Diwali Special Q3",
          Designation: "All Designations",
        },
      });

      const joined = lines.join("\n");
      expect(joined).toContain("ORGANIZATION & REPORT SPECIFICATIONS");
      expect(joined).toContain('Organization Name,"Acme Corp"');
      expect(joined).toContain("Organization Code,acme");
      expect(joined).toContain('Report Title,"Auto Dialer - Executive Overview Report"');
      expect(joined).toContain("Reporting Timezone");
      expect(joined).toContain("Date Range Filter");
      expect(joined).toContain("Active Filters");
      expect(joined).toContain("Security Classification");
    });
  });

  describe("buildKpiSummarySection", () => {
    it("generates structured KPI rows with context", () => {
      const lines = buildKpiSummarySection("Executive KPI Summary", [
        { metric: "Total Call Attempts", value: "1,248", comparisonOrContext: "+12% vs previous period" },
        { metric: "Connected Calls", value: "812", comparisonOrContext: "+8% vs previous period" },
      ]);

      const joined = lines.join("\n");
      expect(joined).toContain("EXECUTIVE KPI SUMMARY");
      expect(joined).toContain("Metric,Value,Period Benchmark / Context");
      expect(joined).toContain('"Total Call Attempts","1,248","+12% vs previous period"');
      expect(joined).toContain('"Connected Calls",812,"+8% vs previous period"');
    });
  });

  describe("buildTableSection & buildReportFooterLines", () => {
    it("generates clean table headers, rows, and footer summary", () => {
      const columns = [
        { key: "rank", label: "Rank" },
        { key: "name", label: "Employee Name" },
        { key: "score", label: "Connect Rate" },
      ];
      const rows = [
        { rank: 1, name: "Akash Sapkal", score: "69.4%" },
        { rank: 2, name: "Sneha Patil", score: "65.1%" },
      ];

      const tableLines = buildTableSection("Top Warriors", columns, rows);
      const footerLines = buildReportFooterLines(rows.length);

      const tableJoined = tableLines.join("\n");
      expect(tableJoined).toContain("TOP WARRIORS");
      expect(tableJoined).toContain('Rank,"Employee Name","Connect Rate"');
      expect(tableJoined).toContain('1,"Akash Sapkal","69.4%"');

      const footerJoined = footerLines.join("\n");
      expect(footerJoined).toContain("Summary: Total Records Exported: 2");
      expect(footerJoined).toContain("Status: Complete");
    });
  });

  describe("Export report functions execution in DOM environment", () => {
    it("triggers exportAutodialerReportCsv cleanly", () => {
      expect(() => exportAutodialerReportCsv(MOCK_AUTODIALER_REPORT)).not.toThrow();
    });

    it("triggers exportWarriorPerformanceCsv cleanly with table items", async () => {
      await expect(
        exportWarriorPerformanceCsv(
          { from: "2026-10-10", to: "2026-10-16" },
          MOCK_WARRIOR_PERFORMANCE_REPORT.table.items
        )
      ).resolves.not.toThrow();
    });

    it("triggers exportSessionsPausesCsv cleanly with table items", async () => {
      await expect(
        exportSessionsPausesCsv(
          { from: "2026-10-10", to: "2026-10-16" },
          MOCK_SESSIONS_PAUSES_REPORT.table.items
        )
      ).resolves.not.toThrow();
    });

    it("triggers exportLeadOutcomesCsv cleanly with table items", async () => {
      await expect(
        exportLeadOutcomesCsv(
          { from: "2026-10-10", to: "2026-10-16" },
          MOCK_LEAD_OUTCOMES_REPORT.table.items
        )
      ).resolves.not.toThrow();
    });
  });
});
