import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  try {
    const { name } = await params;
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
        { detail: 'No WhatsApp Business Account configured.' },
        { status: 400 }
      );
    }

    const metaUrl = `https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates?name=${encodeURIComponent(
      name
    )}`;

    const response = await fetch(metaUrl, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const resData = await response.json();

    if (!response.ok) {
      const errorMsg =
        resData?.error?.message ||
        `Meta Graph API deletion failed (${response.status})`;
      return NextResponse.json({ detail: errorMsg }, { status: response.status });
    }

    return NextResponse.json({
      status: true,
      message: 'Template deleted from Meta successfully.',
      meta_response: resData,
    });
  } catch (error: any) {
    console.error('Error deleting template on Meta:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to delete template from Meta' },
      { status: 500 }
    );
  }
}
