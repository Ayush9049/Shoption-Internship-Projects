import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const wabaId = (body.wabaId || req.headers.get('x-meta-waba-id') || process.env.Bre_WABA_ID || '').trim();
    const accessToken = (body.accessToken || req.headers.get('x-meta-access-token') || process.env.META_ACCESS_TOKEN || '').trim();
    const apiVersion = (body.apiVersion || req.headers.get('x-meta-api-version') || process.env.META_API_VERSION || 'v21.0').trim();
    const phoneNumberId = (body.phoneNumberId || req.headers.get('x-meta-phone-number-id') || process.env.PHONE_NUMBER_ID || '').trim();

    if (!wabaId) {
      return NextResponse.json({ success: false, error: 'WABA ID is required' }, { status: 400 });
    }
    if (!accessToken) {
      return NextResponse.json({ success: false, error: 'Meta Access Token is required' }, { status: 400 });
    }

    // 1. Validate WABA ID and Token
    const wabaUrl = `https://graph.facebook.com/${apiVersion}/${wabaId}?fields=id,name,currency,timezone_id`;
    const wabaRes = await fetch(wabaUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    const wabaData = await wabaRes.json();

    if (!wabaRes.ok) {
      const errorMsg = wabaData?.error?.message || `Meta API error (${wabaRes.status}): ${JSON.stringify(wabaData)}`;
      return NextResponse.json({ success: false, error: errorMsg }, { status: wabaRes.status });
    }

    // 2. Validate Phone Number ID if provided, or auto-fetch registered phone numbers from WABA
    let phoneData = null;
    if (phoneNumberId) {
      try {
        const phoneUrl = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}?fields=id,display_phone_number,verified_name,quality_rating`;
        const phoneRes = await fetch(phoneUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: 'no-store',
        });
        if (phoneRes.ok) {
          phoneData = await phoneRes.json();
        }
      } catch (err) {
        console.warn('Could not verify phone number ID:', err);
      }
    } else {
      // Auto-discover phone numbers associated with this WABA ID
      try {
        const phoneUrl = `https://graph.facebook.com/${apiVersion}/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating`;
        const phoneRes = await fetch(phoneUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: 'no-store',
        });
        if (phoneRes.ok) {
          const wabaPhones = await phoneRes.json();
          if (Array.isArray(wabaPhones?.data) && wabaPhones.data.length > 0) {
            phoneData = wabaPhones.data[0];
          }
        }
      } catch (err) {
        console.warn('Could not auto-fetch WABA phone numbers:', err);
      }
    }

    return NextResponse.json({
      success: true,
      account: {
        id: wabaData.id,
        name: wabaData.name,
        currency: wabaData.currency,
        timezone_id: wabaData.timezone_id,
      },
      phone: phoneData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Internal connection error' },
      { status: 500 }
    );
  }
}
