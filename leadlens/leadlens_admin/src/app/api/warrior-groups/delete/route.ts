import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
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

    const userApiKey = req.headers.get('x-user-api-key') || apiKey;
    const userApiSecret = req.headers.get('x-user-api-secret') || apiSecret;

    if (!erpBaseUrl || !userApiKey || !userApiSecret) {
      return NextResponse.json(
        { detail: 'ERP connection settings (URL, API Key, API Secret) are not configured for this organization.' },
        { status: 400 }
      );
    }

    const headers: Record<string, string> = {
      'X-API-KEY': userApiKey,
      'X-API-SECRET': userApiSecret,
      'Authorization': `token ${userApiKey}:${userApiSecret}`,
      'Content-Type': 'application/json',
    };

    const body = await req.json();
    const url = `${erpBaseUrl}/api/method/shoption_chatbot.apis.warrior_groups.delete_warrior_group`;

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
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
    console.error('Error deleting warrior group on ERP:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to delete warrior group on ERP' },
      { status: 500 }
    );
  }
}
