import { getWabaHeaders } from './wabaConfig';
import { getStoredToken } from './api';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
export const ERP_BASE_URL =
  process.env.NEXT_PUBLIC_ERP_BASE_URL ||
  process.env.ERP_BASE_URL ||
  ' ';

export function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? getStoredToken() : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface Contact {
  name: string;
  phone: string;
  variables?: string[];
}

export interface TemplateComponent {
  type: string;
  format?: string;  // 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'TEXT' — for HEADER components
  text?: string;
  buttons?: Array<{
    type: string;
    text: string;
    url?: string;
    phone_number?: string;
  }>;
  example?: {
    header_handle?: string[];
    header_text_named_params?: Array<{
      key: string;
      value: string;
    }>;
    body_text?: string[][];
  };
  cards?: Array<{
    components: TemplateComponent[];
  }>;
}

export interface Template {
  id: string;
  name: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED' | string;
  category: string;
  language: string;
  components: TemplateComponent[];
}

export interface ScheduledJobSummary {
  total: number;
  success: number;
  failed: number;
}

export interface ScheduledJob {
  job_id: string;
  template_name: string;
  language_code: string;
  scheduled_at: string;
  contacts_count: number;
  sender_name: string; // operator name
  status: 'scheduled' | 'sending' | 'completed' | 'failed';
  summary: ScheduledJobSummary | null;
  results: any[] | null;
  error?: string;
}

export interface CampaignPayload {
  contacts: Contact[];
  template_name: string;
  language_code: string;
  sender_name: string; // operator name
  header_media_url?: string;
  body_parameters?: string[];
  warriors?: string[];
  skip_warrior_assignment?: boolean;
}

export interface SchedulePayload {
  contacts: Contact[];
  template_name: string;
  language_code: string;
  scheduled_at: string; // ISO String
  sender_name: string; // operator name
  header_media_url?: string;
  body_parameters?: string[];
  warriors?: string[];
  skip_warrior_assignment?: boolean;
}

export interface CampaignSummary {
  total: number;
  success: number;
  failed: number;
}

export interface SendCampaignResponse {
  success: boolean;
  summary: CampaignSummary;
  crm_sync?: {
    status: boolean;
    message: string;
    data?: any;
  };
  results: Array<{
    phone: string;
    name: string;
    status: 'success' | 'failed';
    message_id?: string;
    error?: string;
  }>;
}

// ----------------------------------------------------
// API Core Client Wrapper
// ----------------------------------------------------

/**
 * Fetches message templates from Meta Graph API via Next.js proxy route.
 */
export async function fetchTemplates(customHeaders?: Record<string, string>): Promise<Template[]> {
  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const response = await fetch('/api/templates', {
    cache: 'no-store',
    headers: {
      ...dynamicHeaders,
      ...(customHeaders || {}),
    },
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch templates (${response.status})`);
  }
  return response.json();
}

/**
 * Uploads an Excel or CSV file containing contacts to the backend API to parse them.
 */
export async function uploadContacts(file: File): Promise<Contact[]> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/messages/upload-contacts', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to parse contact list sheet (${response.status})`);
  }
  return response.json();
}

/**
 * Uploads a header image file directly to Azure Blob Storage via our backend server.
 * Returns the uploaded asset's preview/file_url.
 */
export async function uploadHeaderImage(file: File): Promise<any> {
  const formData = new FormData();
  formData.append('file', file);
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/media/upload`, {
    method: 'POST',
    headers: {
      ...authHeaders,
    },
    body: formData,
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || errData.message || `Failed to upload header image (${response.status})`);
  }
  return response.json();
}

/**
 * Fetches the list of recently uploaded header images for the active tenant from backend server.
 */
export async function getHeaderImages(): Promise<any> {
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/media/recent`, {
    method: 'GET',
    headers: {
      ...authHeaders,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || errData.message || `Failed to fetch header images (${response.status})`);
  }
  return response.json();
}

/**
 * Sends a template message to a list of contacts immediately.
 */
