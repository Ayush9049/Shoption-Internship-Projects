/**
 * LeadLens API Configuration Manager
 * Centralized resolution of backend base URL and route endpoints from environment variables.
 */

export const getBackendBaseUrl = (): string => {
  return (
    process.env.LEADLENS_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    'http://localhost:8000'
  ).replace(/\/$/, '');
};

export const API_ENDPOINTS = {
  OWNER_LOGIN: process.env.NEXT_PUBLIC_OWNER_LOGIN_ENDPOINT || '/owner/login',
  CLIENT_LOGIN: process.env.NEXT_PUBLIC_CLIENT_LOGIN_ENDPOINT || '/auth/login',
  OWNER_REGISTRATIONS: process.env.NEXT_PUBLIC_OWNER_REGISTRATIONS_ENDPOINT || '/owner/registrations',
  CLIENT_STATUS: process.env.NEXT_PUBLIC_CLIENT_REGISTRATION_STATUS_ENDPOINT || '/register/status',
  OWNER_PLANS: '/owner/plans',
  OWNER_PLANS_UPLOAD_ICON: '/owner/plans/upload-icon',
  OWNER_PLANS_ICON_LIBRARY: '/owner/plans/icon-library',
  OWNER_FEATURES: '/owner/features',
  OWNER_COUPONS: process.env.NEXT_PUBLIC_OWNER_COUPONS_ENDPOINT || '/owner/coupons',
};

export const getFullApiUrl = (endpointKey: keyof typeof API_ENDPOINTS): string => {
  const baseUrl = getBackendBaseUrl();
  const endpoint = API_ENDPOINTS[endpointKey];
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${baseUrl}${path}`;
};
