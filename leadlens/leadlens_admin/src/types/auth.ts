export interface LoginRequest {
  email: string;
  password: string;
  org_code?: string;
  organization_code?: string;
}

export interface CheckEmailRequest {
  email: string;
}

export interface CheckEmailResponse {
  exists: boolean;
  email: string;
  first_time_user: boolean;
  password_set: boolean;
  auth_method: "password" | "otp" | "none" | string;
  org_code: string | null;
  org_name: string | null;
  message: string;
}

export interface SendLoginOtpRequest {
  email: string;
}

export interface SendLoginOtpResponse {
  message: string;
  email: string;
  expires_in_seconds: number;
}

export interface VerifyLoginOtpRequest {
  email: string;
  code: string;
}

export interface VerifyLoginOtpResponse {
  verified: boolean;
  first_time_login: boolean;
  setup_token: string | null;
  access_token: string | null;
  refresh_token: string | null;
  token_type: string | null;
  org_code: string | null;
  org_id: number | null;
  message: string;
  pending_onboarding?: boolean;
  pending_approval?: boolean;
  scope?: string;
  [key: string]: any;
}

export function isPendingApprovalResponse(data: any): boolean {
  if (!data) return false;

  const message = String(data.message || "").toLowerCase();
  if (
    message.includes("pending onboarding") ||
    message.includes("pending approval") ||
    message.includes("waiting for approval")
  ) {
    return true;
  }

  if (data.pending_onboarding === true || data.pending_approval === true) {
    return true;
  }

  if (data.setup_token && typeof data.setup_token === "string") {
    try {
      const parts = data.setup_token.split(".");
      if (parts.length === 3) {
        const payloadStr =
          typeof window !== "undefined"
            ? atob(parts[1])
            : Buffer.from(parts[1], "base64").toString("utf-8");
        const payload = JSON.parse(payloadStr);
        if (payload.scope === "onboarding" || payload.scope === "pending_approval") {
          return true;
        }
      }
    } catch (_) {}
  }

  if (data.first_time_login === false && data.setup_token && !data.access_token) {
    return true;
  }

  return false;
}

export interface SubscribedProductItem {
  plan_id: number;
  name: string;
  tag: string;
  icon: string;
  description: string;
  seats: number;
  billing_cycle: string;
  status: "pending_activation" | "active" | string;
  badge: string;
  status_message: string;
  can_assign: boolean;
}

export interface RecentTransactionItem {
  transaction_id: string;
  date: string;
  products: string;
  amount: number;
  status: string;
  invoice_no: string;
  invoice_download_url: string;
}

export interface OrganizationDetailsResponse {
  stage: "UNDER_REVIEW" | "ACTIVE" | string;
  resume_step?: string;
  message?: string;
  rejection_reason?: string | null;
  organization?: {
    id: number;
    name: string;
    org_code: string;
    is_verified: boolean;
    verification_status: "pending" | "verified" | string;
    plan_assignment_locked: boolean;
    rejection_reason?: string | null;
    rejected_at?: string | null;
    password_set?: boolean;
    admin_dashboard_url?: string;
  };
  review_status?: {
    badge: string;
    title: string;
    message: string;
  };
  stats?: {
    active_plans_count: number;
    total_users: number;
    next_renewal: string;
  };
  subscribed_products?: SubscribedProductItem[];
  recent_transactions?: RecentTransactionItem[];
}