export async function sendCampaign(data: CampaignPayload): Promise<SendCampaignResponse> {
  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const response = await fetch('/api/messages/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...dynamicHeaders,
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to run campaign send (${response.status})`);
  }
  return response.json();
}

export interface RecipientRecord {
  id: number;
  recipient_name?: string;
  phone_number: string;
  status: string;
  message_id?: string;
  delivered_at?: string;
  read_at?: string;
  error_log?: string;
  created_at?: string;
}

export interface CampaignHistoryItem {
  id: number;
  campaign_id: string;
  template_name: string;
  language_code: string;
  scheduled_at?: string;
  sender_name?: string;
  status: 'completed' | 'failed' | 'sending' | 'scheduled' | 'cancelled' | 'partially_failed' | string;
  total_count: number;
  success_count: number;
  delivered_count?: number;
  read_count?: number;
  failed_count: number;
  header_media_url?: string;
  body_parameters?: string;
  error?: string;
  created_at: string;
  updated_at?: string;
  recipients_count?: number;
  recipients?: RecipientRecord[];
}

/**
 * Schedules a campaign send for a future date/time.
 * Saves to the authenticated tenant's database in the backend server.
 */
export async function scheduleCampaign(data: SchedulePayload): Promise<any> {
  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/schedule`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...dynamicHeaders,
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 401) {
      throw new Error('Your session has expired or you are not authenticated. Please log in again.');
    }
    throw new Error(errData.detail || errData.message || `Failed to schedule broadcast (${response.status})`);
  }

  return response.json();
}

/**
 * Fetches all scheduled campaign jobs for the active tenant from the backend server database.
 */
export async function getScheduledJobs(): Promise<ScheduledJob[]> {
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/scheduled`, {
    headers: {
      ...authHeaders,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 401) {
      throw new Error('Authentication required to view scheduled broadcasts. Please log in.');
    }
    throw new Error(errData.detail || errData.message || `Failed to fetch scheduled queue (${response.status})`);
  }

  return response.json();
}

/**
 * Cancels an active scheduled campaign job in the tenant database.
 */
export async function cancelJob(jobId: string): Promise<any> {
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/scheduled/${jobId}`, {
    method: 'DELETE',
    headers: {
      ...authHeaders,
    },
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || errData.message || `Failed to cancel scheduled job (${response.status})`);
  }

  return response.json();
}

/**
 * Manually launches a scheduled campaign broadcast immediately.
 */
