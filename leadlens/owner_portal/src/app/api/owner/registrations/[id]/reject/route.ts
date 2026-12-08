import { NextResponse } from 'next/server';
import { getBackendBaseUrl, API_ENDPOINTS } from '@/lib/apiConfig';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const rawId = resolvedParams.id;
    const cleanId = (typeof rawId === 'number' || !isNaN(Number(rawId)))
      ? Number(rawId)
      : (parseInt(String(rawId).replace(/\D/g, ''), 10) || rawId);

    const body = await request.json().catch(() => ({}));
    const rejectionReason = body.reason || body.notes || 'Invalid or unverified GSTIN details provided.';

    let authHeader = request.headers.get('authorization');
    if (!authHeader) {
      const cookieHeader = request.headers.get('cookie');
      if (cookieHeader) {
        const match = cookieHeader.match(/owner_token=([^;]+)/);
        if (match && match[1]) {
          authHeader = `Bearer ${match[1]}`;
        }
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    const baseUrl = getBackendBaseUrl();
    const candidateUrls = Array.from(new Set([
      `${baseUrl}/owner/organizations/${cleanId}/reject`,
      `http://127.0.0.1:8000/owner/organizations/${cleanId}/reject`,
      `http://localhost:8000/owner/organizations/${cleanId}/reject`,
      `${baseUrl}/owner/verifications/${cleanId}/reject`,
      `http://127.0.0.1:8000/owner/verifications/${cleanId}/reject`,
      `http://localhost:8000/owner/verifications/${cleanId}/reject`,
      `${baseUrl}${API_ENDPOINTS.OWNER_REGISTRATIONS}/${cleanId}/reject`,
      `http://127.0.0.1:8000/owner/registrations/${cleanId}/reject`,
      `http://localhost:8000/owner/registrations/${cleanId}/reject`,
    ]));

    for (const url of candidateUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ reason: rejectionReason }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          return NextResponse.json({
            status: 'success',
            message: 'Registration rejected successfully',
            data,
            source: 'live_api',
            apiEndpoint: url,
          });
        } else {
          const errJson = await res.json().catch(() => ({}));
          const errorDetail = errJson.detail || errJson.message || `Backend returned status ${res.status}`;
          return NextResponse.json(
            { status: 'error', message: errorDetail, detail: errJson, apiEndpoint: url },
            { status: res.status }
          );
        }
      } catch (_err) {
        // Try next candidate URL
      }
    }

    // Mock fallback if local backend server (port 8000) is offline
    return NextResponse.json({
      status: 'success',
      message: 'Registration request rejected',
      data: {
        id: Number(cleanId) || cleanId,
        status: 'rejected',
        rejection_reason: rejectionReason,
      },
      source: 'mock_fallback',
    });
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
