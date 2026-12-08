import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/apiConfig';
import { getOwnerAuthHeader } from '@/lib/ownerAuth';
import { deleteCouponFromStore, getCouponById } from '@/lib/couponStore';
import { CouponDeleteResponse } from '@/types/coupon';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const baseUrl = getBackendBaseUrl();
  const candidateUrls = Array.from(
    new Set([
      `${baseUrl}/owner/coupons/${id}`,
      `${baseUrl}/owner/coupon/${id}`,
      `${baseUrl}/api/v1/owner/coupons/${id}`,
      `${baseUrl}/admin/coupons/${id}`,
      `http://127.0.0.1:8000/owner/coupons/${id}`,
      `http://localhost:8000/owner/coupons/${id}`,
      `http://127.0.0.1:8000/api/v1/owner/coupons/${id}`,
      `http://127.0.0.1:8000/owner/coupon/${id}`,
      `http://127.0.0.1:8000/admin/coupons/${id}`,
      `http://localhost:8000/admin/coupons/${id}`,
    ])
  );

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
        const resData = await response.json();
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

  // Fallback: look up in local store
  const found = getCouponById(id);
  if (!found) {
    return NextResponse.json(
      { detail: `Coupon with ID ${id} not found` },
      { status: 404 }
    );
  }

  return NextResponse.json(found, { status: 200 });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const baseUrl = getBackendBaseUrl();
  const candidateUrls = Array.from(
    new Set([
      `${baseUrl}/owner/coupons/${id}`,
      `${baseUrl}/owner/coupon/${id}`,
      `${baseUrl}/api/v1/owner/coupons/${id}`,
      `${baseUrl}/admin/coupons/${id}`,
      `http://127.0.0.1:8000/owner/coupons/${id}`,
      `http://localhost:8000/owner/coupons/${id}`,
      `http://127.0.0.1:8000/api/v1/owner/coupons/${id}`,
      `http://127.0.0.1:8000/owner/coupon/${id}`,
      `http://127.0.0.1:8000/admin/coupons/${id}`,
      `http://localhost:8000/admin/coupons/${id}`,
    ])
  );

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
        method: 'DELETE',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const resData: CouponDeleteResponse = await response.json();
        // Also remove from local in-memory store
        deleteCouponFromStore(id);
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

  // Fallback: delete from in-memory store
  const deleted = deleteCouponFromStore(id);
  if (!deleted) {
    return NextResponse.json(
      { detail: `Coupon with ID ${id} not found` },
      { status: 404 }
    );
  }

  return NextResponse.json(deleted, { status: 200 });
}