export async function executeScheduledJob(jobId: string): Promise<any> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/scheduled/${jobId}/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to execute scheduled job (${response.status})`);
  }
  return response.json();
}

/**
 * Fetches broadcast campaign history for the active tenant from the backend server database.
 */
export async function fetchCampaignHistory(skip = 0, limit = 100): Promise<CampaignHistoryItem[]> {
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/history?skip=${skip}&limit=${limit}`, {
    headers: {
      ...authHeaders,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch campaign history (${response.status})`);
  }
  return response.json();
}

/**
 * Fetches single campaign detail with all recipients from tenant database.
 */
export async function fetchCampaignDetail(campaignId: string): Promise<CampaignHistoryItem> {
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/history/${campaignId}`, {
    headers: {
      ...authHeaders,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch campaign details (${response.status})`);
  }
  return response.json();
}

export interface SavedAudienceSheet {
  id: string;
  fileName: string;
  uploadedAt: string;
  contactsCount: number;
  contacts: Contact[];
  uploadedBy?: string;
}

/**
 * Fetches all saved audience sheets for the organization from the tenant database.
 */
export async function getSavedAudiences(): Promise<SavedAudienceSheet[]> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/audiences`, {
    headers: {
      ...authHeaders,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch saved audiences (${response.status})`);
  }
  return response.json();
}

/**
 * Persists an uploaded audience sheet into the tenant database.
 */
export async function saveAudienceToDb(fileName: string, contacts: Contact[]): Promise<SavedAudienceSheet> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/audiences`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({
      file_name: fileName,
      contacts: contacts,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to save audience to database (${response.status})`);
  }
  return response.json();
}

/**
 * Deletes a saved audience sheet from the tenant database.
 */
export async function deleteAudienceFromDb(audienceId: string): Promise<any> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/audiences/${audienceId}`, {
    method: 'DELETE',
    headers: {
      ...authHeaders,
    },
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to delete saved audience (${response.status})`);
  }
  return response.json();
}

/**
 * Records an executed WhatsApp broadcast log directly into the logged-in tenant's database.
 */
export async function recordCampaignLog(payload: any): Promise<any> {
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/logs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to record broadcast log (${response.status})`);
  }
  return response.json();
}

/**
 * Manually backfills legacy ERP campaign logs into the active tenant database.
 */
export async function syncErpCampaignLogs(): Promise<any> {
  const authHeaders = getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/api/whatsapp/sync-from-erp`, {
    method: 'POST',
    headers: {
      ...authHeaders,
    },
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to sync ERP logs (${response.status})`);
  }
  return response.json();
}

export interface GlobalMetrics {
  broadcasted: number;
  sent: number;
  sent_pct: number;
  delivered: number;
  delivered_pct: number;
  read: number;
  read_pct: number;
  failed: number;
  failed_pct: number;
}

export interface TemplateMetrics {
  template_name: string;
  total: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
}

export interface LeaderboardCampaign {
  campaign_id: string;
  template_name: string;
  sender_name: string;
  scheduled_at: string;
  total: number;
  read_rate: number;
  delivery_rate: number;
  read_count: number;
  delivered_count: number;
}

export interface AnalyticsResponse {
  global: GlobalMetrics;
  templates: TemplateMetrics[];
  top_campaigns: LeaderboardCampaign[];
}

/**
 * Fetches dashboard aggregation metrics from backend analytics API.
 */
export async function fetchAnalytics(): Promise<AnalyticsResponse> {
  const response = await fetch('/api/analytics', {
    cache: 'no-store',
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch analytics intelligence (${response.status})`);
  }
  return response.json();
}

export interface RateCardConfig {
  currency: string;
  currency_symbol: string;
  marketing_rate: number;
  utility_rate: number;
  auth_rate: number;
  markup_fee: number;
  gst_rate: number;
}

export interface PricingSummary {
  total_broadcasted: number;
  total_sent: number;
  total_delivered: number;
  total_read: number;
  total_failed: number;
  total_meta_direct_cost: number;
  total_platform_markup: number;
  gross_subtotal: number;
  gst_amount: number;
  net_billed_total: number;
  cost_per_delivered: number;
  cost_per_read: number;
  wasted_failed_cost: number;
}

export interface CategoryPricingStat {
  volume: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  meta_cost: number;
  platform_markup: number;
  total: number;
}

export interface TemplatePricingItem {
  template_name: string;
  category: string;
  volume: number;
  delivered: number;
  read: number;
  meta_cost: number;
  platform_markup: number;
  total_cost: number;
  cost_per_delivered: number;
  cost_per_read: number;
  efficiency_rating: 'High ROI' | 'Optimal' | 'Needs Review';
}

export interface MonthlyBillingTrend {
  month: string;
  volume: number;
  meta_cost: number;
  platform_markup: number;
  subtotal: number;
  gst_amount: number;
  total_billed: number;
}

export interface CampaignBillingItem {
  campaign_id: string;
  template_name: string;
  category: string;
  sender_name: string;
  date: string;
  total_contacts: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
  meta_direct_cost: number;
  platform_markup: number;
  total_billing: number;
  cost_per_delivered: number;
  cost_per_read: number;
}

export interface PricingAnalyticsResponse {
  rate_card: RateCardConfig;
  summary: PricingSummary;
  categories: {
    MARKETING: CategoryPricingStat;
    UTILITY: CategoryPricingStat;
    AUTHENTICATION: CategoryPricingStat;
  };
  templates: TemplatePricingItem[];
  monthly_trends: MonthlyBillingTrend[];
  campaign_ledger: CampaignBillingItem[];
}

export interface RateCardParams {
  marketing_rate?: number;
  utility_rate?: number;
  auth_rate?: number;
  markup_fee?: number;
  gst_rate?: number;
  start_date?: string;
  end_date?: string;
}

/**
 * Fetches revenue and pricing analytics metrics from backend.
 */
export async function fetchPricingAnalytics(params?: RateCardParams): Promise<PricingAnalyticsResponse> {
  const query = new URLSearchParams();
  if (params?.marketing_rate !== undefined) query.set('marketing_rate', params.marketing_rate.toString());
  if (params?.utility_rate !== undefined) query.set('utility_rate', params.utility_rate.toString());
  if (params?.auth_rate !== undefined) query.set('auth_rate', params.auth_rate.toString());
  if (params?.markup_fee !== undefined) query.set('markup_fee', params.markup_fee.toString());
  if (params?.gst_rate !== undefined) query.set('gst_rate', params.gst_rate.toString());
  if (params?.start_date) query.set('start_date', params.start_date);
  if (params?.end_date) query.set('end_date', params.end_date);

  const queryStr = query.toString() ? `?${query.toString()}` : '';
  const authHeaders = getAuthHeaders();

  // Try direct FastAPI backend endpoint first
  try {
    const directUrl = `${API_BASE_URL}/api/whatsapp/analytics/pricing${queryStr}`;
    const directRes = await fetch(directUrl, {
      headers: { ...authHeaders },
      cache: 'no-store',
    });
    if (directRes.ok) {
      return await directRes.json();
    }
  } catch (directErr) {
    console.warn('Direct backend pricing analytics call failed, falling back to Next.js route handler:', directErr);
  }

  // Fallback to Next.js route handler with auth headers attached
  const url = `/api/analytics/pricing${queryStr}`;
  const response = await fetch(url, {
    headers: { ...authHeaders },
    cache: 'no-store',
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch pricing analytics (${response.status})`);
  }
  return response.json();
}

export interface CreateCarouselCardButton {
  type: 'URL' | 'PHONE_NUMBER' | 'QUICK_REPLY';
  text: string;
  url?: string;
  phone_number?: string;
}

export interface CreateCarouselCard {
  image_url: string;
  description: string;
  buttons: CreateCarouselCardButton[];
}

export interface CreateCarouselPayload {
  name: string;
  language: string;
  category: string;
  body_text: string;
  cards: CreateCarouselCard[];
}

export interface TemplateButtonInput {
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'COPY_CODE';
  text: string;
  url?: string;
  phone_number?: string;
  example_code?: string;
}

export interface CreateStandardTemplatePayload {
  template_type: 'standard';
  name: string;
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION' | string;
  language: string;
  header_type?: 'NONE' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  header_text?: string;
  header_media_url?: string;
  body_text: string;
  variable_examples?: string[];
  footer_text?: string;
  buttons?: TemplateButtonInput[];
}

export interface CreateCatalogueTemplatePayload {
  template_type: 'catalogue';
  name: string;
  category: 'MARKETING';
  language: string;
  body_text: string;
  variable_examples?: string[];
  footer_text?: string;
  catalog_id?: string;
}

export interface CreateCallPermissionTemplatePayload {
  template_type: 'call_permission';
  name: string;
  category: 'UTILITY';
  language: string;
  body_text: string;
  variable_examples?: string[];
  footer_text?: string;
}

export type CreateGenericTemplatePayload =
  | CreateStandardTemplatePayload
  | ({ template_type: 'carousel' } & CreateCarouselPayload)
  | CreateCatalogueTemplatePayload
  | CreateCallPermissionTemplatePayload;

/**
 * Creates and submits a new Carousel message template to Meta Graph API.
 */
export async function createCarouselTemplate(payload: CreateCarouselPayload): Promise<{
  status: boolean;
  message: string;
  template_name: string;
  meta_response: any;
}> {
  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const response = await fetch('/api/templates/create-carousel', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...dynamicHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to create carousel template (${response.status})`);
  }

  return response.json();
}

/**
 * Generic endpoint to create and submit any WhatsApp template to Meta Graph API.
 */
export async function createTemplate(payload: CreateGenericTemplatePayload): Promise<{
  status: boolean;
  message: string;
  template_name: string;
  meta_response: any;
}> {
  if (payload.template_type === 'carousel') {
    const { template_type, ...carouselPayload } = payload;
    return createCarouselTemplate(carouselPayload);
  }

  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const response = await fetch('/api/templates', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...dynamicHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to create template (${response.status})`);
  }

  return response.json();
}

export async function deleteTemplate(name: string): Promise<{
  status: boolean;
  message: string;
  meta_response?: any;
}> {
  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const response = await fetch(`/api/templates/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    headers: {
      ...dynamicHeaders,
    },
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to delete template (${response.status})`);
  }

  return response.json();
}

export async function editTemplate(templateId: string, payload: CreateGenericTemplatePayload): Promise<{
  status: boolean;
  message: string;
  meta_response?: any;
}> {
  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const response = await fetch(`/api/templates/${encodeURIComponent(templateId)}/edit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...dynamicHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to edit template (${response.status})`);
  }

  return response.json();
}





export interface WebhookConfig {
  org_code: string;
  callback_url: string;
  verify_token: string;
  last_active_at?: string | null;
  total_receipts_delivered?: number;
  total_receipts_read?: number;
}

/**
 * Fetches the organization's unique Meta Webhook Callback URL and Verify Token from the backend.
 */
export async function fetchWebhookConfig(): Promise<WebhookConfig> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/config/webhook-info`, {
    headers: {
      ...authHeaders,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch webhook configuration (${response.status})`);
  }

  return response.json();
}


