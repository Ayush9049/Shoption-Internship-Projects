/**
 * LeadLens Enterprise Plan Management & Pricing Types
 * Derived from the official Owner Portal Plan Builder & Pricing API specification.
 */

export interface FeatureDetail {
  key: string;
  description: string;
}

export interface IconLibraryItem {
  key: string;
  label: string;
  category?: string;
}

export interface GstRate {
  id: number;
  title: string;
  gst_treatment: string;
  company: string;
  value: number;
  is_enabled: boolean;
}

export interface PlanPricingDetail {
  monthly: number;
  yearly: number;
}

export interface BackendPlan {
  id: number | string;
  name: string;
  tag?: string;
  short_description?: string;
  description?: string;
  icon?: string;
  status: 'published' | 'draft' | 'archived' | string;
  display_order?: number;
  currency?: string;
  monthly_price: number;
  yearly_price: number;
  yearly_savings_percent?: number;
  features?: string[];
  feature_details?: FeatureDetail[];
  pricing?: PlanPricingDetail;
  gst_rate_id?: number;
  gst_rate?: GstRate;
}

export interface PlanCreateRequest {
  name: string;
  tag?: string;
  short_description: string;
  icon: string;
  status: 'published' | 'draft' | 'archived' | string;
  display_order?: number;
  currency?: string;
  monthly_price: number;
  yearly_price: number;
  features: string[];
  gst_rate_id?: number;
}

export interface PlanUpdateRequest {
  name?: string;
  tag?: string;
  short_description?: string;
  icon?: string;
  status?: 'published' | 'draft' | 'archived' | string;
  display_order?: number;
  currency?: string;
  monthly_price?: number;
  yearly_price?: number;
  features?: string[];
  gst_rate_id?: number;
}

export interface UploadIconResponse {
  icon_url: string;
  filename: string;
  is_cloud: boolean;
  message: string;
}
