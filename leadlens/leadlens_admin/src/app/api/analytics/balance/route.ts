import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const accessToken = (
      req.headers.get('x-meta-access-token') ||
      process.env.META_ACCESS_TOKEN ||
      ''
    ).trim();

    const wabaId = (
      req.headers.get('x-meta-waba-id') ||
      process.env.Bre_WABA_ID ||
      '745367028452487'
    ).trim();

    const apiVersion = (
      req.headers.get('x-meta-api-version') ||
      process.env.META_API_VERSION ||
      'v21.0'
    ).trim();

    const { searchParams } = new URL(req.url);
    let businessId = (
      searchParams.get('business_id') ||
      req.headers.get('x-meta-business-id') ||
      process.env.META_BUSINESS_ID ||
      ''
    ).trim();

    if (!accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing Meta Access Token. Configure META_ACCESS_TOKEN in settings.',
        },
        { status: 400 }
      );
    }

    let businessName = '';
    let accountCurrency = 'INR';

    // Auto-discover Business Portfolio ID from WABA if not provided
    if (!businessId && wabaId) {
      try {
        const wabaRes = await fetch(
          `https://graph.facebook.com/${apiVersion}/${wabaId}?fields=id,name,currency,owner_business_info`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: 'no-store',
          }
        );
        if (wabaRes.ok) {
          const wabaData = await wabaRes.json();
          if (wabaData?.owner_business_info?.id) {
            businessId = wabaData.owner_business_info.id;
            businessName = wabaData.owner_business_info.name || '';
          }
          if (wabaData?.currency) {
            accountCurrency = wabaData.currency;
          }
        }
      } catch (err) {
        console.warn('Could not auto-fetch business portfolio info from WABA:', err);
      }
    }

    // Default fallback to known business portfolio ID if auto-detect didn't catch it
    if (!businessId) {
      businessId = '339064207064801';
    }

    // Call Meta Extended Credits API: GET https://graph.facebook.com/v21.0/{business_portfolio_id}/extendedcredits
    const extendedCreditsUrl = `https://graph.facebook.com/${apiVersion}/${businessId}/extendedcredits`;
    const response = await fetch(extendedCreditsUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg = data?.error?.message || `Meta API error (${response.status})`;
      const isPermissionError = data?.error?.code === 200 || errorMsg.includes('business_management');

      return NextResponse.json(
        {
          success: false,
          business_id: businessId,
          business_name: businessName || 'shoption.india',
          error: errorMsg,
          error_code: data?.error?.code,
          is_permission_error: isPermissionError,
          permission_needed: 'business_management',
          instructions: isPermissionError
            ? "Your Meta System User Access Token requires the 'business_management' permission. In Meta Business Settings > Users > System Users > Select your System User > Assign/Regenerate Token > Check 'business_management'."
            : errorMsg,
        },
        { status: 200 } // Return 200 with structured status so frontend displays clean UI
      );
    }

    // Parse extended credits array
    const creditsList = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [data];
    const credit = creditsList[0] || {};

    const maxBalance = parseFloat(credit.online_max_balance || credit.max_balance || '0');
    const spentBalance = parseFloat(credit.balance || '0');
    const remainingBalance = Math.max(0, maxBalance - spentBalance);
    const currency = credit.currency || accountCurrency || 'INR';

    return NextResponse.json({
      success: true,
      business_id: businessId,
      business_name: credit.legal_entity_name || businessName || 'Meta Business Portfolio',
      credit_type: credit.credit_type || 'ONLINE',
      online_max_balance: maxBalance,
      balance: spentBalance,
      remaining_balance: remainingBalance,
      currency: currency,
      raw: credit,
    });
  } catch (error: any) {
    console.error('Error fetching Meta extended credits:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Internal server error while fetching extended credits',
      },
      { status: 500 }
    );
  }
}