export const MOCK_UNDER_REVIEW_DETAILS: OrganizationDetailsResponse = {
  stage: "UNDER_REVIEW",
  resume_step: "MY_PRODUCTS",
  message: "Account details retrieved successfully.",
  rejection_reason: null,
  organization: {
    id: 1,
    name: "Acme Agro Corp",
    org_code: "ORG1001",
    is_verified: false,
    verification_status: "pending",
    plan_assignment_locked: true,
    rejection_reason: null,
    rejected_at: null,
    password_set: true,
    admin_dashboard_url: "/admin",
  },
  review_status: {
    badge: "Under Review",
    title: "Your account is under review",
    message: "We're verifying your organization details and purchased plans. Your plans will be activated after approval.",
  },
  stats: {
    active_plans_count: 3,
    total_users: 25,
    next_renewal: "2027-11-26T18:00:00Z",
  },
  subscribed_products: [
    {
      plan_id: 1,
      name: "Connect",
      tag: "Standard",
      icon: "phone",
      description: "Manage outbound & inbound calls with a powerful dialer.",
      seats: 10,
      billing_cycle: "Monthly",
      status: "pending_activation",
      badge: "Pending Activation",
      status_message: "Awaiting activation",
      can_assign: false,
    },
    {
      plan_id: 2,
      name: "Insight",
      tag: "Standard",
      icon: "bar-chart",
      description: "Get call analytics, reporting and team performance insights.",
      seats: 5,
      billing_cycle: "Monthly",
      status: "pending_activation",
      badge: "Pending Activation",
      status_message: "Awaiting activation",
      can_assign: false,
    },
    {
      plan_id: 3,
      name: "WhatsApp Plan",
      tag: "Standard",
      icon: "message-circle",
      description: "Engage leads and customers on WhatsApp at scale.",
      seats: 10,
      billing_cycle: "Usage Based",
      status: "pending_activation",
      badge: "Pending Activation",
      status_message: "Awaiting activation",
      can_assign: false,
    },
  ],
  recent_transactions: [
    {
      transaction_id: "LL-TXN-20261126-001",
      date: "2026-11-26T12:00:00Z",
      products: "Connect, Insight, WhatsApp Plan",
      amount: 11199.38,
      status: "Payment Successful",
      invoice_no: "INV-202611-60928",
      invoice_download_url: "/public/invoices/INV-202611-60928",
    },
  ],
};

export const MOCK_ACTIVE_DETAILS: OrganizationDetailsResponse = {
  stage: "ACTIVE",
  resume_step: "MY_PRODUCTS",
  message: "Account details retrieved successfully.",
  rejection_reason: null,
  organization: {
    id: 1,
    name: "Acme Agro Corp",
    org_code: "ORG1001",
    is_verified: true,
    verification_status: "verified",
    plan_assignment_locked: false,
    rejection_reason: null,
    rejected_at: null,
    password_set: true,
    admin_dashboard_url: "/admin",
  },
  review_status: {
    badge: "Verified",
    title: "Account Activated",
    message: "Your organization is verified and all purchased plans are now active. You can assign plans to users and manage access.",
  },
  stats: {
    active_plans_count: 3,
    total_users: 25,
    next_renewal: "2027-12-16T00:00:00Z",
  },
  subscribed_products: [
    {
      plan_id: 1,
      name: "Connect Plan",
      tag: "Standard",
      icon: "phone",
      description: "Outbound & inbound calling with a powerful dialer.",
      seats: 10,
      billing_cycle: "Annual",
      status: "active",
      badge: "Active",
      status_message: "Ready for assignment",
      can_assign: true,
    },
    {
      plan_id: 2,
      name: "Insight Plan",
      tag: "Standard",
      icon: "bar-chart",
      description: "Call analytics, reporting and team performance insights.",
      seats: 5,
      billing_cycle: "Annual",
      status: "active",
      badge: "Active",
      status_message: "Ready for assignment",
      can_assign: true,
    },
    {
      plan_id: 3,
      name: "WhatsApp Plan",
      tag: "Standard",
      icon: "message-circle",
      description: "Engage leads and customers on WhatsApp at scale.",
      seats: 10,
      billing_cycle: "Annual",
      status: "active",
      badge: "Active",
      status_message: "Ready for assignment",
      can_assign: true,
    },
  ],
  recent_transactions: [
    {
      transaction_id: "LL-TXN-20261126-001",
      date: "2026-11-26T12:00:00Z",
      products: "Connect Plan, Insight Plan, WhatsApp Plan",
      amount: 11199.38,
      status: "Payment Successful",
      invoice_no: "INV-202611-60928",
      invoice_download_url: "/public/invoices/INV-202611-60928",
    },
  ],
};

