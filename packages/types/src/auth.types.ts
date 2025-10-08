// ============================================
// 認証関連型定義
// ============================================

export type UserRole = 'customer' | 'agent' | 'admin';
export type SubscriptionPlan = 'basic' | 'premium' | 'enterprise';

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
  device_info?: {
    device_type: 'desktop' | 'mobile' | 'tablet';
    os: string;
    browser: string;
  };
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  user: any;
  permissions: string[];
  expires_in: number;
  session_id: string;
}

export interface TokenPayload {
  sub: string; // user id
  email: string;
  role: UserRole;
  permissions: string[];
  company_id?: number;
  session_id: string;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
  jti: string;
}


