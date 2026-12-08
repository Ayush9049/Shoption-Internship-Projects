import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/apiConfig';
import { GstRate } from '@/types/plan';

export const FIXED_GST_RATES: GstRate[] = [
  { id: 1, title: 'Non-GST', gst_treatment: 'Non-GST', company: 'LeadLens', value: 0.0, is_enabled: true },
  { id: 2, title: 'Exempted', gst_treatment: 'Exempted', company: 'LeadLens', value: 0.0, is_enabled: true },
  { id: 3, title: 'Nil-Rated', gst_treatment: 'Nil-Rated', company: 'LeadLens', value: 0.0, is_enabled: true },
  { id: 4, title: 'GST 5%', gst_treatment: 'Taxable', company: 'LeadLens', value: 5.0, is_enabled: true },
  { id: 5, title: 'GST 12%', gst_treatment: 'Taxable', company: 'LeadLens', value: 12.0, is_enabled: true },
  { id: 6, title: 'GST 18%', gst_treatment: 'Taxable', company: 'LeadLens', value: 18.0, is_enabled: true },
  { id: 7, title: 'GST 28%', gst_treatment: 'Taxable', company: 'LeadLens', value: 28.0, is_enabled: true },
];

function getAuthHeader(request: Request): string | null {
  return request.headers.get('authorization') || request.headers.get('Authorization');
}

export async function GET(request: Request) {
  const baseUrl = getBackendBaseUrl();
  const candidateUrls = Array.from(new Set([
    `${baseUrl}/owner/gst-rates`,
    'http://127.0.0.1:8000/owner/gst-rates',
    'http://localhost:8000/owner/gst-rates',
    `${baseUrl}/public/gst-rates`,
    'http://127.0.0.1:8000/public/gst-rates',
  ]));

  const authHeader = getAuthHeader(request);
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
        const data = await response.json();
        return NextResponse.json({
          status: 'success',
          source: 'live_api',
          data: Array.isArray(data) ? data : data.data || FIXED_GST_RATES,
        });
      }
    } catch (_err) {
      // Continue to next candidate
    }
  }

  return NextResponse.json({
    status: 'success',
    source: 'mock_fallback',
    data: FIXED_GST_RATES,
  });
}
