export type RegistrationStatus = 'New' | 'Reviewed' | 'Approved' | 'Rejected' | 'pending' | 'approved' | 'rejected';

export interface CompanyRegistration {
  id: string;
  companyName: string;
  contactPerson: string;
  jobTitle: string;
  businessEmail: string;
  phone: string;
  industry: string;
  companyWebsite: string;
  companySize: string;
  gstin: string;
  companyRegNo: string;
  registeredAt: string; // ISO 8601 date string
  status?: RegistrationStatus;
  notes?: string;
  isNewNotification?: boolean;

  // Extended backend response fields from /owner/registrations
  legalName?: string;
  businessType?: string;
  pan?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
  addressLine1?: string;
  addressLine2?: string;
  rejectionReason?: string | null;
  rejection_reason?: string | null;
  rejected_at?: string | null;
  rejected_by?: number | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  verification_status?: string | null;
  is_verified?: boolean;
  plan_assignment_locked?: boolean;
}

export interface RegistrationApiResponse {
  status: string;
  count: number;
  data: CompanyRegistration[];
  total?: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
  source?: 'live_api' | 'mock_fallback';
  lastUpdated?: string;
}

