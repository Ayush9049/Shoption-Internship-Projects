import { NextResponse } from 'next/server';
import { getBackendBaseUrl, API_ENDPOINTS } from '@/lib/apiConfig';
import { IconLibraryItem } from '@/types/plan';

export const BUILTIN_ICON_LIBRARY: IconLibraryItem[] = [
  { key: 'phone', label: 'Phone / Calling', category: 'communication' },
  { key: 'chart-bar', label: 'Analytics & Performance', category: 'analytics' },
  { key: 'message-circle', label: 'Messaging / Chat', category: 'communication' },
  { key: 'mic', label: 'Voice & Audio', category: 'media' },
  { key: 'grid', label: 'Modules & Tools', category: 'general' },
  { key: 'layers', label: 'Platform Stack', category: 'general' },
  { key: 'waveform', label: 'Dialer Waveform', category: 'media' },
  { key: 'zap', label: 'Power & Automation', category: 'productivity' },
  { key: 'shield', label: 'Security & Compliance', category: 'security' },
  { key: 'settings', label: 'Custom Management', category: 'system' },
];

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

export async function GET(request: Request) {
  const baseUrl = getBackendBaseUrl();
  const candidateUrls = Array.from(new Set([
    `${baseUrl}${API_ENDPOINTS.OWNER_PLANS_ICON_LIBRARY}`,
    'http://localhost:8000/owner/plans/icon-library',
    `${baseUrl}/public/plans/icon-library`,
  ]));

  const authHeader = getAuthHeader(request);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (authHeader) headers['Authorization'] = authHeader;

  for (const targetUrl of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const response = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        return NextResponse.json({
          status: 'success',
          source: 'live_api',
          data: Array.isArray(data) ? data : data.data || BUILTIN_ICON_LIBRARY,
        });
      }
    } catch (_err) {
      // Try next candidate
    }
  }

  return NextResponse.json({
    status: 'success',
    source: 'mock_fallback',
    data: BUILTIN_ICON_LIBRARY,
  });
}
