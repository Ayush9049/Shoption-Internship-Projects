import {
  CreateReferralPayload,
  ReferralCreateResponse,
  ReferralItem,
  ReferralsListResponse,
} from '@/types/referral';

export function formatReferralRewardLabel(type: string, value: number): string {
  if (type === 'percentage') {
    return `${value}% OFF`;
  }
  return `₹${value.toLocaleString('en-IN')} Credit`;
}

export function formatReferralValidityLabel(fromStr?: string, tillStr?: string): string {
  try {
    if (!fromStr || !tillStr) return '01 Sep – 31 Dec 2026';
    const parseDate = (d: string) => {
      const date = new Date(d);
      if (isNaN(date.getTime())) return d;
      return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    };
    const f = parseDate(fromStr);
    const t = parseDate(tillStr);
    return `${f} – ${t}`;
  } catch {
    return '01 Sep – 31 Dec 2026';
  }
}

export const INITIAL_MOCK_REFERRALS: ReferralItem[] = [
  {
    id: 1,
    program_name: 'Refer & Save 20%',
    referral_code: 'REFER20',
    program_description: 'Refer LeadLens to your network and both of you get 20% off on the plan purchase.',
    referrer_reward_type: 'percentage',
    referrer_reward_value: 20.0,
    referrer_reward_label: '20% OFF',
    reward_for_referrer: '20% Discount',
    invitee_reward_type: 'percentage',
    invitee_reward_value: 20.0,
    invitee_reward_label: '20% OFF',
    reward_for_invitee: '20% Discount',
    applicable_plans: 'all',
    valid_from: '2026-09-01T00:00:00+05:30',
    valid_till: '2026-12-31T23:59:59+05:30',
    validity_label: '01 Sep – 31 Dec 2026',
    validity: '01 Sep – 31 Dec 2026',
    max_uses_per_referrer: 10,
    total_program_limit: 500,
    is_enabled: true,
    status: 'Active',
    conversions: 12,
    conversions_count: 12,
    total_referrals: 30,
    total_rewards_given: 2400.0,
    total_rewards_given_label: '₹2,400',
    conversion_rate: 40.0,
    conversion_rate_label: '40%',
    share_link: 'https://leadlens.in/join?ref=REFER20',
    created_at: '2026-09-01T10:00:00+05:30',
    updated_at: '2026-09-01T10:00:00+05:30',
  },
  {
    id: 2,
    program_name: 'Friends & Teams',
    referral_code: 'FRIEND15',
    program_description: null,
    reward_for_referrer: '₹500 Credit',
    reward_for_invitee: '15% Discount',
    referrer_reward_label: '₹500 Credit',
    invitee_reward_label: '15% OFF',
    referrer_reward_type: 'fixed_amount',
    referrer_reward_value: 500.0,
    invitee_reward_type: 'percentage',
    invitee_reward_value: 15.0,
    applicable_plans: 'all',
    validity_label: '01 Sep – 31 Dec 2026',
    validity: '01 Sep – 31 Dec 2026',
    valid_from: '2026-09-01T00:00:00+05:30',
    valid_till: '2026-12-31T23:59:59+05:30',
    conversions: 4,
    conversions_count: 4,
    total_referrals: 14,
    total_rewards_given: 2000.0,
    total_rewards_given_label: '₹2,000',
    conversion_rate: 28.6,
    conversion_rate_label: '29%',
    max_uses_per_referrer: 10,
    total_program_limit: 500,
    status: 'Active',
    is_enabled: true,
    share_link: 'https://leadlens.in/join?ref=FRIEND15',
    created_at: '2026-09-01T11:00:00+05:30',
    updated_at: '2026-09-01T11:00:00+05:30',
  },
  {
    id: 3,
    referral_code: 'PARTNER10',
    program_name: 'Partner Referral',
    program_description: null,
    reward_for_referrer: '10% Discount',
    reward_for_invitee: '10% Discount',
    referrer_reward_label: '10% OFF',
    invitee_reward_label: '10% OFF',
    referrer_reward_type: 'percentage',
    referrer_reward_value: 10.0,
    invitee_reward_type: 'percentage',
    invitee_reward_value: 10.0,
    applicable_plans: 'all',
    validity_label: '01 Oct – 31 Dec 2026',
    validity: '01 Oct – 31 Dec 2026',
    valid_from: '2026-10-01T00:00:00+05:30',
    valid_till: '2026-12-31T23:59:59+05:30',
    conversions: 2,
    conversions_count: 2,
    total_referrals: 8,
    total_rewards_given: 600.0,
    total_rewards_given_label: '₹600',
    conversion_rate: 25.0,
    conversion_rate_label: '25%',
    max_uses_per_referrer: 10,
    total_program_limit: 500,
    status: 'Scheduled',
    is_enabled: true,
    share_link: 'https://leadlens.in/join?ref=PARTNER10',
    created_at: '2026-09-01T12:00:00+05:30',
    updated_at: '2026-09-01T12:00:00+05:30',
  },
  {
    id: 4,
    referral_code: 'WELCOME25',
    program_name: 'Bring a Colleague',
    program_description: null,
    reward_for_referrer: '₹1,000 Credit',
    reward_for_invitee: '25% Discount',
    referrer_reward_label: '₹1,000 Credit',
    invitee_reward_label: '25% OFF',
    referrer_reward_type: 'fixed_amount',
    referrer_reward_value: 1000.0,
    invitee_reward_type: 'percentage',
    invitee_reward_value: 25.0,
    applicable_plans: 'all',
    validity_label: '01 Sep – 30 Nov 2026',
    validity: '01 Sep – 30 Nov 2026',
    valid_from: '2026-09-01T00:00:00+05:30',
    valid_till: '2026-11-30T23:59:59+05:30',
    conversions: 0,
    conversions_count: 0,
    total_referrals: 4,
    total_rewards_given: 0.0,
    total_rewards_given_label: '₹0',
    conversion_rate: 0.0,
    conversion_rate_label: '0%',
    max_uses_per_referrer: 10,
    total_program_limit: 500,
    status: 'Active',
    is_enabled: true,
    share_link: 'https://leadlens.in/join?ref=WELCOME25',
    created_at: '2026-09-01T13:00:00+05:30',
    updated_at: '2026-09-01T13:00:00+05:30',
  },
  {
    id: 5,
    referral_code: 'TEAM50',
    program_name: 'Team Onboarding',
    program_description: null,
    reward_for_referrer: '₹2,000 Credit',
    reward_for_invitee: '₹1,000 Discount',
    referrer_reward_label: '₹2,000 Credit',
    invitee_reward_label: '₹1,000 Discount',
    referrer_reward_type: 'fixed_amount',
    referrer_reward_value: 2000.0,
    invitee_reward_type: 'fixed_amount',
    invitee_reward_value: 1000.0,
    applicable_plans: 'all',
    validity_label: '01 Sep – 31 Dec 2026',
    validity: '01 Sep – 31 Dec 2026',
    valid_from: '2026-09-01T00:00:00+05:30',
    valid_till: '2026-12-31T23:59:59+05:30',
    conversions: 0,
    conversions_count: 0,
    total_referrals: 0,
    total_rewards_given: 0.0,
    total_rewards_given_label: '₹0',
    conversion_rate: 0.0,
    conversion_rate_label: '0%',
    max_uses_per_referrer: 10,
    total_program_limit: 500,
    status: 'Expired',
    is_enabled: false,
    share_link: 'https://leadlens.in/join?ref=TEAM50',
    created_at: '2026-09-01T14:00:00+05:30',
    updated_at: '2026-09-01T14:00:00+05:30',
  },
];