export interface PlanQuotaOverviewItem {
  plan_id: number;
  name: string;
  tag?: string;
  icon?: string;
  description?: string;
  status: string;
  billing_cycle: string;
  plan_activated_on?: string;
  next_renewal_on?: string;
  total_seats: number;
  assigned_seats: number;
  available_seats: number;
  auto_renewal?: boolean;
  features?: string[];
}

export interface PlanQuotasOverviewResponse {
  total_active_plans: number;
  total_plans?: number;
  total_allocated_seats: number;
  total_assigned_seats: number;
  total_available_seats: number;
  active_plans: PlanQuotaOverviewItem[];
  plans?: PlanQuotaOverviewItem[];
}

export const MOCK_PLAN_QUOTAS_OVERVIEW: PlanQuotasOverviewResponse = {
  total_active_plans: 3,
  total_plans: 3,
  total_allocated_seats: 25,
  total_assigned_seats: 17,
  total_available_seats: 8,
  active_plans: [
    {
      plan_id: 1,
      name: "Connect Plan",
      tag: "Active",
      icon: "phone",
      description: "Outbound & inbound calling with a powerful dialer.",
      status: "Active",
      billing_cycle: "Annual",
      plan_activated_on: "2026-11-26T12:00:00Z",
      next_renewal_on: "2027-12-16T00:00:00Z",
      total_seats: 10,
      assigned_seats: 8,
      available_seats: 2,
      auto_renewal: true,
      features: [
        "Predictive Dialer",
        "Call Recording & Transcription",
        "CRM Sync"
      ]
    },
    {
      plan_id: 2,
      name: "Insight Plan",
      tag: "Active",
      icon: "bar-chart",
      description: "Call analytics, reporting and team performance insights.",
      status: "Active",
      billing_cycle: "Annual",
      plan_activated_on: "2026-11-26T12:00:00Z",
      next_renewal_on: "2027-12-16T00:00:00Z",
      total_seats: 5,
      assigned_seats: 3,
      available_seats: 2,
      auto_renewal: true,
      features: [
        "Executive Dashboard",
        "Team Hierarchy Reports",
        "Exportable Analytics"
      ]
    },
    {
      plan_id: 3,
      name: "WhatsApp Plan",
      tag: "Active",
      icon: "message-circle",
      description: "Engage leads and customers on WhatsApp at scale.",
      status: "Active",
      billing_cycle: "Annual",
      plan_activated_on: "2026-11-26T12:00:00Z",
      next_renewal_on: "2027-12-16T00:00:00Z",
      total_seats: 10,
      assigned_seats: 6,
      available_seats: 4,
      auto_renewal: true,
      features: [
        "Meta Cloud API",
        "Bulk Campaigns",
        "Automated Quick Replies"
      ]
    }
  ]
};

export interface SetInitialPasswordRequest {
  setup_token: string;
  password: string;
  confirm_password: string;
}

export interface SetInitialPasswordResponse {
  access_token: string;
  token_type?: string;
  must_change_password?: boolean;
  org_code?: string;
  org_id?: number;
  refresh_token?: string;
  [key: string]: any;
}

export interface UserProfile {
  id?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  name?: string;
  full_name?: string;
  role?: string;
  organization_id?: string;
  org_id?: string;
  [key: string]: any;
}

export interface LoginSuccessResponse {
  access_token: string;
  token_type?: string;
  is_initial_login?: boolean;
  must_change_password?: boolean;
  user?: UserProfile;
  [key: string]: any;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
  confirm_new_password: string;
}

export interface ChangePasswordSuccessResponse {
  message: string;
  is_initial_login: boolean;
}

export interface ValidationErrorItem {
  loc: (string | number)[];
  msg: string;
  type: string;
}

export interface LoginError422Response {
  detail: ValidationErrorItem[];
}

