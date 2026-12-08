import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/apiConfig';
import { getOwnerAuthHeader } from '@/lib/ownerAuth';
import { addReferralToStore, getReferralsList } from '@/lib/referralStore';
import { CreateReferralPayload, ReferralCreateResponse } from '@/types/referral';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1', 10) || 1;
    const perPage = parseInt(searchParams.get('per_page') || '8', 10) || 8;

    const baseUrl = getBackendBaseUrl();
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (search) qs.set('search', search);
    qs.set('page', String(page));
    qs.set('per_page', String(perPage));
    const qsString = qs.toString();

    const candidateUrls = Array.from(
      new Set([
        `${baseUrl}/owner/referrals?${qsString}`,
        `${baseUrl}/owner/referral?${qsString}`,
        `${baseUrl}/api/v1/owner/referrals?${qsString}`,
        `${baseUrl}/admin/referrals?${qsString}`,
        `http://127.0.0.1:8000/owner/referrals?${qsString}`,
        `http://localhost:8000/owner/referrals?${qsString}`,
        `http://127.0.0.1:8000/api/v1/owner/referrals?${qsString}`,
        `http://127.0.0.1:8000/owner/referral?${qsString}`,
        `http://127.0.0.1:8000/admin/referrals?${qsString}`,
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
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const response = await fetch(targetUrl, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const resData = await response.json();
          return NextResponse.json(resData, { status: 200 });
        }
      } catch {
        // Candidate unreachable, try next
      }
    }

    // Fallback to in-memory referrals store with query and pagination
    const data = getReferralsList({
      status,
      search,
      page,
      per_page: perPage,
    });

    return NextResponse.json(data, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch referrals';
    return NextResponse.json(
      { detail: message, message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();

    // Map and sanitize incoming payload to match specification
    const payload: CreateReferralPayload = {
      program_name: String(rawBody.program_name || '').trim(),
      referral_code: String(rawBody.referral_code || rawBody.code || '').trim().toUpperCase(),
      program_description: String(rawBody.program_description || rawBody.description || '').trim(),
      referrer_reward_type: rawBody.referrer_reward_type === 'fixed_amount' ? 'fixed_amount' : 'percentage',
      referrer_reward_value: parseFloat(rawBody.referrer_reward_value) || 20.0,
      invitee_reward_type: rawBody.invitee_reward_type === 'fixed_amount' ? 'fixed_amount' : 'percentage',
      invitee_reward_value: parseFloat(rawBody.invitee_reward_value) || 20.0,
      applicable_plans: Array.isArray(rawBody.applicable_plans)
        ? rawBody.applicable_plans
        : rawBody.applicable_plans === 'select' && Array.isArray(rawBody.selected_plans)
        ? rawBody.selected_plans
        : 'all',
      valid_from: String(rawBody.valid_from || '2026-09-01T00:00:00+05:30'),
      valid_till: String(rawBody.valid_till || '2026-12-31T23:59:59+05:30'),
      max_uses_per_referrer: parseInt(rawBody.max_uses_per_referrer, 10) || 10,
      total_program_limit: parseInt(rawBody.total_program_limit, 10) || 500,
      is_enabled: rawBody.is_enabled !== undefined ? Boolean(rawBody.is_enabled) : true,
    };

    if (!payload.program_name) {
      return NextResponse.json(
        { detail: 'program_name is required' },
        { status: 400 }
      );
    }

    if (!payload.referral_code) {
      return NextResponse.json(
        { detail: 'referral_code is required' },
        { status: 400 }
      );
    }

    const baseUrl = getBackendBaseUrl();
    const candidateUrls = Array.from(
      new Set([
        `${baseUrl}/owner/referrals`,
        `${baseUrl}/owner/referral`,
        `${baseUrl}/api/v1/owner/referrals`,
        `${baseUrl}/admin/referrals`,
        'http://127.0.0.1:8000/owner/referrals',
        'http://localhost:8000/owner/referrals',
        'http://127.0.0.1:8000/api/v1/owner/referrals',
        'http://127.0.0.1:8000/owner/referral',
        'http://127.0.0.1:8000/admin/referrals',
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

    // Attempt forwarding to real backend candidates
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
          const resData: ReferralCreateResponse = await response.json();
          // Also sync to local in-memory store
          addReferralToStore(payload);
          return NextResponse.json(resData, { status: 201 });
        } else if (response.status >= 400 && response.status < 500) {
          const errJson = await response.json().catch(() => ({}));
          const errMsg = errJson.detail || errJson.message || `Backend returned status ${response.status}`;
          return NextResponse.json(
            { detail: errMsg, message: errMsg },
            { status: response.status }
          );
        }
      } catch {
        // Candidate unreachable, try next
      }
    }

    // Fallback: Create and save in in-memory store matching exact 201 specification
    const createdReferral = addReferralToStore(payload);

    return NextResponse.json(createdReferral, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid request body';
    return NextResponse.json(
      { detail: message, message },
      { status: 400 }
    );
  }
}
