import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const apiBaseUrl = (process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
    const authHeader = req.headers.get('authorization') || '';

    const formData = await req.formData();
    const url = `${apiBaseUrl}/api/whatsapp/media/upload`;

    const headers: Record<string, string> = {};
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { detail: data?.detail || data?.message || `Server upload failed with status ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Error proxying header image upload to backend server:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to upload header image to backend server' },
      { status: 500 }
    );
  }
}
