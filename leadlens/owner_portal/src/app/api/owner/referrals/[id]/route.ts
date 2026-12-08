import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/apiConfig';
import { getOwnerAuthHeader } from '@/lib/ownerAuth';
import { deleteReferralFromStore, getReferralById } from '@/lib/referralStore';
import { ReferralDeleteResponse } from '@/types/referral';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const baseUrl = getBackendBaseUrl();
  const candidateUrls = Array.from(
    new Set([
      `${baseUrl}/owner/referrals/${id}`,
      `${baseUrl}/owner/referral/${id}`,
      `${baseUrl}/api/v1/owner/referrals/${id}`,
      `${baseUrl}/admin/referrals/${id}`,
      `http://127.0.0.1:8000/owner/referrals/${id}`,
      `http://localhost:8000/owner/referrals/${id}`,
      `http://127.0.0.1:8000/api/v1/owner/referrals/${id}`,
      `http://127.0.0.1:8000/owner/referral/${id}`,
      `http://127.0.0.1:8000/admin/referrals/${id}`,
      `http://localhost:8000/admin/referrals/${id}`,
    ])
  );

  const authHeader = await getOwnerAuthHeader(request);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (authHeader) {
    headers['Authorization'] = authHeader;
  }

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
          { detail: errJson.detail || `Referral program with ID ${id} not found` },
          { status: 404 }
        );
      }
    } catch {
      // Backend candidate unreachable, try next
    }
  }

  const found = getReferralById(id);
  if (!found) {
    return NextResponse.json(
      { detail: `Referral program with ID ${id} not found` },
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
      `${baseUrl}/owner/referrals/${id}`,
      `${baseUrl}/owner/referral/${id}`,
      `${baseUrl}/api/v1/owner/referrals/${id}`,
      `${baseUrl}/admin/referrals/${id}`,
      `http://127.0.0.1:8000/owner/referrals/${id}`,
      `http://localhost:8000/owner/referrals/${id}`,
      `http://127.0.0.1:8000/api/v1/owner/referrals/${id}`,
      `http://127.0.0.1:8000/owner/referral/${id}`,
      `http://127.0.0.1:8000/admin/referrals/${id}`,
      `http://localhost:8000/admin/referrals/${id}`,
    ])
  );

  const authHeader = await getOwnerAuthHeader(request);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (authHeader) {
    headers['Authorization'] = authHeader;
  }

  // Forward to backend candidates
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
        const resData: ReferralDeleteResponse = await response.json();
        // Also remove from local store
        deleteReferralFromStore(id);
        return NextResponse.json(resData, { status: 200 });
      } else if (response.status === 404) {
        const errJson = await response.json().catch(() => ({}));
        return NextResponse.json(
          { detail: errJson.detail || `Referral program with ID ${id} not found` },
          { status: 404 }
        );
      }
    } catch {
      // Backend candidate unreachable, try next
    }
  }

  // Fallback: Delete from local in-memory store
  const deleted = deleteReferralFromStore(id);
  if (!deleted) {
    return NextResponse.json(
      { detail: `Referral program with ID ${id} not found` },
      { status: 404 }
    );
  }

  return NextResponse.json(deleted, { status: 200 });
}
