import { NextResponse } from 'next/server';
import { getBackendBaseUrl, API_ENDPOINTS } from '@/lib/apiConfig';
import { BackendPlan, PlanCreateRequest } from '@/types/plan';

export const INITIAL_MOCK_PLANS: BackendPlan[] = [
  {
    id: 1,
    name: 'Connect',
    tag: '',
    short_description: 'Outbound & inbound calling with a powerful dialer.',
    icon: 'phone',
    status: 'published',
    display_order: 1,
    currency: 'INR',
    monthly_price: 499,
    yearly_price: 4990,
    yearly_savings_percent: 17,
    features: ['auto_manual_dialer', 'inbound_outbound_calling', 'call_recording_playback', 'call_disposition_notes'],
    feature_details: [
      { key: 'auto_manual_dialer', description: 'Auto & Manual Dialer' },
      { key: 'inbound_outbound_calling', description: 'Inbound & Outbound Calling' },
      { key: 'call_recording_playback', description: 'Call Recording & Playback' },
      { key: 'call_disposition_notes', description: 'Call Disposition & Notes' },
    ],
    pricing: { monthly: 499, yearly: 4990 },
  },
  {
    id: 2,
    name: 'Insight',
    tag: 'Most Popular',
    short_description: 'Call analytics, reporting and team performance insights.',
    icon: 'chart-bar',
    status: 'published',
    display_order: 2,
    currency: 'INR',
    monthly_price: 799,
    yearly_price: 7990,
    yearly_savings_percent: 17,
    features: ['auto_manual_dialer', 'inbound_outbound_calling', 'call_recording_playback', 'call_disposition_notes', 'call_analytics_insights', 'team_campaign_performance'],
    feature_details: [
      { key: 'auto_manual_dialer', description: 'Auto & Manual Dialer' },
      { key: 'inbound_outbound_calling', description: 'Inbound & Outbound Calling' },
      { key: 'call_recording_playback', description: 'Call Recording & Playback' },
      { key: 'call_disposition_notes', description: 'Call Disposition & Notes' },
      { key: 'call_analytics_insights', description: 'Call Analytics & Insights' },
      { key: 'team_campaign_performance', description: 'Team & Campaign Performance' },
    ],
    pricing: { monthly: 799, yearly: 7990 },
  },
  {
    id: 3,
    name: 'Intelligence',
    tag: '',
    short_description: 'AI-powered call intelligence, sentiment analysis and advanced summaries.',
    icon: 'zap',
    status: 'published',
    display_order: 3,
    currency: 'INR',
    monthly_price: 1299,
    yearly_price: 12990,
    yearly_savings_percent: 17,
    features: ['auto_manual_dialer', 'inbound_outbound_calling', 'call_recording_playback', 'call_disposition_notes', 'call_analytics_insights', 'ai_sentiment_analysis', 'call_summaries', 'team_campaign_performance'],
    feature_details: [
      { key: 'auto_manual_dialer', description: 'Auto & Manual Dialer' },
      { key: 'inbound_outbound_calling', description: 'Inbound & Outbound Calling' },
      { key: 'call_recording_playback', description: 'Call Recording & Playback' },
      { key: 'call_disposition_notes', description: 'Call Disposition & Notes' },
      { key: 'call_analytics_insights', description: 'Call Analytics & Insights' },
      { key: 'ai_sentiment_analysis', description: 'AI Sentiment Analysis' },
      { key: 'call_summaries', description: 'Call Summaries' },
      { key: 'team_campaign_performance', description: 'Team & Campaign Performance' },
    ],
    pricing: { monthly: 1299, yearly: 12990 },
  },
  {
    id: 4,
    name: 'Starter',
    tag: '',
    short_description: 'Basic single-agent calling dialer for testing and trial campaigns.',
    icon: 'mic',
    status: 'draft',
    display_order: 4,
    currency: 'INR',
    monthly_price: 299,
    yearly_price: 2990,
    yearly_savings_percent: 17,
    features: ['auto_manual_dialer', 'call_disposition_notes'],
    feature_details: [
      { key: 'auto_manual_dialer', description: 'Auto & Manual Dialer' },
      { key: 'call_disposition_notes', description: 'Call Disposition & Notes' },
    ],
    pricing: { monthly: 299, yearly: 2990 },
  },
  {
    id: 5,
    name: 'OmniChannel AI',
    tag: '',
    short_description: 'Unified calling, WhatsApp automation and AI conversation intelligence.',
    icon: 'message-circle',
    status: 'draft',
    display_order: 5,
    currency: 'INR',
    monthly_price: 1999,
    yearly_price: 19990,
    yearly_savings_percent: 17,
    features: ['auto_manual_dialer', 'inbound_outbound_calling', 'call_recording_playback', 'call_disposition_notes', 'call_analytics_insights', 'ai_sentiment_analysis', 'call_summaries'],
    feature_details: [
      { key: 'auto_manual_dialer', description: 'Auto & Manual Dialer' },
      { key: 'inbound_outbound_calling', description: 'Inbound & Outbound Calling' },
      { key: 'call_recording_playback', description: 'Call Recording & Playback' },
      { key: 'call_disposition_notes', description: 'Call Disposition & Notes' },
      { key: 'call_analytics_insights', description: 'Call Analytics & Insights' },
      { key: 'ai_sentiment_analysis', description: 'AI Sentiment Analysis' },
      { key: 'call_summaries', description: 'Call Summaries' },
    ],
    pricing: { monthly: 1999, yearly: 19990 },
  },
];

