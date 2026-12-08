import { NextRequest, NextResponse } from 'next/server';
import { getMetaUploadHandle } from '@/lib/metaMediaUpload';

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
    const apiVersion = (
      req.headers.get('x-meta-api-version') ||
      process.env.META_API_VERSION ||
      'v21.0'
    ).trim();
    const appId = (
      req.headers.get('x-meta-app-id') ||
      process.env.META_APP_ID ||
      '1278416177206133'
    ).trim();

    if (!wabaId || !accessToken) {
      return NextResponse.json(
        { detail: 'No WhatsApp Business Account configured.' },
        { status: 400 }
      );
    }

    const body = await req.json();

    console.log(`[Meta Carousel] Preparing template '${body.name}' with ${body.cards?.length || 0} cards...`);

    // Format carousel cards components according to Meta Graph API specs
    const carouselCards = await Promise.all(
      (body.cards || []).map(async (card: any, idx: number) => {
        const cardComponents: any[] = [];

        // Card Header Image
        if (card.image_url) {
          let handle = card.image_url;
          if (handle.startsWith('http://') || handle.startsWith('https://')) {
            console.log(`[Meta Carousel] Uploading sample image for Card ${idx + 1}...`);
            handle = await getMetaUploadHandle(handle, appId, accessToken, apiVersion);
          }

          cardComponents.push({
            type: 'HEADER',
            format: 'IMAGE',
            example: {
              header_handle: [handle],
            },
          });
        }

        // Card Body
        if (card.description) {
          cardComponents.push({
            type: 'BODY',
            text: card.description,
          });
        }

        // Card Buttons
        if (card.buttons && Array.isArray(card.buttons) && card.buttons.length > 0) {
          cardComponents.push({
            type: 'BUTTONS',
            buttons: card.buttons.map((b: any) => ({
              type: b.type,
              text: b.text,
              ...(b.url ? { url: b.url } : {}),
              ...(b.phone_number ? { phone_number: b.phone_number } : {}),
            })),
          });
        }

        return {
          components: cardComponents,
        };
      })
    );

    const components: any[] = [
      {
        type: 'BODY',
        text: body.body_text || '',
      },
      {
        type: 'CAROUSEL',
        cards: carouselCards,
      },
    ];

    const metaPayload = {
      name: body.name,
      language: body.language || 'en_US',
      category: body.category || 'MARKETING',
      components,
    };

    const metaUrl = `https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates`;
    console.log(`[Meta Carousel Submission] POST ${metaUrl}`);

    const response = await fetch(metaUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(metaPayload),
    });

    const resData = await response.json();

    if (!response.ok) {
      console.error(`[Meta Carousel Failed] Status ${response.status}:`, resData);
      const errorMsg =
        resData?.error?.error_user_msg ||
        resData?.error?.message ||
        `Meta Graph API carousel submission failed (${response.status})`;
      return NextResponse.json({ detail: errorMsg, meta_error: resData }, { status: response.status });
    }

    console.log(`[Meta Carousel Success] Template created:`, resData);
    return NextResponse.json({
      status: true,
      message: 'Carousel template submitted to Meta successfully.',
      template_name: body.name,
      meta_response: resData,
    });
  } catch (error: any) {
    console.error('Error creating carousel template on Meta:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to create carousel template on Meta' },
      { status: 500 }
    );
  }
}
