import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const marketingRate = parseFloat(searchParams.get('marketing_rate') || '0.8634');
    const utilityRate = parseFloat(searchParams.get('utility_rate') || '0.1350');
    const authRate = parseFloat(searchParams.get('auth_rate') || '0.1350');
    const markupFee = parseFloat(searchParams.get('markup_fee') || '0.1000');
    const gstRate = parseFloat(searchParams.get('gst_rate') || '18.0');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');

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

    let erpData: any[] = [];

    if (erpBaseUrl && apiKey) {
      try {
        const url = `${erpBaseUrl}/api/method/shoption_chatbot.apis.campaign_logs.get_campaign_logs`;
        const headers: Record<string, string> = {
          'X-API-KEY': apiKey,
          'User-Agent': 'LeadLens-Admin/1.0',
        };
        if (apiSecret) {
          headers['X-API-SECRET'] = apiSecret;
          headers['Authorization'] = `token ${apiKey}:${apiSecret}`;
        }

        const response = await fetch(url, {
          method: 'GET',
          headers,
          cache: 'no-store',
        });

        if (response.ok) {
          const json = await response.json();
          erpData = json?.data || [];
        }
      } catch (erpErr) {
        console.warn('ERP direct fetch error, falling back to local tenant DB:', erpErr);
      }
    }

    const backendUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
    let authHeader = req.headers.get('authorization') || '';
    if (!authHeader) {
      const cookieToken = req.cookies.get('token')?.value || req.cookies.get('leadlens_admin_token')?.value;
      if (cookieToken) {
        authHeader = `Bearer ${cookieToken}`;
      }
    }

    // Attempt direct call to dedicated backend pricing analytics endpoint
    try {
      const backendPricingUrl = `${backendUrl}/api/whatsapp/analytics/pricing?${searchParams.toString()}`;
      const backendPricingRes = await fetch(backendPricingUrl, {
        headers: authHeader ? { Authorization: authHeader } : {},
        cache: 'no-store',
      });
      if (backendPricingRes.ok) {
        const pricingJson = await backendPricingRes.json();
        return NextResponse.json(pricingJson);
      }
    } catch (bePricingErr) {
      console.warn('Backend /api/whatsapp/analytics/pricing call failed, falling back to local computation:', bePricingErr);
    }

    // If ERP is not configured or returned empty, query the tenant's isolated database history
    if (!erpData || erpData.length === 0) {
      try {
        const response = await fetch(`${backendUrl}/api/whatsapp/history?skip=0&limit=500`, {
          headers: authHeader ? { Authorization: authHeader } : {},
          cache: 'no-store',
        });
        if (response.ok) {
          erpData = await response.json();
        }
      } catch (beErr) {
        console.warn('Could not fetch analytics logs from tenant backend DB:', beErr);
      }
    }
    // Optional date filter
    if (startDate) {
      erpData = erpData.filter((item) => {
        const itemDate = (item.scheduled_at || '').substring(0, 10);
        return itemDate >= startDate;
      });
    }
    if (endDate) {
      erpData = erpData.filter((item) => {
        const itemDate = (item.scheduled_at || '').substring(0, 10);
        return itemDate <= endDate;
      });
    }

    let totalBroadcasted = 0;
    let totalSent = 0;
    let totalDelivered = 0;
    let totalRead = 0;
    let totalFailed = 0;
    let totalMetaCost = 0;
    let totalMarkup = 0;

    const catStats: Record<string, any> = {
      MARKETING: { volume: 0, sent: 0, delivered: 0, read: 0, failed: 0, meta_cost: 0, platform_markup: 0, total: 0 },
      UTILITY: { volume: 0, sent: 0, delivered: 0, read: 0, failed: 0, meta_cost: 0, platform_markup: 0, total: 0 },
      AUTHENTICATION: { volume: 0, sent: 0, delivered: 0, read: 0, failed: 0, meta_cost: 0, platform_markup: 0, total: 0 },
    };

    const templateMap: Record<string, any> = {};
    const monthlyMap: Record<string, any> = {};
    const ledger: any[] = [];

    for (const item of erpData) {
      const templateName = item.template_name || 'Unknown';
      const recipients = item.recipients || [];
      const campTotal = item.total_count || recipients.length || 0;
      if (campTotal === 0 && recipients.length === 0) continue;

      const category = (item.category || 'MARKETING').toUpperCase();
      const catKey = ['MARKETING', 'UTILITY', 'AUTHENTICATION'].includes(category) ? category : 'MARKETING';
      const campDate = item.scheduled_at || '';
      const monthKey = campDate.substring(0, 7) || 'Unknown';

      let campSent = item.success_count || 0;
      let campDelivered = item.delivered_count || 0;
      let campRead = item.read_count || 0;
      let campFailed = item.failed_count || 0;

      if (recipients.length > 0) {
        campSent = 0;
        campDelivered = 0;
        campRead = 0;
        campFailed = 0;
        for (const r of recipients) {
          const s = (r.status || '').toLowerCase();
          if (['sent', 'delivered', 'read', 'success'].includes(s)) campSent++;
          if (['delivered', 'read'].includes(s)) campDelivered++;
          if (s === 'read') campRead++;
          if (['failed', 'error'].includes(s)) campFailed++;
        }
      }

      let unitRate = marketingRate;
      if (catKey === 'UTILITY') unitRate = utilityRate;
      if (catKey === 'AUTHENTICATION') unitRate = authRate;

      const billable = campSent > 0 ? campSent : campTotal;
      const metaCost = Math.round(billable * unitRate * 100) / 100;
      const markup = Math.round(billable * markupFee * 100) / 100;
      const campBilling = Math.round((metaCost + markup) * 100) / 100;

      totalBroadcasted += campTotal;
      totalSent += campSent;
      totalDelivered += campDelivered;
      totalRead += campRead;
      totalFailed += campFailed;
      totalMetaCost += metaCost;
      totalMarkup += markup;

      catStats[catKey].volume += campTotal;
      catStats[catKey].sent += campSent;
      catStats[catKey].delivered += campDelivered;
      catStats[catKey].read += campRead;
      catStats[catKey].failed += campFailed;
      catStats[catKey].meta_cost += metaCost;
      catStats[catKey].platform_markup += markup;
      catStats[catKey].total += campBilling;

      if (!templateMap[templateName]) {
        templateMap[templateName] = {
          template_name: templateName,
          category: catKey,
          volume: 0,
          delivered: 0,
          read: 0,
          meta_cost: 0,
          platform_markup: 0,
          total_cost: 0,
        };
      }
      templateMap[templateName].volume += campTotal;
      templateMap[templateName].delivered += campDelivered;
      templateMap[templateName].read += campRead;
      templateMap[templateName].meta_cost += metaCost;
      templateMap[templateName].platform_markup += markup;
      templateMap[templateName].total_cost += campBilling;

      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { month: monthKey, volume: 0, meta_cost: 0, platform_markup: 0, subtotal: 0, gst_amount: 0, total_billed: 0 };
      }
      monthlyMap[monthKey].volume += campTotal;
      monthlyMap[monthKey].meta_cost += metaCost;
      monthlyMap[monthKey].platform_markup += markup;
      monthlyMap[monthKey].subtotal += campBilling;

      ledger.push({
        campaign_id: item.campaign_id || 'unknown',
        template_name: templateName,
        category: catKey,
        sender_name: item.sender_name || 'System',
        date: campDate,
        total_contacts: campTotal,
        sent_count: campSent,
        delivered_count: campDelivered,
        read_count: campRead,
        failed_count: campFailed,
        meta_direct_cost: metaCost,
        platform_markup: markup,
        total_billing: campBilling,
        cost_per_delivered: campDelivered > 0 ? Math.round((campBilling / campDelivered) * 100) / 100 : 0,
        cost_per_read: campRead > 0 ? Math.round((campBilling / campRead) * 100) / 100 : 0,
      });
    }

    const subtotal = Math.round((totalMetaCost + totalMarkup) * 100) / 100;
    const gstAmount = Math.round(subtotal * (gstRate / 100) * 100) / 100;
    const netBilled = Math.round((subtotal + gstAmount) * 100) / 100;

    const templates = Object.values(templateMap).map((t: any) => ({
      ...t,
      cost_per_delivered: t.delivered > 0 ? Math.round((t.total_cost / t.delivered) * 100) / 100 : 0,
      cost_per_read: t.read > 0 ? Math.round((t.total_cost / t.read) * 100) / 100 : 0,
      efficiency_rating: (t.read / (t.volume || 1)) >= 0.5 ? 'High ROI' : (t.read / (t.volume || 1)) >= 0.25 ? 'Optimal' : 'Needs Review',
    }));

    const monthlyTrends = Object.values(monthlyMap).map((m: any) => {
      const g = Math.round(m.subtotal * (gstRate / 100) * 100) / 100;
      return {
        ...m,
        gst_amount: g,
        total_billed: Math.round((m.subtotal + g) * 100) / 100,
      };
    });

    return NextResponse.json({
      rate_card: {
        currency: 'INR',
        currency_symbol: '₹',
        marketing_rate: marketingRate,
        utility_rate: utilityRate,
        auth_rate: authRate,
        markup_fee: markupFee,
        gst_rate: gstRate,
      },
      summary: {
        total_broadcasted: totalBroadcasted,
        total_sent: totalSent,
        total_delivered: totalDelivered,
        total_read: totalRead,
        total_failed: totalFailed,
        total_meta_direct_cost: Math.round(totalMetaCost * 100) / 100,
        total_platform_markup: Math.round(totalMarkup * 100) / 100,
        gross_subtotal: subtotal,
        gst_amount: gstAmount,
        net_billed_total: netBilled,
        cost_per_delivered: totalDelivered > 0 ? Math.round((subtotal / totalDelivered) * 100) / 100 : 0,
        cost_per_read: totalRead > 0 ? Math.round((subtotal / totalRead) * 100) / 100 : 0,
        wasted_failed_cost: Math.round(totalFailed * (marketingRate + markupFee) * 100) / 100,
      },
      categories: catStats,
      templates,
      monthly_trends: monthlyTrends,
      campaign_ledger: ledger,
    });
  } catch (error: any) {
    console.error('Error computing pricing analytics:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to compute pricing analytics' },
      { status: 500 }
    );
  }
}
