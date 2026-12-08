import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const apiBaseUrl = (process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
    const authHeader = req.headers.get('authorization') || '';

    const url = `${apiBaseUrl}/api/whatsapp/media/recent`;
    const headers: Record<string, string> = {};
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { detail: data?.detail || data?.message || `Server returned status ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Error fetching header images from backend server:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to fetch header images from backend server' },
      { status: 500 }
    );
  }
}
