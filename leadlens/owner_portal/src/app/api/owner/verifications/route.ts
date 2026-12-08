import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/apiConfig';
import { getOwnerAuthHeader, getFreshOwnerToken } from '@/lib/ownerAuth';

export const MOCK_PENDING_VERIFICATIONS: any[] = [];
export const MOCK_REJECTED_VERIFICATIONS: any[] = [];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status') || 'pending';

  const baseUrl = getBackendBaseUrl();
  const candidateUrls = Array.from(new Set([
    `${baseUrl}/owner/verifications?status=${status}`,
    `http://127.0.0.1:8000/owner/verifications?status=${status}`,
    `http://localhost:8000/owner/verifications?status=${status}`,
  ]));

  let authHeader = await getOwnerAuthHeader(request);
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

      let response = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // If token expired or invalid, acquire a fresh owner token and retry
      if (response.status === 401) {
        const freshToken = await getFreshOwnerToken();
        if (freshToken) {
          authHeader = freshToken;
          response = await fetch(targetUrl, {
            method: 'GET',
            headers: { Accept: 'application/json', Authorization: freshToken },
          });
        }
      }

      if (response.ok) {
        const data = await response.json();
        return NextResponse.json({
          status: 'success',
          source: 'live_api',
          data: Array.isArray(data) ? data : data.data || MOCK_PENDING_VERIFICATIONS,
        });
      }
    } catch (_err) {
      // Continue to next candidate
    }
  }

  const fallbackData = status === 'rejected' ? MOCK_REJECTED_VERIFICATIONS : MOCK_PENDING_VERIFICATIONS;

  return NextResponse.json({
    status: 'success',
    source: 'mock_fallback',
    data: fallbackData,
  });
}
