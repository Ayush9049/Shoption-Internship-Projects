import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/apiConfig';
import { getOwnerAuthHeader } from '@/lib/ownerAuth';
import {
  getCouponsFilteredAndPaginated,
  addCouponToStore,
  formatValidityLabel,
  inMemoryCouponsStore,
} from '@/lib/couponStore';
import {
  CreateCouponPayload,
  CouponCreateResponse,
  CouponItemResponse,
  CouponsListResponse,
} from '@/types/coupon';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const statusParam = (searchParams.get('status') || 'all').toLowerCase();
  const searchParam = (searchParams.get('search') || '').trim();
  const pageParam = parseInt(searchParams.get('page') || '1', 10) || 1;
  const perPageParam = parseInt(searchParams.get('per_page') || '8', 10) || 8;

  const baseUrl = getBackendBaseUrl();
  const queryParams = new URLSearchParams();
  if (statusParam && statusParam !== 'all') {
    queryParams.set('status', statusParam);
  }
  if (searchParam) {
    queryParams.set('search', searchParam);
  }
  queryParams.set('page', String(pageParam));
  queryParams.set('per_page', String(perPageParam));
  const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';

  const candidateUrls = Array.from(new Set([
    `${baseUrl}/owner/coupons${queryString}`,
    `${baseUrl}/owner/coupon${queryString}`,
    `${baseUrl}/api/v1/owner/coupons${queryString}`,
    `http://127.0.0.1:8000/owner/coupons${queryString}`,
    `http://localhost:8000/owner/coupons${queryString}`,
    `http://127.0.0.1:8000/api/v1/owner/coupons${queryString}`,
    `http://127.0.0.1:8000/owner/coupon${queryString}`,
  ]));

  const authHeader = await getOwnerAuthHeader(request);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (authHeader) {
    headers['Authorization'] = authHeader;
  }

  // Forward to real backend candidates
  for (const targetUrl of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        // If backend returned the full structure { metrics, pagination, items }
        if (data && data.metrics && data.pagination && Array.isArray(data.items)) {
          return NextResponse.json(data);
        }

        // If backend returned wrapped or array
        const rawItems = (Array.isArray(data) ? data : data.items || data.data || []) as CouponItemResponse[];
        const activeCount = rawItems.filter((c) => (c.status || '').toLowerCase() === 'active').length;
        const scheduledCount = rawItems.filter((c) => (c.status || '').toLowerCase() === 'scheduled').length;
        const expiredCount = rawItems.filter((c) => (c.status || '').toLowerCase() === 'expired').length;

        const normalized: CouponsListResponse = {
          metrics: data.metrics || {
            total_coupons: rawItems.length,
            active: activeCount,
            scheduled: scheduledCount,
            expired: expiredCount,
          },
          pagination: data.pagination || {
            page: pageParam,
            per_page: perPageParam,
            total: rawItems.length,
            total_pages: Math.max(1, Math.ceil(rawItems.length / perPageParam)),
            has_next: pageParam * perPageParam < rawItems.length,
            has_prev: pageParam > 1,
          },
          items: rawItems,
        };
        return NextResponse.json(normalized);
      }
    } catch {
      // Try next candidate
    }
  }

  // Fallback from shared in-memory store
  const fallbackResponse = getCouponsFilteredAndPaginated(
    statusParam,
    searchParam,
    pageParam,
    perPageParam
  );

  return NextResponse.json(fallbackResponse);
}