let inMemoryPlansStore: BackendPlan[] = [...INITIAL_MOCK_PLANS];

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
  const { searchParams } = new URL(request.url);
  const statusParam = (searchParams.get('status') || 'all').toLowerCase();

  const baseUrl = getBackendBaseUrl();
  const query = statusParam && statusParam !== 'all' ? `?status=${encodeURIComponent(statusParam)}` : '';
  const candidateUrls = Array.from(new Set([
    `${baseUrl}${API_ENDPOINTS.OWNER_PLANS}${query}`,
    `http://127.0.0.1:8000/owner/plans${query}`,
    `http://localhost:8000/owner/plans${query}`,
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
          data: Array.isArray(data) ? data : data.data || data.items || [],
        });
      }
    } catch (_err) {
      // Try next candidate or fallback
    }
  }

  // Fallback for dev / offline backend
  let filtered = [...inMemoryPlansStore];
  if (statusParam && statusParam !== 'all') {
    if (statusParam === 'drafts' || statusParam === 'draft') {
      filtered = filtered.filter((p) => p.status.toLowerCase() === 'draft');
    } else if (statusParam === 'archived') {
      filtered = filtered.filter((p) => p.status.toLowerCase() === 'archived');
    } else if (statusParam === 'published') {
      filtered = filtered.filter((p) => p.status.toLowerCase() === 'published');
    }
  }

  return NextResponse.json({
    status: 'success',
    source: 'mock_fallback',
    data: filtered,
  });
}

export async function POST(request: Request) {
  try {
    const payload: PlanCreateRequest = await request.json();

    const baseUrl = getBackendBaseUrl();
    const candidateUrls = Array.from(new Set([
      `${baseUrl}${API_ENDPOINTS.OWNER_PLANS}`,
      'http://127.0.0.1:8000/owner/plans',
      'http://localhost:8000/owner/plans',
    ]));

    const authHeader = getAuthHeader(request);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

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
          const data = await response.json();
          return NextResponse.json(
            { status: 'success', source: 'live_api', data },
            { status: 201 }
          );
        } else {
          const errJson = await response.json().catch(() => ({}));
          const errMsg = errJson.detail || errJson.message || `Backend returned status ${response.status}`;
          return NextResponse.json({ status: 'error', message: errMsg }, { status: response.status });
        }
      } catch (_err) {
        // Try next candidate
      }
    }

    // Mock fallback if local backend is offline
    const newId = inMemoryPlansStore.length + 1;
    const createdPlan: BackendPlan = {
      id: newId,
      name: payload.name,
      tag: payload.tag || '',
      short_description: payload.short_description,
      icon: payload.icon || 'phone',
      status: (payload.status || 'published').toLowerCase(),
      display_order: payload.display_order ?? newId,
      currency: payload.currency || 'INR',
      monthly_price: Number(payload.monthly_price),
      yearly_price: Number(payload.yearly_price),
      yearly_savings_percent: payload.monthly_price > 0
        ? Math.round((1 - payload.yearly_price / (payload.monthly_price * 12)) * 100)
        : 17,
      features: payload.features || [],
      feature_details: (payload.features || []).map((f) => ({ key: f, description: f.replace(/_/g, ' ') })),
      pricing: {
        monthly: Number(payload.monthly_price),
        yearly: Number(payload.yearly_price),
      },
    };

    inMemoryPlansStore = [createdPlan, ...inMemoryPlansStore];

    return NextResponse.json(
      { status: 'success', source: 'mock_fallback', data: createdPlan },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Invalid request body' },
      { status: 400 }
    );
  }
}
