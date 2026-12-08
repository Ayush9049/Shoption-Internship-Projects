/**
 * Referral Types Definition
 * Matches backend schemas in leadlens_newbackend/services/referrals
 */

export interface CreateReferralPayload {
  program_name: string;
  referral_code: string;
  program_description: string;
  referrer_reward_type: "percentage" | "fixed_amount";
  referrer_reward_value: number;
  invitee_reward_type: "percentage" | "fixed_amount";
  invitee_reward_value: number;
  applicable_plans: "all" | string[];
  valid_from: string;
  valid_till: string;
  max_uses_per_referrer: number;
  total_program_limit: number;
  is_enabled: boolean;
}

export interface ReferralCreateResponse {
  id: number | string;
  program_name: string;
  referral_code: string;
  program_description: string;
  referrer_reward_type: "percentage" | "fixed_amount" | string;
  referrer_reward_value: number;
  referrer_reward_label: string;
  invitee_reward_type: "percentage" | "fixed_amount" | string;
  invitee_reward_value: number;
  invitee_reward_label: string;
  applicable_plans: "all" | string[];
  valid_from: string;
  valid_till: string;
  validity_label: string;
  status: "Active" | "Scheduled" | "Expired" | string;
  is_enabled: boolean;
  max_uses_per_referrer: number;
  total_program_limit: number;
  conversions_count: number;
  share_link: string;
  message: string;
  created_at?: string;
  updated_at?: string;
}

export interface ReferralDeleteResponse {
  id: number | string;
  referral_code: string;
  message: string;
}

export interface ReferralMetrics {
  total_referrals: number;
  successful_conversions: number;
  rewards_given: number;
  rewards_given_label: string;
  conversion_rate: number;
  conversion_rate_label: string;
}

export interface ReferralPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ReferralItem {
  id: number | string;
  referral_code: string;
  program_name: string;
  program_description?: string | null;
  reward_for_referrer: string;
  reward_for_invitee: string;
  referrer_reward_label: string;
  invitee_reward_label: string;
  referrer_reward_type: "percentage" | "fixed_amount" | string;
  referrer_reward_value: number;
  invitee_reward_type: "percentage" | "fixed_amount" | string;
  invitee_reward_value: number;
  applicable_plans: "all" | string[];
  validity: string;
  validity_label?: string;
  valid_from: string;
  valid_till: string;
  conversions: number;
  conversions_count: number;
  total_referrals: number;
  total_rewards_given?: number;
  total_rewards_given_label?: string;
  conversion_rate?: number;
  conversion_rate_label?: string;
  max_uses_per_referrer: number;
  total_program_limit: number;
  status: "Active" | "Scheduled" | "Expired" | string;
  is_enabled: boolean;
  share_link: string;
  created_at?: string;
  updated_at?: string;
}

export interface ReferralsListResponse {
  metrics: ReferralMetrics;
  pagination: ReferralPagination;
  items: ReferralItem[];
}

export type ReferralItemResponse = ReferralItem;