export interface LoginErrorGenericResponse {
  detail: string;
}

export interface PermissionItem {
  key: string;
  description: string;
}

export interface DesignationPermission {
  permission_key: string;
  scope: string;
}

export interface DesignationItem {
  id: number | string;
  title: string;
  level: number;
  is_system: boolean;
  created_at: string;
  permissions: DesignationPermission[];
}

export interface CreateDesignationRequest {
  title: string;
  level: number;
}

export interface CreateUserRequest {
  full_name: string;
  email: string;
  phone: string;
  company_phone?: string;
  personal_phone?: string;
  password: string;
  designation_id: number;
  reports_to_user_id: number;
  master_duration_hours?: number | null;
  send_email_to?: string;
}

export interface AssignedPlanItem {
  plan_id: number;
  name: string;
}

export interface UserPlanAssignmentItem {
  id: number;
  full_name: string;
  email: string;
  role: string;
  designation_id?: number | null;
  designation_title?: string | null;
  plan_id?: number | null;
  plan_name?: string | null;
  assigned_plans: AssignedPlanItem[];
}

export interface UserPlanAssignmentPaginatedResponse {
  total_users: number;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  users: UserPlanAssignmentItem[];
}

export interface UserResponseItem {
  id: number | string;
  full_name: string;
  email: string;
  phone?: string | null;
  company_phone?: string | null;
  personal_phone?: string | null;
  role?: string;
  status?: string;
  designation_id?: number | null;
  designation_title?: string | null;
  reports_to_user_id?: number | null;
  plan_id?: number | null;
  plan_name?: string | null;
  assigned_plans?: (AssignedPlanItem | string)[];
  master_duration_hours?: number | null;
  password_changed_at?: string | null;
  created_at?: string;
}

export const MOCK_USER_PLAN_ASSIGNMENTS_RESPONSE: UserPlanAssignmentPaginatedResponse = {
  total_users: 5,
  total: 5,
  page: 1,
  page_size: 10,
  total_pages: 1,
  users: [
    {
      id: 5,
      full_name: "Amit More",
      email: "amit.more@acmeagro.com",
      role: "employee",
      designation_id: 5,
      designation_title: "Telecaller",
      plan_id: null,
      plan_name: null,
      assigned_plans: [],
    },
    {
      id: 4,
      full_name: "Pooja Kulkarni",
      email: "pooja.kulkarni@acmeagro.com",
      role: "employee",
      designation_id: 4,
      designation_title: "Sales Executive",
      plan_id: 4,
      plan_name: "Connect",
      assigned_plans: [
        {
          plan_id: 4,
          name: "Connect",
        },
      ],
    },
    {
      id: 3,
      full_name: "Neha Deshmukh",
      email: "neha.deshmukh@acmeagro.com",
      role: "employee",
      designation_id: 3,
      designation_title: "Team Lead",
      plan_id: 4,
      plan_name: "Connect",
      assigned_plans: [
        {
          plan_id: 4,
          name: "Connect",
        },
      ],
    },
    {
      id: 2,
      full_name: "Rohit Shinde",
      email: "rohit.shinde@acmeagro.com",
      role: "employee",
      designation_id: 2,
      designation_title: "Sales Manager",
      plan_id: 4,
      plan_name: "Connect",
      assigned_plans: [
        {
          plan_id: 4,
          name: "Connect",
        },
        {
          plan_id: 5,
          name: "Whatsapp",
        },
      ],
    },
    {
      id: 1,
      full_name: "Ayush Gawali",
      email: "ayushgawali11@gmail.com",
      role: "super_admin",
      designation_id: 1,
      designation_title: "Super Admin",
      plan_id: null,
      plan_name: null,
      assigned_plans: [],
    },
  ],
};

