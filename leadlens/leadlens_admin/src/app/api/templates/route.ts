import { NextRequest, NextResponse } from 'next/server';
import { getMetaUploadHandle } from '@/lib/metaMediaUpload';

async function formatMetaComponents(
  body: any,
  appId: string,
  accessToken: string,
  apiVersion: string
): Promise<any[]> {
  if (Array.isArray(body.components)) {
    return body.components;
  }

  const components: any[] = [];

  // Header component
  if (body.header_type && body.header_type !== 'NONE') {
    const header: any = {
      type: 'HEADER',
      format: body.header_type,
    };
    if (body.header_type === 'TEXT') {
      header.text = body.header_text || '';
    } else if (body.header_media_url) {
      let handle = body.header_media_url;
      if (handle.startsWith('http://') || handle.startsWith('https://')) {
        handle = await getMetaUploadHandle(handle, appId, accessToken, apiVersion);
      }
      header.example = {
        header_handle: [handle],
      };
    }
    components.push(header);
  }

  // Body component
  if (body.body_text) {
    const bodyComp: any = {
      type: 'BODY',
      text: body.body_text,
    };
    if (body.variable_examples && Array.isArray(body.variable_examples) && body.variable_examples.length > 0) {
      bodyComp.example = {
        body_text: [body.variable_examples],
      };
    }
    components.push(bodyComp);
  }

  // Footer component
  if (body.footer_text && body.footer_text.trim()) {
    components.push({
      type: 'FOOTER',
      text: body.footer_text.trim(),
    });
  }

  // Buttons component
  if (body.buttons && Array.isArray(body.buttons) && body.buttons.length > 0) {
    const buttons = body.buttons.map((btn: any) => {
      const b: any = {
        type: btn.type,
        text: btn.text,
      };
      if (btn.type === 'URL' && btn.url) {
        b.url = btn.url;
      } else if (btn.type === 'PHONE_NUMBER' && btn.phone_number) {
        b.phone_number = btn.phone_number;
      } else if (btn.type === 'COPY_CODE' && btn.example_code) {
        b.example = [btn.example_code];
      }
      return b;
    });
    components.push({
      type: 'BUTTONS',
      buttons,
    });
  }

  return components;
}

export async function GET(req: NextRequest) {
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

    if (!wabaId || !accessToken) {
      return NextResponse.json(
        {
          detail:
            'No WhatsApp Business Account configured. Please configure your WABA ID and Meta Access Token in WhatsApp Settings.',
        },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(req.url);
    const limit = searchParams.get('limit') || '100';

    const metaUrl = `https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates?limit=${limit}`;
    const response = await fetch(metaUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg =
        data?.error?.message ||
        `Meta Graph API returned status ${response.status}`;
      return NextResponse.json({ detail: errorMsg }, { status: response.status });
    }

    // Ensure raw data array is returned as Template[]
    const templates = Array.isArray(data?.data) ? data.data : [];
    return NextResponse.json(templates);
  } catch (error: any) {
    console.error('Error fetching templates from Meta:', error);
    return NextResponse.json(
      { detail: error.message || 'Internal error fetching templates from Meta' },
      { status: 500 }
    );
  }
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

    const metaComponents = await formatMetaComponents(body, appId, accessToken, apiVersion);

    const metaPayload: any = {
      name: body.name,
      category: body.category || 'MARKETING',
      language: body.language || 'en_US',
      components: metaComponents,
    };

    const metaUrl = `https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates`;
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
      const errorMsg =
        resData?.error?.error_user_msg ||
        resData?.error?.message ||
        `Meta Graph API submission failed (${response.status})`;
      return NextResponse.json({ detail: errorMsg, meta_error: resData }, { status: response.status });
    }

    return NextResponse.json({
      status: true,
      message: 'Template submitted to Meta successfully.',
      template_name: body.name,
      meta_response: resData,
    });
  } catch (error: any) {
    console.error('Error creating template on Meta:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to create template on Meta' },
      { status: 500 }
    );
  }
}
