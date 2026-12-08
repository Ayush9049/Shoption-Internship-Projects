export type LoginType = 'owner' | 'client';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface OwnerUser {
  id: number | string;
  name: string;
  email: string;
  role: string;
  created_at: string;
}

export interface OwnerLoginResponse {
  access_token: string;
  token_type: string;
  user: OwnerUser;
}

export interface ClientLoginResponse {
  access_token: string;
  token_type: string;
  must_change_password?: boolean;
}

export interface AuthApiResponse {
  status: 'success' | 'error';
  message?: string;
  data?: OwnerLoginResponse | ClientLoginResponse;
  token?: string;
  user?: OwnerUser;
  loginType?: LoginType;
  mustChangePassword?: boolean;
  source?: 'live_api' | 'mock_fallback';
}
