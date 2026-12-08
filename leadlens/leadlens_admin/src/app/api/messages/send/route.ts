import { NextRequest, NextResponse } from 'next/server';

interface Contact {
  name: string;
  phone: string;
  variables?: string[];
}

interface SendPayload {
  contacts: Contact[];
  template_name: string;
  language_code: string;
  sender_name: string;
  header_media_url?: string;
  body_parameters?: string[];
  warriors?: string[];
  skip_warrior_assignment?: boolean;
}

function cleanPhoneNumber(phone: string): string {
  let strPhone = String(phone || '').trim();
  if (/[eE][+-]?\d+/.test(strPhone)) {
    const numVal = Number(strPhone);
    if (!isNaN(numVal) && isFinite(numVal)) {
      strPhone = BigInt(Math.round(numVal)).toString();
    }
  }
  let digits = strPhone.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length > 10) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = '91' + digits;
  }
  return digits;
}

export async function POST(req: NextRequest) {
  try {
    const wabaId = (
      req.headers.get('x-meta-waba-id') ||
      process.env.Bre_WABA_ID ||
      ''
    ).trim();
    const accessToken = (
      req.headers.get('x-meta-access-token') ||
      process.env.META_ACCESS_TOKEN ||
      ''
    ).trim();
    const phoneNumberId = (
      req.headers.get('x-meta-phone-number-id') ||
      process.env.PHONE_NUMBER_ID ||
      ''
    ).trim();
    const apiVersion = (
      req.headers.get('x-meta-api-version') ||
      process.env.META_API_VERSION ||
      'v21.0'
    ).trim();

    if (!accessToken || !phoneNumberId) {
      return NextResponse.json(
        { detail: 'Meta credentials (META_ACCESS_TOKEN or PHONE_NUMBER_ID) are missing.' },
        { status: 400 }
      );
    }

    const payload: SendPayload = await req.json();

    if (!payload.contacts || payload.contacts.length === 0) {
      return NextResponse.json(
        { detail: 'No contacts provided to send message to.' },
        { status: 400 }
      );
    }

    const campaignId = `cmp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // 1. Fetch template definition from Meta to verify components & registered language
    let baseComponents: any[] = [];
    let registeredLanguage = payload.language_code || 'en_US';

    if (wabaId) {
      try {
        const tplUrl = `https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates?limit=100`;
        const tplRes = await fetch(tplUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        });
        if (tplRes.ok) {
          const tplJson = await tplRes.json();
          const matched = (tplJson.data || []).find(
            (t: any) => t.name === payload.template_name
          );
          if (matched) {
            registeredLanguage = matched.language || registeredLanguage;
            for (const comp of matched.components || []) {
              const compType = comp.type;
              const formatType = comp.format;

              // Header media
              if (compType === 'HEADER' && ['IMAGE', 'DOCUMENT', 'VIDEO'].includes(formatType)) {
                const mediaLink = payload.header_media_url?.trim();
                if (mediaLink) {
                  const mediaKind = formatType.toLowerCase();
                  baseComponents.push({
                    type: 'header',
                    parameters: [
                      {
                        type: mediaKind,
                        [mediaKind]: { link: mediaLink },
                      },
                    ],
                  });
                }
              } else if (compType === 'BODY') {
                const varsFound = (comp.text || '').match(/\{\{(\d+)\}\}/g) || [];
                if (varsFound.length > 0) {
                  const params = varsFound.map((_: string, idx: number) => {
                    const val =
                      payload.body_parameters && idx < payload.body_parameters.length
                        ? String(payload.body_parameters[idx])
                        : `Sample ${idx + 1}`;
                    return { type: 'text', text: val };
                  });
                  baseComponents.push({
                    type: 'body',
                    parameters: params,
                  });
                }
              } else if (compType === 'CAROUSEL') {
                const cards = comp.cards || [];
                const urls = (payload.header_media_url || '')
                  .split(',')
                  .map((u) => u.trim())
                  .filter(Boolean);
                const cardsPayload = cards.map((card: any, idx: number) => {
                  const cardComponents: any[] = [];
                  const fallbackLink = card.components?.find((c: any) => c.type === 'HEADER')?.example?.header_handle?.[0];
                  const link = urls[idx] || fallbackLink;
                  if (link) {
                    cardComponents.push({
                      type: 'header',
                      parameters: [{ type: 'image', image: { link } }],
                    });
                  }
                  return {
                    card_index: idx,
                    components: cardComponents,
                  };
                });
                if (cardsPayload.length > 0) {
                  baseComponents.push({
                    type: 'carousel',
                    cards: cardsPayload,
                  });
                  console.log(`[API Messages Send] Formatted CAROUSEL component with ${cardsPayload.length} cards.`);
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn('Could not inspect template components from Meta:', err);
      }
    }

    // 2. Concurrently send messages to contacts with a chunk size of 10
    const results: Array<{
      phone: string;
      name: string;
      status: 'success' | 'failed';
      message_id?: string;
      error?: string;
    }> = [];

    const sendUrl = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

    const sendSingle = async (contact: Contact) => {
      const cleanPhone = cleanPhoneNumber(contact.phone);
      if (cleanPhone.length < 10) {
        return {
          phone: contact.phone,
          name: contact.name,
          status: 'failed' as const,
          error: 'Phone number has fewer than 10 digits',
        };
      }

      // Customize body parameters if contact has custom variables
      let contactComponents = baseComponents;
      if (contact.variables && contact.variables.length > 0) {
        contactComponents = baseComponents.map((c) => {
          if (c.type === 'body' && c.parameters) {
            return {
              ...c,
              parameters: c.parameters.map((p: any, idx: number) => {
                if (idx < contact.variables!.length && contact.variables![idx]) {
                  return { type: 'text', text: String(contact.variables![idx]) };
                }
                return p;
              }),
            };
          }
          return c;
        });
      }

      const body: any = {
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'template',
        template: {
          name: payload.template_name,
          language: { code: registeredLanguage },
        },
      };

      if (contactComponents.length > 0) {
        body.template.components = contactComponents;
      }

      try {
        const metaRes = await fetch(sendUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        const metaData = await metaRes.json();

        if (metaRes.ok && metaData.messages?.[0]?.id) {
          return {
            phone: contact.phone,
            name: contact.name,
            status: 'success' as const,
            message_id: metaData.messages[0].id,
          };
        } else {
          const errMsg = metaData?.error?.message || `Meta HTTP ${metaRes.status}`;
          return {
            phone: contact.phone,
            name: contact.name,
            status: 'failed' as const,
            error: errMsg,
          };
        }
      } catch (e: any) {
        return {
          phone: contact.phone,
          name: contact.name,
          status: 'failed' as const,
          error: e.message || 'Network error while sending',
        };
      }
    };

    // Run in chunks of 10
    const chunkSize = 10;
    for (let i = 0; i < payload.contacts.length; i += chunkSize) {
      const chunk = payload.contacts.slice(i, i + chunkSize);
      const chunkResults = await Promise.all(chunk.map((c) => sendSingle(c)));
      results.push(...chunkResults);
    }

    const successCount = results.filter((r) => r.status === 'success').length;
    const failedCount = results.length - successCount;

    // 3. Optional: Sync leads with CRM if warriors assigned
    let crmSyncResult = {
      status: true,
      message: 'No warrior assignment required',
    };

    if (
      !payload.skip_warrior_assignment &&
      payload.warriors &&
      payload.warriors.length > 0
    ) {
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

      try {
        const crmUrl = `${erpBaseUrl}/api/method/warrior.api_utils.enqueue_lead_batches`;
        const crmRecords = payload.contacts.map((c) => {
          let mob = cleanPhoneNumber(c.phone);
          if (mob.startsWith('91') && mob.length === 12) {
            mob = mob.slice(2);
          }
          return { name: c.name, mobile_number: mob };
        });

        const crmRes = await fetch(crmUrl, {
          method: 'POST',
          headers: {
            'X-API-KEY': apiKey,
            'X-API-SECRET': apiSecret,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            records: crmRecords,
            customer_group: 'Farmer',
            warriors: payload.warriors,
            batch_size: 10,
          }),
        });

        if (crmRes.ok) {
          const crmJson = await crmRes.json();
          crmSyncResult = {
            status: true,
            message: crmJson?.message?.message || 'Leads synced to CRM successfully',
          };
        }
      } catch (err: any) {
        console.warn('CRM sync error:', err);
      }
    }

    return NextResponse.json({
      success: true,
      campaign_id: campaignId,
      summary: {
        total: results.length,
        success: successCount,
        failed: failedCount,
      },
      crm_sync: crmSyncResult,
      results,
    });
  } catch (error: any) {
    console.error('Error running campaign send:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to run campaign send' },
      { status: 500 }
    );
  }
}