export const MOCK_ONBOARDING_USERS: UserResponseItem[] = [
  {
    id: 5,
    full_name: "Amit More",
    email: "amit.more@acmeagro.com",
    role: "employee",
    status: "active",
    designation_id: 5,
    designation_title: "Telecaller",
    plan_id: null,
    plan_name: null,
    assigned_plans: [],
    created_at: "2026-11-26T10:00:00Z",
  },
  {
    id: 4,
    full_name: "Pooja Kulkarni",
    email: "pooja.kulkarni@acmeagro.com",
    role: "employee",
    status: "active",
    designation_id: 4,
    designation_title: "Sales Executive",
    plan_id: 4,
    plan_name: "Connect",
    assigned_plans: [
      {
        plan_id: 4,
        name: "Connect",
      },
    ],
    created_at: "2026-11-26T10:05:00Z",
  },
  {
    id: 3,
    full_name: "Neha Deshmukh",
    email: "neha.deshmukh@acmeagro.com",
    role: "employee",
    status: "active",
    designation_id: 3,
    designation_title: "Team Lead",
    plan_id: 4,
    plan_name: "Connect",
    assigned_plans: [
      {
        plan_id: 4,
        name: "Connect",
      },
    ],
    created_at: "2026-11-26T10:10:00Z",
  },
  {
    id: 2,
    full_name: "Rohit Shinde",
    email: "rohit.shinde@acmeagro.com",
    role: "employee",
    status: "active",
    designation_id: 2,
    designation_title: "Sales Manager",
    plan_id: 4,
    plan_name: "Connect",
    assigned_plans: [
      {
        plan_id: 4,
        name: "Connect",
      },
      {
        plan_id: 5,
        name: "Whatsapp",
      },
    ],
    created_at: "2026-11-26T10:15:00Z",
  },
  {
    id: 1,
    full_name: "Ayush Gawali",
    email: "ayushgawali11@gmail.com",
    phone: "+919876543210",
    role: "super_admin",
    status: "active",
    designation_id: 1,
    designation_title: "Super Admin",
    plan_id: null,
    plan_name: null,
    assigned_plans: [],
    created_at: "2026-11-26T10:20:00Z",
  },
];

export interface UserDurationProgressResponse {
  user_id: number;
  user_name?: string;
  full_name?: string;
  email: string;
  target_hours?: number | null;
  target_seconds?: number | null;
  actual_hours?: number;
  actual_seconds?: number;
  progress_pct?: number;
  remaining_hours: number;
  remaining_seconds?: number;
  remaining_formatted?: string;
  master_duration_hours?: number;
  current_talking_seconds?: number;
  current_talking_hours?: number;
  current_talking_formatted?: string;
  completion_percentage?: number;
  is_completed: boolean;
  is_app_enabled?: boolean;
  total_calls_counted?: number;
}

export interface UserSearchItem {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  role?: string;
  status?: string;
  designation_id?: number;
  designation_title?: string;
  reports_to_user_id?: number | null;
  plan_id?: string | number | null;
  created_at?: string;
}

export interface HierarchyNode {
  id: number;
  full_name: string;
  email: string;
  role?: string;
  status?: string;
  designation?: {
    id: number;
    title: string;
    level: number;
    is_system?: boolean;
    created_at?: string;
    permissions?: DesignationPermission[];
  } | null;
  reports_to_user_id?: number | null;
  children?: HierarchyNode[];
}

export interface PlanPricing {
  monthly: number | { price_per_user_per_month?: number };
  six_month?: number | { price_per_user_per_month?: number };
  yearly: number | { price_per_user_per_month?: number };
}

export interface PlanItem {
  id: number;
  name: string;
  display_order: number;
  features: string[];
  pricing: PlanPricing;
}

export interface TeamItem {
  leader_id: number;
  leader_name: string;
  team_size: number;
  leader_designation?: string;
  assigned_plan?: string | null;
  member_avatars?: string[];
}

export interface TeamMemberItem {
  id: number;
  full_name: string;
  designation_title?: string | null;
  plan_id?: number | string | null;
  plan_name?: string | null;
  status?: string;
  avatar_color?: string;
}

export interface AssignPlanRequest {
  plan_id: number;
  included_user_ids: number[];
}