export async function POST(request: Request) {
  try {
    const payload: CreateCouponPayload = await request.json();

    if (!payload.coupon_code) {
      return NextResponse.json(
        { status: 'error', message: 'coupon_code is required' },
        { status: 400 }
      );
    }

    const baseUrl = getBackendBaseUrl();
    const candidateUrls = Array.from(new Set([
      `${baseUrl}/owner/coupons`,
      `${baseUrl}/owner/coupon`,
      `${baseUrl}/api/v1/owner/coupons`,
      'http://127.0.0.1:8000/owner/coupons',
      'http://localhost:8000/owner/coupons',
      'http://127.0.0.1:8000/api/v1/owner/coupons',
      'http://127.0.0.1:8000/owner/coupon',
    ]));

    const authHeader = await getOwnerAuthHeader(request);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    // Try backend candidate URLs
    for (const targetUrl of candidateUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const response = await fetch(targetUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const resData = await response.json();
          return NextResponse.json(
            {
              status: 'success',
              source: 'live_api',
              data: resData,
            },
            { status: 201 }
          );
        } else {
          const errJson = await response.json().catch(() => ({}));
          const errMsg = errJson.detail || errJson.message || `Backend returned status ${response.status}`;
          return NextResponse.json(
            { status: 'error', message: errMsg },
            { status: response.status }
          );
        }
      } catch {
        // Network failure, try next candidate
      }
    }

    // Fallback response matching the exact API specification
    const validFrom = payload.customer_conditions?.valid_from || payload.valid_from || '2026-09-01T00:00:00+05:30';
    const validTill = payload.customer_conditions?.valid_till || payload.valid_till || '2026-12-01T23:59:59+05:30';
    const discountLabel = payload.discount_type === 'percentage'
      ? `${payload.discount_value}% OFF`
      : `₹${payload.discount_value} OFF`;

    const newId = inMemoryCouponsStore.length + 1;
    const createdCoupon: CouponCreateResponse = {
      id: newId,
      coupon_code: payload.coupon_code,
      coupon_name: payload.coupon_name || payload.coupon_code,
      coupon_description: payload.coupon_description,
      discount_type: payload.discount_type,
      discount_value: payload.discount_value,
      max_discount_amount: payload.max_discount_amount,
      discount_label: discountLabel,
      valid_from: validFrom,
      valid_till: validTill,
      validity_label: formatValidityLabel(validFrom, validTill),
      status: payload.is_enabled ? 'Active' : 'Expired',
      is_enabled: payload.is_enabled,
      max_usage_global: payload.customer_conditions?.max_usage_global ?? payload.max_usage_global ?? 100,
      usage_count: payload.customer_conditions?.usage_count ?? payload.usage_count ?? 0,
      per_user_limit: payload.customer_conditions?.per_user_limit ?? payload.per_user_limit ?? 1,
      share_link: `https://leadlens.in/checkout?coupon=${encodeURIComponent(payload.coupon_code)}`,
      message: 'Your coupon code has been created and is ready to be shared with customers.',
    };

    // Add to in-memory store
    const newStoreItem: CouponItemResponse = {
      id: newId,
      coupon_code: payload.coupon_code,
      coupon_name: payload.coupon_name || payload.coupon_code,
      coupon_description: payload.coupon_description,
      discount: discountLabel,
      discount_type: payload.discount_type,
      discount_value: payload.discount_value,
      max_discount_amount: payload.max_discount_amount,
      applicable_on: 'All Plans',
      validity: formatValidityLabel(validFrom, validTill),
      valid_from: validFrom,
      valid_till: validTill,
      usage: `0/${payload.customer_conditions?.max_usage_global ?? 100}`,
      usage_count: 0,
      max_usage_global: payload.customer_conditions?.max_usage_global ?? 100,
      per_user_limit: payload.customer_conditions?.per_user_limit ?? 1,
      status: payload.is_enabled ? 'Active' : 'Expired',
      is_enabled: payload.is_enabled,
      share_link: `https://leadlens.in/checkout?coupon=${encodeURIComponent(payload.coupon_code)}`,
      created_at: new Date().toISOString(),
    };
    addCouponToStore(newStoreItem);

    return NextResponse.json(
      {
        status: 'success',
        source: 'mock_fallback',
        data: createdCoupon,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request body';
    return NextResponse.json(
      { status: 'error', message },
      { status: 400 }
    );
  }
}