export interface ReceiptPollingConfig {
  poll_url?: string;
  push_url?: string;
  enabled: boolean;
  auth_header_name?: string;
  api_key?: string;
  api_secret?: string;
  last_synced_at?: string | null;
  last_sync_status?: string | null;
  last_sync_message?: string | null;
  last_sync_count: number;
  is_custom: boolean;
  receipt_mode?: 'external_webhook' | 'direct_meta_webhook';
}

export interface ReceiptPollingSavePayload {
  poll_url: string;
  push_url?: string;
  enabled?: boolean;
  auth_header_name?: string;
  api_key?: string;
  api_secret?: string;
  receipt_mode?: 'external_webhook' | 'direct_meta_webhook';
}

export interface ReceiptSyncResult {
  success: boolean;
  message: string;
  synced_recipients: number;
  updated_delivered: number;
  updated_read: number;
  updated_failed: number;
  total_campaigns_checked: number;
  synced_from_url?: string;
}

/**
 * Fetches the tenant's receipt polling configuration and sync metrics.
 */
export async function fetchReceiptPollingConfig(): Promise<ReceiptPollingConfig> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/config/receipt-polling`, {
    headers: { ...authHeaders },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch receipt polling configuration (${response.status})`);
  }

  return response.json();
}

/**
 * Saves custom receipt polling configuration (URL, auth headers, credentials) for the tenant.
 */
