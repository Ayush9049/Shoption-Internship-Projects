/**
 * Helper to upload sample media files to Meta's Resumable Upload API.
 * Meta message templates require sample media in 'header_handle' to be
 * an upload handle (h) created via the Resumable Upload API, rather than
 * raw external HTTP URLs.
 */
export async function getMetaUploadHandle(
  imageUrl: string,
  appId: string,
  accessToken: string,
  apiVersion: string = 'v21.0'
): Promise<string> {
  const trimmed = (imageUrl || '').trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    // Already an upload handle or empty
    return trimmed;
  }

  console.log(`[Meta Upload] Fetching media from URL: ${trimmed}`);
  const imgRes = await fetch(trimmed);
  if (!imgRes.ok) {
    throw new Error(`Failed to fetch media from URL (${imgRes.status}): ${imgRes.statusText}`);
  }

  const arrayBuffer = await imgRes.arrayBuffer();
  const fileBytes = Buffer.from(arrayBuffer);
  let mimeType = imgRes.headers.get('content-type') || 'image/jpeg';
  // Strip charset if present
  if (mimeType.includes(';')) {
    mimeType = mimeType.split(';')[0].trim();
  }

  const fileLength = fileBytes.length;
  console.log(`[Meta Upload] Downloaded ${fileLength} bytes (${mimeType}). Initializing Meta upload session...`);

  // 1. Initialize upload session on Meta App
  const initUrl = `https://graph.facebook.com/${apiVersion}/${appId}/uploads?file_length=${fileLength}&file_type=${encodeURIComponent(
    mimeType
  )}&access_token=${accessToken}`;

  const initRes = await fetch(initUrl, { method: 'POST' });
  const initData = await initRes.json();

  if (!initRes.ok || !initData.id) {
    const errMsg = initData?.error?.message || JSON.stringify(initData);
    console.error(`[Meta Upload] Session init failed:`, initData);
    throw new Error(`Meta upload session initialization failed: ${errMsg}`);
  }

  console.log(`[Meta Upload] Session created: ${initData.id}. Uploading binary payload...`);

  // 2. Upload file binary
  const uploadUrl = `https://graph.facebook.com/${apiVersion}/${initData.id}`;
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${accessToken}`,
      file_offset: '0',
      'Content-Type': 'application/octet-stream',
    },
    body: fileBytes,
  });

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData.h) {
    const errMsg = uploadData?.error?.message || JSON.stringify(uploadData);
    console.error(`[Meta Upload] Binary upload failed:`, uploadData);
    throw new Error(`Meta binary upload failed: ${errMsg}`);
  }

  console.log(`[Meta Upload] Upload complete! Received handle: ${uploadData.h}`);
  return uploadData.h;
}

