import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/apiConfig';
import { getOwnerAuthHeader } from '@/lib/ownerAuth';
import { toggleCouponStatusInStore } from '@/lib/couponStore';
import { CouponStatusUpdateRequest, CouponStatusUpdateResponse } from '@/types/coupon';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let body: CouponStatusUpdateRequest = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text);
    }
  } catch {
    // Empty body for automatic toggle
  }

  const baseUrl = getBackendBaseUrl();
  const candidateUrls = Array.from(
    new Set([
      `${baseUrl}/owner/coupons/${id}/status`,
      `${baseUrl}/owner/coupon/${id}/status`,
      `${baseUrl}/api/v1/owner/coupons/${id}/status`,
      `http://127.0.0.1:8000/owner/coupons/${id}/status`,
      `http://localhost:8000/owner/coupons/${id}/status`,
      `http://127.0.0.1:8000/api/v1/owner/coupons/${id}/status`,
      `http://127.0.0.1:8000/owner/coupon/${id}/status`,
    ])
  );

  const authHeader = await getOwnerAuthHeader(request);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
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
        method: 'PATCH',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const resData: CouponStatusUpdateResponse = await response.json();
        // Also sync local in-memory store
        toggleCouponStatusInStore(id, resData.is_enabled);
        return NextResponse.json(resData, { status: 200 });
      } else if (response.status === 404) {
        const errJson = await response.json().catch(() => ({}));
        return NextResponse.json(
          { detail: errJson.detail || `Coupon with ID ${id} not found` },
          { status: 404 }
        );
      }
    } catch {
      // Backend candidate unreachable, try next candidate
    }
  }

  // Fallback: update in-memory store
  const updated = toggleCouponStatusInStore(id, body?.is_enabled);
  if (!updated) {
    return NextResponse.json(
      { detail: `Coupon with ID ${id} not found` },
      { status: 404 }
    );
  }

  return NextResponse.json(updated, { status: 200 });
}
