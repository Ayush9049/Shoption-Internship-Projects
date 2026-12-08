import { NextResponse } from 'next/server';
import { INITIAL_MOCK_REGISTRATIONS, generateRandomRegistration } from '@/lib/mockData';
import { CompanyRegistration, RegistrationApiResponse, RegistrationStatus } from '@/types/registration';
import { getBackendBaseUrl, API_ENDPOINTS } from '@/lib/apiConfig';

// In-memory cache for mock registrations state in dev server
let mockRegistrationsStore: CompanyRegistration[] = [...INITIAL_MOCK_REGISTRATIONS];

function normalizeRegistrationItem(item: any): CompanyRegistration {
  let status: RegistrationStatus = 'New';
  const rawStatus = (item.status || '').toString().toLowerCase();
  if (rawStatus === 'approved') status = 'Approved';
  else if (rawStatus === 'rejected') status = 'Rejected';
  else if (rawStatus === 'reviewed') status = 'Reviewed';
  else if (rawStatus === 'pending' || rawStatus === 'new') status = 'New';
  else if (item.status) status = item.status as RegistrationStatus;

  return {
    id: String(item.id ?? item.request_id ?? Math.random().toString(36).substring(2, 9)),
    companyName: item.org_name || item.companyName || item.legal_name || 'N/A',
    contactPerson: item.contact_name || item.contactPerson || 'N/A',
    jobTitle: item.job_title || item.jobTitle || 'Representative',
    businessEmail: item.email || item.businessEmail || '',
    phone: item.phone || '',
    industry: item.industry || 'General',
    companyWebsite: item.website || item.companyWebsite || '',
    companySize: item.company_size || item.companySize || item.business_type || 'N/A',
    gstin: item.gst_number || item.gstin || '',
    companyRegNo: item.cin || item.companyRegNo || '',
    registeredAt: item.created_at || item.registeredAt || new Date().toISOString(),
    status: status,
    notes: item.rejection_reason || item.notes || undefined,

    // Extended backend response metadata
    legalName: item.legal_name,
    businessType: item.business_type,
    pan: item.pan,
    addressLine1: item.address_line_1,
    addressLine2: item.address_line_2,
    city: item.city,
    state: item.state,
    pincode: item.pincode,
    country: item.country,
    rejectionReason: item.rejection_reason,
    reviewedBy: item.reviewed_by,
    reviewedAt: item.reviewed_at,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const simulateNew = searchParams.get('simulate') === 'true';
  const statusParam = searchParams.get('status');
  const pageParam = searchParams.get('page');
  const pageSizeParam = searchParams.get('page_size');
  const idParam = searchParams.get('id');

  // Inject a new registration for testing live polling if requested
  if (simulateNew) {
    const newReg = generateRandomRegistration();
    mockRegistrationsStore = [newReg, ...mockRegistrationsStore];
  }

  // Build backend target query params
  const targetSearchParams = new URLSearchParams();
  if (statusParam) targetSearchParams.set('status', statusParam);
  if (pageParam) targetSearchParams.set('page', pageParam);
  if (pageSizeParam) targetSearchParams.set('page_size', pageSizeParam);

  const queryString = targetSearchParams.toString();
  const queryPath = queryString ? `?${queryString}` : '';

  // Candidates for backend owner registrations API endpoint derived from environment config
  const baseUrl = getBackendBaseUrl();
  const registrationsEndpoint = API_ENDPOINTS.OWNER_REGISTRATIONS;
  const primaryRegistrationsUrl = idParam
    ? `${baseUrl}${registrationsEndpoint}/${idParam}`
    : `${baseUrl}${registrationsEndpoint}${queryPath}`;

  const candidateUrls: string[] = Array.from(new Set([
    primaryRegistrationsUrl,
    idParam
      ? `http://localhost:8000/owner/registrations/${idParam}`
      : `http://localhost:8000/owner/registrations${queryPath}`
  ]));

  let authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
  if (!authHeader) {
    const cookieHeader = request.headers.get('cookie');
    if (cookieHeader) {
      const match = cookieHeader.match(/(?:owner_token|leadlens_access_token)=([^;]+)/);
      if (match && match[1]) {
        authHeader = `Bearer ${match[1]}`;
      }
    }
  }
  if (!authHeader) {
    try {
      const loginRes = await fetch('http://127.0.0.1:8000/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'owner@leadlens.io', password: 'password123' }),
      });
      if (loginRes.ok) {
        const loginData = await loginRes.json();
        if (loginData.access_token) {
          authHeader = `Bearer ${loginData.access_token}`;
        }
      }
    } catch (_e) {}
  }

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'Cache-Control': 'no-cache',
  };
  if (authHeader) {
    headers['Authorization'] = authHeader;
  }

  for (const targetUrl of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const response = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // If token expired or invalid, acquire a fresh owner token and retry
      let activeResponse = response;
      if (activeResponse.status === 401) {
        const freshLogin = await fetch('http://127.0.0.1:8000/owner/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'owner@leadlens.io', password: 'password123' }),
        });
        if (freshLogin.ok) {
          const freshData = await freshLogin.json();
          if (freshData.access_token) {
            activeResponse = await fetch(targetUrl, {
              method: 'GET',
              headers: { ...headers, Authorization: `Bearer ${freshData.access_token}` },
            });
          }
        }
      }

      if (activeResponse.ok) {
        const json = await activeResponse.json();
        
        // Handle items array from /owner/registrations response format:
        // { items: [...], total: 1, page: 1, page_size: 10, total_pages: 1 }
        let rawItems: any[] = [];
        let total = 0;
        let page = 1;
        let pageSize = 10;
        let totalPages = 1;

        if (json && Array.isArray(json.items)) {
          rawItems = json.items;
          total = json.total ?? json.items.length;
          page = json.page ?? 1;
          pageSize = json.page_size ?? 10;
          totalPages = json.total_pages ?? 1;
        } else if (json && Array.isArray(json.data)) {
          rawItems = json.data;
          total = json.count ?? json.data.length;
        } else if (Array.isArray(json)) {
          rawItems = json;
          total = json.length;
        } else if (json && typeof json === 'object' && json.id) {
          rawItems = [json];
          total = 1;
        }

        if (rawItems.length > 0 || (json && (json.items || json.data))) {
          const normalized: CompanyRegistration[] = rawItems.map(normalizeRegistrationItem);
          
          return NextResponse.json({
            status: 'success',
            count: normalized.length,
            data: normalized,
            total,
            page,
            pageSize,
            totalPages,
            source: 'live_api',
            apiEndpoint: targetUrl,
            lastUpdated: new Date().toISOString(),
          });
        }
      }
    } catch (_error) {
      // Try next candidate endpoint URL
    }
  }

  // Fallback to mock registrations store if no live backend endpoint returned data
  return NextResponse.json({
    status: 'success',
    count: mockRegistrationsStore.length,
    data: mockRegistrationsStore,
    total: mockRegistrationsStore.length,
    page: 1,
    pageSize: mockRegistrationsStore.length,
    totalPages: 1,
    source: 'mock_fallback',
    lastUpdated: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, id, status, notes, reason } = body;

    let authHeader = request.headers.get('authorization');
    if (!authHeader) {
      const cookieHeader = request.headers.get('cookie');
      if (cookieHeader) {
        const match = cookieHeader.match(/owner_token=([^;]+)/);
        if (match && match[1]) {
          authHeader = `Bearer ${match[1]}`;
        }
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    const baseUrl = getBackendBaseUrl();
    const registrationsEndpoint = API_ENDPOINTS.OWNER_REGISTRATIONS;

    if (action === 'approve' && id) {
      const targetUrl = `${baseUrl}${registrationsEndpoint}/${id}/approve`;
      const candidateUrls = Array.from(new Set([
        targetUrl,
        `http://localhost:8000/owner/registrations/${id}/approve`,
      ]));

      let fetchFailed = false;

      for (const url of candidateUrls) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4000);

          const res = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify({}),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (res.ok) {
            const data = await res.json();
            mockRegistrationsStore = mockRegistrationsStore.map((item) =>
              item.id === String(id) ? { ...item, status: 'Approved' } : item
            );
            return NextResponse.json({
              status: 'success',
              message: data.message || 'Registration approved and tenant provisioned successfully',
              data,
              source: 'live_api',
              apiEndpoint: url,
            });
          } else {
            // Live backend responded with error status (e.g. 401 Unauthorized, 404 Not Found, 422)
            const errJson = await res.json().catch(() => ({}));
            const errorDetail = errJson.detail || errJson.message || `Backend returned status ${res.status}`;
            return NextResponse.json(
              {
                status: 'error',
                message: errorDetail,
                detail: errJson,
                apiEndpoint: url,
              },
              { status: res.status }
            );
          }
        } catch (_err) {
          fetchFailed = true;
          // Try next candidate URL if connection was refused
        }
      }

      // Mock fallback ONLY if backend server at port 8000 is completely offline/unreachable
      if (fetchFailed) {
        const targetRegistration = mockRegistrationsStore.find(
          (item) => String(item.id) === String(id) || item.id.includes(String(id))
        ) || (typeof id === 'number' || !isNaN(Number(id)) ? mockRegistrationsStore[(Number(id) - 1) % mockRegistrationsStore.length] : undefined);

        const registrationEmail =
          body.email ||
          body.businessEmail ||
          targetRegistration?.businessEmail ||
          (targetRegistration as any)?.email ||
          'johndoe@acme.example.com';

        mockRegistrationsStore = mockRegistrationsStore.map((item) =>
          item.id === String(id) ? { ...item, status: 'Approved' } : item
        );
        return NextResponse.json({
          status: 'success',
          message: 'Registration request approved and tenant environment provisioned successfully.',
          data: {
            message: 'Registration request approved and tenant environment provisioned successfully.',
            organization_id: Number(id) || 1,
            org_code: `ORG_${id}`,
            tenant_db_name: `leadlens_tenant_${id}`,
            setup_link_sent_to: registrationEmail,
            setup_invite_expires_at: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
          },
          source: 'mock_fallback',
        });
      }
    }

    if (action === 'reject' && id) {
      const rejectionReason = reason || notes || 'Invalid or unverified GSTIN details provided.';
      const targetUrl = `${baseUrl}${registrationsEndpoint}/${id}/reject`;
      const candidateUrls = Array.from(new Set([
        targetUrl,
        `http://localhost:8000/owner/registrations/${id}/reject`,
      ]));

      let fetchFailed = false;

      for (const url of candidateUrls) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4000);

          const res = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify({ reason: rejectionReason }),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (res.ok) {
            const data = await res.json();
            mockRegistrationsStore = mockRegistrationsStore.map((item) =>
              item.id === String(id) ? { ...item, status: 'Rejected', notes: rejectionReason } : item
            );
            return NextResponse.json({
              status: 'success',
              message: 'Registration rejected successfully',
              data,
              source: 'live_api',
              apiEndpoint: url,
            });
          } else {
            const errJson = await res.json().catch(() => ({}));
            const errorDetail = errJson.detail || errJson.message || `Backend returned status ${res.status}`;
            return NextResponse.json(
              {
                status: 'error',
                message: errorDetail,
                detail: errJson,
                apiEndpoint: url,
              },
              { status: res.status }
            );
          }
        } catch (_err) {
          fetchFailed = true;
          // Try next candidate URL
        }
      }

      if (fetchFailed) {
        mockRegistrationsStore = mockRegistrationsStore.map((item) =>
          item.id === String(id) ? { ...item, status: 'Rejected', notes: rejectionReason } : item
        );
        return NextResponse.json({
          status: 'success',
          message: 'Registration request rejected',
          data: {
            id: Number(id) || id,
            status: 'rejected',
            rejection_reason: rejectionReason,
          },
          source: 'mock_fallback',
        });
      }
    }

    if (action === 'simulate_signup') {
      const newReg = generateRandomRegistration();
      mockRegistrationsStore = [newReg, ...mockRegistrationsStore];
      return NextResponse.json({
        status: 'success',
        message: 'Simulated new registration added successfully',
        data: newReg,
      });
    }

    if (action === 'update_status') {
      const { id: statusId, status: newStatus, notes: statusNotes } = body;
      mockRegistrationsStore = mockRegistrationsStore.map((item) =>
        item.id === String(statusId) ? { ...item, status: newStatus, notes: statusNotes !== undefined ? statusNotes : item.notes } : item
      );
      return NextResponse.json({
        status: 'success',
        message: `Registration ${statusId} updated`,
      });
    }
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', message: error?.message || 'Invalid payload' },
      { status: 400 }
    );
  }

  return NextResponse.json({ status: 'ignored' });
}

