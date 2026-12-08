import { describe, it, expect } from "vitest";

describe("Dynamic Maintenance Mode Logic", () => {
  const parseMaintenanceDoc = (docData: Record<string, any> | undefined | null) => {
    if (!docData) {
      return { isMaintenance: false, message: "" };
    }
    const isMaintenance = Boolean(docData["Leadlens-Enterprise-Admin-Portal"]);
    const message = typeof docData["message"] === "string" ? docData["message"].trim() : "";
    return { isMaintenance, message };
  };

  it("should enable maintenance mode when Leadlens-Enterprise-Admin-Portal is true", () => {
    const docData = {
      "Leadlens-Enterprise-Admin-Portal": true,
      message: "Scheduled upgrades underway.",
    };
    const result = parseMaintenanceDoc(docData);
    expect(result.isMaintenance).toBe(true);
    expect(result.message).toBe("Scheduled upgrades underway.");
  });

  it("should disable maintenance mode when Leadlens-Enterprise-Admin-Portal is false", () => {
    const docData = {
      "Leadlens-Enterprise-Admin-Portal": false,
      message: "",
    };
    const result = parseMaintenanceDoc(docData);
    expect(result.isMaintenance).toBe(false);
  });

  it("should default to disabled when document is null or undefined", () => {
    expect(parseMaintenanceDoc(null).isMaintenance).toBe(false);
    expect(parseMaintenanceDoc(undefined).isMaintenance).toBe(false);
  });

  it("should default to disabled when the field does not exist in the document", () => {
    const docData = {
      leadlens_website: true,
      other_app: false,
    };
    const result = parseMaintenanceDoc(docData);
    expect(result.isMaintenance).toBe(false);
    expect(result.message).toBe("");
  });

  it("should handle truthy string or non-boolean values safely using boolean conversion", () => {
    expect(parseMaintenanceDoc({ "Leadlens-Enterprise-Admin-Portal": 1 }).isMaintenance).toBe(true);
    expect(parseMaintenanceDoc({ "Leadlens-Enterprise-Admin-Portal": 0 }).isMaintenance).toBe(false);
    expect(parseMaintenanceDoc({ "Leadlens-Enterprise-Admin-Portal": "" }).isMaintenance).toBe(false);
  });
});
