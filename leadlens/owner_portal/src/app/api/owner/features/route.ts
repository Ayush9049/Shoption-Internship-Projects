import { NextResponse } from 'next/server';
import { getBackendBaseUrl, API_ENDPOINTS } from '@/lib/apiConfig';
import { FeatureDetail } from '@/types/plan';

export const BUILTIN_FEATURES: FeatureDetail[] = [
  { key: 'auto_manual_dialer', description: 'Auto & Manual Dialer' },
  { key: 'inbound_outbound_calling', description: 'Inbound & Outbound Calling' },
  { key: 'call_recording_playback', description: 'Call Recording & Playback' },
  { key: 'call_disposition_notes', description: 'Call Disposition & Notes' },
  { key: 'lead_management', description: 'Lead Management' },
  { key: 'call_analytics_insights', description: 'Call Analytics & Insights' },
  { key: 'ai_sentiment_analysis', description: 'AI Sentiment Analysis' },
  { key: 'call_summaries', description: 'Call Summaries' },
  { key: 'team_campaign_performance', description: 'Team & Campaign Performance' },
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
    `${baseUrl}${API_ENDPOINTS.OWNER_FEATURES}`,
    'http://localhost:8000/owner/features',
    `${baseUrl}/public/features`,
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
          data: Array.isArray(data) ? data : data.data || BUILTIN_FEATURES,
        });
      }
    } catch (_err) {
      // Try next candidate
    }
  }

  return NextResponse.json({
    status: 'success',
    source: 'mock_fallback',
    data: BUILTIN_FEATURES,
  });
}