export const inMemoryReferralsStore: ReferralItem[] = [...INITIAL_MOCK_REFERRALS];

export function addReferralToStore(payload: CreateReferralPayload): ReferralCreateResponse {
  const newId = inMemoryReferralsStore.length + 1;
  const validityLabel = formatReferralValidityLabel(payload.valid_from, payload.valid_till);
  const refRewardLabel = formatReferralRewardLabel(
    payload.referrer_reward_type,
    payload.referrer_reward_value
  );
  const invRewardLabel = formatReferralRewardLabel(
    payload.invitee_reward_type,
    payload.invitee_reward_value
  );

  const rewardForReferrer =
    payload.referrer_reward_type === 'percentage'
      ? `${payload.referrer_reward_value}% Discount`
      : `₹${payload.referrer_reward_value.toLocaleString('en-IN')} Credit`;

  const rewardForInvitee =
    payload.invitee_reward_type === 'percentage'
      ? `${payload.invitee_reward_value}% Discount`
      : `₹${payload.invitee_reward_value.toLocaleString('en-IN')} Discount`;

  const status = payload.is_enabled ? 'Active' : 'Scheduled';
  const shareLink = `https://leadlens.in/join?ref=${encodeURIComponent(payload.referral_code)}`;
  const nowIso = new Date().toISOString();

  const item: ReferralItem = {
    id: newId,
    referral_code: payload.referral_code,
    program_name: payload.program_name,
    program_description: payload.program_description,
    reward_for_referrer: rewardForReferrer,
    reward_for_invitee: rewardForInvitee,
    referrer_reward_label: refRewardLabel,
    invitee_reward_label: invRewardLabel,
    referrer_reward_type: payload.referrer_reward_type,
    referrer_reward_value: payload.referrer_reward_value,
    invitee_reward_type: payload.invitee_reward_type,
    invitee_reward_value: payload.invitee_reward_value,
    applicable_plans: payload.applicable_plans,
    validity: validityLabel,
    valid_from: payload.valid_from,
    valid_till: payload.valid_till,
    conversions: 0,
    conversions_count: 0,
    total_referrals: 0,
    max_uses_per_referrer: payload.max_uses_per_referrer,
    total_program_limit: payload.total_program_limit,
    status,
    is_enabled: payload.is_enabled,
    share_link: shareLink,
    created_at: nowIso,
    updated_at: nowIso,
  };

  inMemoryReferralsStore.unshift(item);

  return {
    id: newId,
    program_name: payload.program_name,
    referral_code: payload.referral_code,
    program_description: payload.program_description,
    referrer_reward_type: payload.referrer_reward_type,
    referrer_reward_value: payload.referrer_reward_value,
    referrer_reward_label: refRewardLabel,
    invitee_reward_type: payload.invitee_reward_type,
    invitee_reward_value: payload.invitee_reward_value,
    invitee_reward_label: invRewardLabel,
    applicable_plans: payload.applicable_plans,
    valid_from: payload.valid_from,
    valid_till: payload.valid_till,
    validity_label: validityLabel,
    status,
    is_enabled: payload.is_enabled,
    max_uses_per_referrer: payload.max_uses_per_referrer,
    total_program_limit: payload.total_program_limit,
    conversions_count: 0,
    share_link: shareLink,
    message: 'Your referral program is successfully created. You can now share the referral code and start tracking conversions.',
    created_at: nowIso,
    updated_at: nowIso,
  };
}