export interface AssignPlanResponse {
  message: string;
}

export interface BulkAssignPlanRequest {
  user_ids: number[];
  plan_id: number;
  plan_ids?: number[];
}

export interface BulkAssignPlanResponse {
  message: string;
  assigned_count: number;
  plan_id?: number;
  plan_name?: string;
  total_seats?: number;
  assigned_seats?: number;
  available_seats?: number;
  updated_user_ids?: number[];
}

export interface SingleUserPlanUpdateRequest {
  plan_id: number | null;
}

export interface SingleUserPlanUpdateResponse {
  message: string;
  user_id: number;
  plan_id: number | null;
  plan_name: string | null;
}

export interface SingleUserPlanUpdateError {
  code: "QUOTA_EXCEEDED" | "PLAN_NOT_PURCHASED" | "NOT_FOUND" | "ORGANIZATION_NOT_VERIFIED" | string;
  message: string;
}

export interface PlanRenewalDurationItem {
  billing_cycle: "yearly" | "six_month" | "monthly" | string;
  title: string;
  price_per_user: number;
  savings_percent: number | null;
  badge: string | null;
  is_selected: boolean;
}

export interface PlanRenewalPreviewResponse {
  plan_id: number;
  name: string;
  tag?: string;
  icon?: string;
  description?: string;
  status_badge?: string;
  current_seats: number;
  assigned_seats?: number;
  current_expiry: string;
  selected_billing_cycle: string;
  selected_seats: number;
  new_expiry: string;
  durations: PlanRenewalDurationItem[];
  price_per_user: number;
  base_subtotal: number;
  discount_percent: number;
  discount_amount: number;
  net_taxable_amount: number;
  tax_rate: number;
  tax_amount: number;
  total_payable: number;
}

export interface PlanRenewalRequest {
  billing_cycle: "yearly" | "six_month" | "monthly" | string;
  seats: number;
  destination: "cart" | "direct" | string;
  cart_token?: string | null;
}

export interface PlanRenewalResponse {
  message: string;
  plan_id: number;
  plan_name: string;
  billing_cycle: string;
  seats: number;
  destination: "cart" | "direct" | string;
  cart_token: string | null;
  checkout_url: string | null;
  total_amount: number;
  subscription_status?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  invoice_no?: string | null;
}

export interface CartItemResponse {
  plan_id: number;
  name: string;
  tag?: string | null;
  icon?: string | null;
  quantity: number;
  unit_price: number;
  total: number;
  is_usage_based?: boolean;
  usage_rates?: {
    text?: string;
    media?: string;
    carousel?: string;
  } | null;
  gst_rate?: number;
  gst_title?: string;
  gst_amount?: number;
}

export interface CartResponse {
  cart_token: string;
  email?: string | null;
  billing_cycle?: string;
  items: CartItemResponse[];
  plan_subtotal: number;
  duration_discount?: number;
  duration_discount_percent?: number;
  duration_discount_message?: string | null;
  coupon_code?: string | null;
  coupon_discount?: number;
  coupon_message?: string | null;
  referral_code?: string | null;
  referral_discount?: number;
  referral_message?: string | null;
  total_discount: number;
  net_taxable_amount: number;
  taxes_gst?: number;
  taxes_gst_18?: number;
  total_monthly?: number;
  total_amount: number;
  created_at?: string;
  updated_at?: string;
}

export interface PublicCheckoutRequest {
  cart_token: string;
  org_name: string;
  legal_name?: string;
  gst_number?: string;
  contact_name: string;
  email: string;
  phone: string;
  address_line_1: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  billing_cycle?: string;
  payment_method: "card" | "upi" | "netbanking" | string;
  enable_autopay?: boolean;
}

export interface PublicCheckoutItemBreakdown {
  plan_id: number;
  name: string;
  quantity: number;
  unit_price: number;
  total: number;
  gst_rate?: number;
  gst_amount?: number;
}

