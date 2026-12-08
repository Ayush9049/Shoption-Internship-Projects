/**
 * Maintenance Mode Types for LeadLens Enterprise Owner Portal
 */

export interface MaintenanceDocData {
  'Leadlens-Enterprise-Owner-Portal'?: boolean;
  message?: string;
  [key: string]: unknown;
}

export interface MaintenanceStatus {
  isMaintenance: boolean;
  isLoading: boolean;
  error: string | null;
  message: string | null;
  lastChecked: Date | null;
}

export interface MaintenanceContextValue extends MaintenanceStatus {
  refreshStatus: () => Promise<void>;
}