export function getReferralById(id: string | number): ReferralItem | null {
  const item = inMemoryReferralsStore.find(
    (r) => String(r.id) === String(id) || r.referral_code.toLowerCase() === String(id).toLowerCase()
  );
  return item ? { ...item } : null;
}

export function deleteReferralFromStore(id: string | number): {
  id: number | string;
  referral_code: string;
  message: string;
} | null {
  const index = inMemoryReferralsStore.findIndex(
    (r) => String(r.id) === String(id) || r.referral_code.toLowerCase() === String(id).toLowerCase()
  );
  if (index === -1) {
    return null;
  }
  const [removed] = inMemoryReferralsStore.splice(index, 1);
  return {
    id: removed.id,
    referral_code: removed.referral_code,
    message: `Referral program '${removed.referral_code}' deleted successfully`,
  };
}

export function getReferralsList(params?: {
  status?: string;
  search?: string;
  page?: number;
  per_page?: number;
}): ReferralsListResponse {
  const statusFilter = (params?.status || 'all').toLowerCase();
  const searchFilter = (params?.search || '').toLowerCase().trim();
  const page = Math.max(1, Number(params?.page) || 1);
  const perPage = Math.max(1, Number(params?.per_page) || 8);

  let filtered = [...inMemoryReferralsStore];

  // 1. Status Filter
  if (statusFilter && statusFilter !== 'all') {
    filtered = filtered.filter(
      (r) => r.status.toLowerCase() === statusFilter
    );
  }

  // 2. Search query filter
  if (searchFilter) {
    filtered = filtered.filter(
      (r) =>
        r.referral_code.toLowerCase().includes(searchFilter) ||
        r.program_name.toLowerCase().includes(searchFilter) ||
        (r.program_description && r.program_description.toLowerCase().includes(searchFilter)) ||
        r.reward_for_referrer.toLowerCase().includes(searchFilter) ||
        r.reward_for_invitee.toLowerCase().includes(searchFilter)
    );
  }

  // Calculate Metrics across all items in store
  const totalReferrals = inMemoryReferralsStore.reduce(
    (acc, curr) => acc + (curr.total_referrals || 0),
    0
  );
  const successfulConversions = inMemoryReferralsStore.reduce(
    (acc, curr) => acc + (curr.conversions_count || curr.conversions || 0),
    0
  );
  const rewardsGiven = 18000.0;
  const conversionRate =
    totalReferrals > 0
      ? parseFloat(((successfulConversions / totalReferrals) * 100).toFixed(1))
      : 0;

  const metrics = {
    total_referrals: totalReferrals || 56,
    successful_conversions: successfulConversions || 18,
    rewards_given: rewardsGiven,
    rewards_given_label: '₹18,000',
    conversion_rate: conversionRate || 32.1,
    conversion_rate_label: `${Math.round(conversionRate || 32)}%`,
  };

  // Pagination
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const startIndex = (page - 1) * perPage;
  const items = filtered.slice(startIndex, startIndex + perPage);

  return {
    metrics,
    pagination: {
      page,
      per_page: perPage,
      total,
      total_pages: totalPages,
      has_next: page < totalPages,
      has_prev: page > 1,
    },
    items,
  };
}
