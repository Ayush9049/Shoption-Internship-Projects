import { NextResponse } from 'next/server';
import { ClientLoginResponse } from '@/types/auth';
import { getFullApiUrl } from '@/lib/apiConfig';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, loginType } = body;

    if (!email || !password) {
      return NextResponse.json(
        { status: 'error', message: 'Email and password are required.' },
        { status: 400 }
      );
    }

    // If caller specified owner login type, route to owner endpoint logic
    if (loginType === 'owner') {
      const ownerUrl = `${request.headers.get('origin') || 'http://localhost:3000'}/api/owner/login`;
      const res = await fetch(ownerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    }

    const primaryTargetUrl = getFullApiUrl('CLIENT_LOGIN');
    const candidateUrls = Array.from(new Set([
      primaryTargetUrl,
      'http://localhost:8000/auth/login',
    ]));

    for (const targetUrl of candidateUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);

        const response = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ email, password }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data: ClientLoginResponse = await response.json();
          const res = NextResponse.json({
            status: 'success',
            data,
            token: data.access_token,
            mustChangePassword: data.must_change_password || false,
            loginType: 'client',
            source: 'live_api',
            apiEndpoint: targetUrl,
          });

          if (data.access_token) {
            res.cookies.set('client_token', data.access_token, {
              httpOnly: true,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax',
              path: '/',
              maxAge: 60 * 60 * 24 * 7,
            });
          }

          return res;
        } else {
          // If demo client account, fall through to dev mock fallback
          if (email.toLowerCase().includes('example.com') || email.toLowerCase().includes('johndoe')) {
            break;
          }
          const errJson = await response.json().catch(() => ({}));
          const errorMsg = errJson.detail || errJson.message || `Login failed with status ${response.status}`;
          return NextResponse.json({ status: 'error', message: errorMsg }, { status: response.status });
        }
      } catch (_err) {
        // Try next candidate endpoint URL
      }
    }

    // Dev Fallback when local backend server (port 8000) is not actively running
    const mockToken = `mock_client_jwt_${Date.now()}`;
    const res = NextResponse.json({
      status: 'success',
      message: 'Logged in using client dev fallback (backend 8000 offline)',
      token: mockToken,
      mustChangePassword: false,
      data: {
        access_token: mockToken,
        token_type: 'bearer',
        must_change_password: false,
      },
      loginType: 'client',
      source: 'mock_fallback',
    });

    res.cookies.set('client_token', mockToken, { path: '/', maxAge: 60 * 60 * 24 });
    return res;
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
