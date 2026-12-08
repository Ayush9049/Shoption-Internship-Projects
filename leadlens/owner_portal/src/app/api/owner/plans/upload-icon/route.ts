import { NextResponse } from 'next/server';
import { getBackendBaseUrl, API_ENDPOINTS } from '@/lib/apiConfig';
import { UploadIconResponse } from '@/types/plan';

function getAuthHeader(request: Request): string | null {
  let auth = request.headers.get('authorization');
  if (!auth) {
    const cookieHeader = request.headers.get('cookie') || '';
    const match = cookieHeader.match(/(?:owner_token|leadlens_access_token)=([^;]+)/);
    if (match && match[1]) {
      auth = `Bearer ${match[1]}`;
    }
  }
  return auth;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { status: 'error', message: 'No image file was provided for upload.' },
        { status: 400 }
      );
    }

    const baseUrl = getBackendBaseUrl();
    const candidateUrls = Array.from(new Set([
      `${baseUrl}${API_ENDPOINTS.OWNER_PLANS_UPLOAD_ICON}`,
      'http://localhost:8000/owner/plans/upload-icon',
    ]));

    const authHeader = getAuthHeader(request);

    for (const targetUrl of candidateUrls) {
      try {
        const backendFormData = new FormData();
        backendFormData.append('file', file, (file as File).name || 'icon.png');

        const headers: Record<string, string> = {};
        if (authHeader) headers['Authorization'] = authHeader;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const response = await fetch(targetUrl, {
          method: 'POST',
          headers,
          body: backendFormData,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data: UploadIconResponse = await response.json();
          return NextResponse.json(
            {
              status: 'success',
              source: 'live_api',
              icon_url: data.icon_url,
              filename: data.filename,
              is_cloud: data.is_cloud ?? true,
              message: data.message || 'Icon uploaded successfully to Azure Blob Storage',
            },
            { status: 201 }
          );
        } else {
          const errJson = await response.json().catch(() => ({}));
          const errMsg = errJson.detail || errJson.message || `Upload failed with status ${response.status}`;
          return NextResponse.json({ status: 'error', message: errMsg }, { status: response.status });
        }
      } catch (_err) {
        // Try next candidate
      }
    }

    // Dev Fallback when local backend server is offline: convert to local Base64 data URI
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = file.type || 'image/png';
    const base64DataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;

    return NextResponse.json(
      {
        status: 'success',
        source: 'mock_fallback',
        icon_url: base64DataUri,
        filename: (file as File).name || 'plan_icon.png',
        is_cloud: false,
        message: 'Icon processed successfully (local preview mode)',
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Failed to process icon upload' },
      { status: 500 }
    );
  }
}
