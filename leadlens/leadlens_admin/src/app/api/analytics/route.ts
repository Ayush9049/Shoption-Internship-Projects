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

    let erpData: any[] = [];

    if (erpBaseUrl && apiKey && apiSecret) {
      const url = `${erpBaseUrl}/api/method/shoption_chatbot.apis.campaign_logs.get_campaign_logs`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'X-API-KEY': apiKey,
          'X-API-SECRET': apiSecret,
          'Authorization': `token ${apiKey}:${apiSecret}`,
        },
        cache: 'no-store',
      });

      if (response.ok) {
        const json = await response.json();
        erpData = json?.data || [];
      }
    } else {
      // Fallback to backend tenant database history
      const backendUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
      const authHeader = req.headers.get('authorization') || '';
      try {
        const response = await fetch(`${backendUrl}/api/whatsapp/history?skip=0&limit=500`, {
          headers: authHeader ? { Authorization: authHeader } : {},
          cache: 'no-store',
        });
        if (response.ok) {
          erpData = await response.json();
        }
      } catch (err) {
        console.warn('Could not fetch analytics from tenant database:', err);
      }
    }

    let globalBroadcasted = 0;
    let globalSent = 0;
    let globalDelivered = 0;
    let globalRead = 0;
    let globalFailed = 0;

    const templateMap: Record<string, { total: number; sent: number; delivered: number; read: number; failed: number }> = {};
    const leaderboard: any[] = [];

    for (const item of erpData) {
      const templateName = item.template_name || item.templateLayout || 'Unknown';
      const recipients: any[] = item.recipients || [];
      const campTotal = item.total_count || recipients.length || 0;
      if (campTotal === 0 && recipients.length === 0) continue;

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

      globalBroadcasted += campTotal;
      globalSent += campSent;
      globalDelivered += campDelivered;
      globalRead += campRead;
      globalFailed += campFailed;

      if (!templateMap[templateName]) {
        templateMap[templateName] = { total: 0, sent: 0, delivered: 0, read: 0, failed: 0 };
      }
      templateMap[templateName].total += campTotal;
      templateMap[templateName].sent += campSent;
      templateMap[templateName].delivered += campDelivered;
      templateMap[templateName].read += campRead;
      templateMap[templateName].failed += campFailed;

      leaderboard.push({
        campaign_id: item.campaign_id || item.jobId || 'unknown',
        template_name: templateName,
        sender_name: item.sender_name || item.sender || 'System',
        scheduled_at: item.scheduled_at || item.launchDate || '',
        total: campTotal,
        read_rate: campTotal > 0 ? Math.round((campRead / campTotal) * 100) : 0,
        delivery_rate: campTotal > 0 ? Math.round((campDelivered / campTotal) * 100) : 0,
        read_count: campRead,
        delivered_count: campDelivered,
      });
    }

    const templates = Object.entries(templateMap).map(([name, stats]) => ({
      template_name: name,
      ...stats,
    }));

    leaderboard.sort((a, b) => b.read_rate - a.read_rate);

    return NextResponse.json({
      global: {
        broadcasted: globalBroadcasted,
        sent: globalSent,
        sent_pct: globalBroadcasted > 0 ? Math.round((globalSent / globalBroadcasted) * 100) : 0,
        delivered: globalDelivered,
        delivered_pct: globalSent > 0 ? Math.round((globalDelivered / globalSent) * 100) : 0,
        read: globalRead,
        read_pct: globalDelivered > 0 ? Math.round((globalRead / globalDelivered) * 100) : 0,
        failed: globalFailed,
        failed_pct: globalBroadcasted > 0 ? Math.round((globalFailed / globalBroadcasted) * 100) : 0,
      },
      templates,
      top_campaigns: leaderboard.slice(0, 10),
    });
  } catch (error: any) {
    console.error('Error computing analytics:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to compute analytics' },
      { status: 500 }
    );
  }
}