export interface PublicCheckoutResponse {
  organization_id?: number;
  org_code?: string;
  invoice_no?: string;
  amount_paid?: number;
  status: "success" | "pending" | "failed" | string;
  verification_status?: string;
  plan_assignment_locked?: boolean;
  tenant_db_name?: string;
  message?: string;
  items_breakdown?: PublicCheckoutItemBreakdown[];
}

export interface CartCalculateItem {
  plan_id: number;
  quantity: number;
}

export interface CartCalculateRequest {
  billing_cycle?: string;
  items: CartCalculateItem[];
  coupon_code?: string | null;
  referral_code?: string | null;
}

export interface CartCalculateItemResponse {
  plan_id: number;
  name: string;
  tag?: string;
  icon?: string;
  quantity: number;
  unit_price: number;
  total: number;
  is_usage_based?: boolean;
  usage_rates?: {
    text?: string;
    media?: string;
    carousel?: string;
  } | null;
  gst_rate?: number;
  gst_title?: string;
  gst_amount?: number;
}

export interface CartCalculateResponse {
  billing_cycle: string;
  items: CartCalculateItemResponse[];
  plan_subtotal: number;
  duration_discount?: number;
  duration_discount_percent?: number;
  duration_discount_message?: string | null;
  coupon_code?: string | null;
  coupon_discount?: number;
  coupon_message?: string | null;
  referral_code?: string | null;
  referral_discount?: number;
  referral_message?: string | null;
  total_discount: number;
  net_taxable_amount: number;
  taxes_gst?: number;
  taxes_gst_18: number;
  total_monthly?: number;
  total_amount: number;
}

export interface UserPlanItem {
  id: number;
  full_name: string;
  email?: string;
  phone?: string;
  company_phone?: string;
  personal_phone?: string;
  designation_title?: string | null;
  plan_id?: number | string | null;
  plan_name?: string | null;
  status?: string;
  avatar_color?: string;
}

export interface UpdateUserPlanRequest {
  plan_id: number | null;
}

export interface UpdateUserPlanResponse {
  message: string;
}

export interface BillingBreakdownItem {
  plan_id: number;
  plan_name: string;
  user_count: number;
  price_per_seat: number;
  subtotal: number;
}

export interface BillingPreviewResponse {
  billing_cycle: string;
  breakdown: BillingBreakdownItem[];
  unassigned_user_count: number;
  total: number;
}

export interface MockCheckoutRequest {
  amount: number;
}

export interface MockCheckoutResponse {
  message: string;
  subscription_status: string;
  period_start?: string;
  period_end?: string;
}

export interface BillingStatusResponse {
  organization_id: number;
  org_name: string;
  org_status: string;
  subscription_status: string;
  period_start?: string;
  period_end?: string;
  billing_cycle?: string;
  is_active: boolean;
}

export type ApiResponseState = 
  | { type: 'idle' }
  | { type: 'loading' }
  | { type: 'success'; data: LoginSuccessResponse }
  | { type: 'error'; status: 401; message: string }
  | { type: 'error'; status: 403; message: string }
  | { type: 'error'; status: 422; errors: ValidationErrorItem[] }
  | { type: 'error'; status: number; message: string }
  | { type: 'network_error'; message: string };




export interface UserPhoneNumbersUpdateRequest {
  company_phone?: string | null;
  personal_phone?: string | null;
}

export interface BatchUserPhoneNumberItem {
  user_id: number;
  company_phone?: string | null;
  personal_phone?: string | null;
}

export interface BatchUserPhoneNumbersUpdateRequest {
  users: BatchUserPhoneNumberItem[];
}

export interface BatchUserPhoneNumbersUpdateResponse {
  success: boolean;
  updated_count: number;
  message: string;
}

export interface TenantUserPhoneItem {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  company_phone?: string | null;
  personal_phone?: string | null;
  role: string;
  status: string;
  designation_id?: number | null;
  designation_title?: string | null;
  reports_to_user_id?: number | null;
  plan_id?: number | null;
  master_duration_hours?: number;
  created_at: string;
}