export async function saveReceiptPollingConfig(payload: ReceiptPollingSavePayload): Promise<ReceiptPollingConfig> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/config/receipt-polling`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to save receipt polling configuration (${response.status})`);
  }

  return response.json();
}

/**
 * Triggers an immediate receipt polling and synchronization cycle from the tenant's configured endpoint.
 */
export async function triggerReceiptSync(): Promise<ReceiptSyncResult> {
  const authHeaders = getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/sync-receipts`, {
    method: 'POST',
    headers: { ...authHeaders },
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to sync delivery receipts (${response.status})`);
  }

  return response.json();
}

export interface DeliveryMetrics {
  broadcasted: number;
  delivered: number;
  delivered_pct: number;
  read: number;
  read_pct: number;
  sent: number;
  sent_pct: number;
  failed: number;
  failed_pct: number;
}

export interface TemplateMetricItem {
  template_name: string;
  total: number;
  delivered: number;
  delivered_pct: number;
  read: number;
  read_pct: number;
  sent: number;
  sent_pct: number;
  failed: number;
  failed_pct: number;
}

export interface TopCampaignItem {
  campaign_id: string;
  template_name: string;
  total_count: number;
  read_count: number;
  delivered_count: number;
  read_rate: number;
}

export interface RecentActivityItem {
  campaign_id: string;
  template_name: string;
  recipients_count: number;
  sender_name: string;
  launch_time: string;
  status: string;
}

export interface WhatsAppAnalyticsSummary {
  global_metrics: DeliveryMetrics;
  templates: TemplateMetricItem[];
  top_campaigns: TopCampaignItem[];
  recent_activity: RecentActivityItem[];
}

/**
 * Fetches aggregated delivery intelligence, per-template metrics, top campaigns, and recent activity.
 */
export async function fetchWhatsAppAnalyticsSummary(
  startDate?: string,
  endDate?: string
): Promise<WhatsAppAnalyticsSummary> {
  const authHeaders = getAuthHeaders();
  const params = new URLSearchParams();
  if (startDate) params.set('start_date', startDate);
  if (endDate) params.set('end_date', endDate);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/whatsapp/analytics/summary${qs}`, {
    headers: { ...authHeaders },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch analytics summary (${response.status})`);
  }

  return response.json();
}

/**
 * Safely parses any UTC/SQL/ISO datetime string and formats it into Indian timing (IST, UTC+05:30).
 * Example: "2026-11-06 07:03:17" -> "6 Nov 2026, 12:33 pm"
 */
export function formatIndianDateTime(val: string | number | Date | null | undefined): string {
  if (!val) return '—';
  try {
    let s = String(val).trim();
    if (!/[Zz]$/.test(s) && !/[+-]\d{2}:?\d{2}$/.test(s)) {
      s = s.replace(' ', 'T') + 'Z';
    }
    const d = new Date(s);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return String(val);
  }
}

export interface ExtendedCreditBalanceResponse {
  success: boolean;
  business_id?: string;
  business_name?: string;
  credit_type?: string;
  online_max_balance?: number;
  balance?: number;
  remaining_balance?: number;
  currency?: string;
  error?: string;
  error_code?: number;
  is_permission_error?: boolean;
  permission_needed?: string;
  instructions?: string;
  raw?: any;
}

/**
 * Fetches remaining credit balance from Meta Extended Credits API via proxy route.
 */
export async function fetchExtendedCreditBalance(businessId?: string): Promise<ExtendedCreditBalanceResponse> {
  const dynamicHeaders = typeof window !== 'undefined' ? getWabaHeaders() : {};
  const queryParam = businessId ? `?business_id=${encodeURIComponent(businessId)}` : '';
  const response = await fetch(`/api/analytics/balance${queryParam}`, {
    cache: 'no-store',
    headers: {
      ...dynamicHeaders,
    },
  });

  return response.json();
}

