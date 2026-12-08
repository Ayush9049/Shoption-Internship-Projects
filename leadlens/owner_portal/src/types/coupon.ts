/**
 * Coupon Types Definition
 * Matches backend schemas in leadlens_newbackend/services/coupons
 */

export interface OrderConditions {
  min_order_amount: number;
  min_quantity: number;
  max_quantity: number;
}

export interface CustomerConditions {
  applicable_customer_group: string;
  applicable_plans?: string;
  valid_from: string;
  valid_till: string;
  validity_label?: string;
  max_usage_global: number;
  usage_count: number;
  per_user_limit: number;
}

export interface CreateCouponPayload {
  coupon_code: string;
  coupon_name?: string;
  coupon_description: string;
  is_enabled: boolean;
  discount_type: "percentage" | "amount" | "flat";
  discount_value: number;
  max_discount_amount: number;
  apply_discount_on: "grand_total" | "net_total" | string;
  order_conditions: OrderConditions;
  customer_conditions: CustomerConditions;
  // Optional flat fields for backend flexibility
  min_order_amount?: number;
  min_quantity?: number;
  max_quantity?: number;
  applicable_customer_group?: string;
  valid_from?: string;
  valid_till?: string;
  max_usage_global?: number;
  usage_count?: number;
  per_user_limit?: number;
}

export interface CouponCreateResponse {
  id: number | string;
  coupon_code: string;
  coupon_name?: string;
  coupon_description?: string;
  discount_type: string;
  discount_value: number;
  max_discount_amount: number;
  discount_label: string;
  valid_from: string;
  valid_till: string;
  validity_label: string;
  status: string;
  is_enabled: boolean;
  max_usage_global: number;
  usage_count: number;
  per_user_limit: number;
  share_link: string;
  message: string;
}

export interface CouponItemResponse {
  id: number | string;
  coupon_code: string;
  coupon_name: string;
  coupon_description?: string;
  discount: string;
  discount_type: "percentage" | "amount" | "flat";
  discount_value: number;
  max_discount_amount: number | null;
  discount_label?: string;
  apply_discount_on?: string;
  order_conditions?: OrderConditions;
  customer_conditions?: CustomerConditions;
  applicable_on: string;
  validity: string;
  valid_from: string;
  valid_till: string;
  validity_label?: string;
  usage: string;
  usage_count: number;
  max_usage_global: number;
  per_user_limit: number;
  status: "Active" | "Scheduled" | "Expired";
  is_enabled: boolean;
  share_link: string;
  created_at?: string;
  updated_at?: string;
}

export interface CouponMetrics {
  total_coupons: number;
  active: number;
  scheduled: number;
  expired: number;
}

export interface CouponPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface CouponsListResponse {
  metrics: CouponMetrics;
  pagination: CouponPagination;
  items: CouponItemResponse[];
}

export interface CouponStatusUpdateRequest {
  is_enabled?: boolean;
}

export interface CouponStatusUpdateResponse {
  id: number | string;
  coupon_code: string;
  is_enabled: boolean;
  status: "Active" | "Expired" | "Scheduled";
  message: string;
}

export interface CouponDeleteResponse {
  id: number | string;
  coupon_code: string;
  message: string;
}

export interface CouponDetailResponse {
  id: number;
  coupon_code: string;
  coupon_name: string;
  coupon_description: string;
  is_enabled: boolean;
  status: "Active" | "Scheduled" | "Expired";
  discount_type: "percentage" | "amount" | "flat" | string;
  discount_value: number;
  max_discount_amount: number | null;
  discount_label: string;
  apply_discount_on: string;
  order_conditions: {
    min_order_amount: number;
    min_quantity: number;
    max_quantity: number;
  };
  customer_conditions: {
    applicable_customer_group: string;
    applicable_plans: string;
    valid_from: string;
    valid_till: string;
    validity_label?: string;
    max_usage_global: number;
    usage_count: number;
    per_user_limit: number;
  };
  validity_label: string;
  share_link: string;
  created_at: string;
  updated_at: string;
}

export interface CouponNotFoundErrorResponse {
  detail: string;
}
