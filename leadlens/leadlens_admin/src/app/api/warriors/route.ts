import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const erpBaseUrl = (
      req.headers.get('x-erp-base-url') ||
      process.env.ERP_BASE_URL ||
      process.env.NEXT_PUBLIC_ERP_BASE_URL ||
      ''
    ).replace(/\/+$/, '');
    const apiKey = (
      req.headers.get('x-api-key') ||
      process.env.ERP_API_KEY ||
      ''
    ).trim();
    const apiSecret = (
      req.headers.get('x-api-secret') ||
      process.env.ERP_API_SECRET ||
      ''
    ).trim();

    if (!erpBaseUrl || !apiKey || !apiSecret) {
      return NextResponse.json(
        { detail: 'ERP connection settings (URL, API Key, API Secret) are not configured for this organization.' },
        { status: 400 }
      );
    }

    const url = `${erpBaseUrl}/api/method/warrior.api_utils.warriors`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'X-API-SECRET': apiSecret,
        'Authorization': `token ${apiKey}:${apiSecret}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { detail: data?.message || `ERP returned status ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Error proxying warriors from ERP:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to fetch warriors from ERP' },
      { status: 500 }
    );
  }
}
