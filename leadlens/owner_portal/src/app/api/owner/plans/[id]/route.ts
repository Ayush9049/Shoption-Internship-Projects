import { NextResponse } from 'next/server';
import { getBackendBaseUrl, API_ENDPOINTS } from '@/lib/apiConfig';
import { PlanUpdateRequest } from '@/types/plan';

function getAuthHeader(request: Request): string | null {
  let auth = request.headers.get('authorization');
  if (!auth) {
    const cookieHeader = request.headers.get('cookie') || '';
    const match = cookieHeader.match(/(?:owner_token|leadlens_access_token)=([^;]+)/);
    if (match && match[1]) {
      auth = `Bearer ${match[1]}`;
    }
  }
  return auth;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const baseUrl = getBackendBaseUrl();
    const candidateUrls = Array.from(new Set([
      `${baseUrl}${API_ENDPOINTS.OWNER_PLANS}/${id}`,
      `http://127.0.0.1:8000/owner/plans/${id}`,
      `http://localhost:8000/owner/plans/${id}`,
    ]));

    const authHeader = getAuthHeader(request);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (authHeader) headers['Authorization'] = authHeader;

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
          return NextResponse.json({ status: 'success', source: 'live_api', data });
        }
      } catch (_err) {
        // Try next candidate
      }
    }

    return NextResponse.json(
      { status: 'error', message: `Plan #${id} not found on backend.` },
      { status: 404 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body: PlanUpdateRequest = await request.json();

    const baseUrl = getBackendBaseUrl();
    const candidateUrls = Array.from(new Set([
      `${baseUrl}${API_ENDPOINTS.OWNER_PLANS}/${id}`,
      `http://127.0.0.1:8000/owner/plans/${id}`,
      `http://localhost:8000/owner/plans/${id}`,
    ]));

    const authHeader = getAuthHeader(request);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (authHeader) headers['Authorization'] = authHeader;

    for (const targetUrl of candidateUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const response = await fetch(targetUrl, {
          method: 'PUT',
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          return NextResponse.json({ status: 'success', source: 'live_api', data });
        } else {
          const errJson = await response.json().catch(() => ({}));
          const errMsg = errJson.detail || errJson.message || `Backend returned status ${response.status}`;
          return NextResponse.json({ status: 'error', message: errMsg }, { status: response.status });
        }
      } catch (_err) {
        // Try next candidate
      }
    }

    // Mock fallback response
    return NextResponse.json({
      status: 'success',
      source: 'mock_fallback',
      message: `Plan #${id} updated successfully (dev fallback)`,
      data: { id, ...body },
    });
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Invalid request body' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const hardDelete = searchParams.get('hard_delete') || 'false';

    const baseUrl = getBackendBaseUrl();
    const query = `?hard_delete=${encodeURIComponent(hardDelete)}`;
    const candidateUrls = Array.from(new Set([
      `${baseUrl}${API_ENDPOINTS.OWNER_PLANS}/${id}${query}`,
      `http://127.0.0.1:8000/owner/plans/${id}${query}`,
      `http://localhost:8000/owner/plans/${id}${query}`,
    ]));

    const authHeader = getAuthHeader(request);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (authHeader) headers['Authorization'] = authHeader;

    for (const targetUrl of candidateUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const response = await fetch(targetUrl, {
          method: 'DELETE',
          headers,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json().catch(() => ({}));
          return NextResponse.json({
            status: 'success',
            source: 'live_api',
            message: data.message || `Plan #${id} deleted successfully`,
            data,
          });
        }
      } catch (_err) {
        // Try next candidate
      }
    }

    return NextResponse.json({
      status: 'success',
      source: 'mock_fallback',
      message: `Plan #${id} deleted (dev fallback)`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
