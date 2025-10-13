// ============================================
// 認証関連型定義
// ============================================

import type { User } from './index';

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
  user: User;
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

/**
 * データベースから取得するUser型（パスワードハッシュ含む）
 */
export interface DatabaseUser extends Omit<User, 'profile' | 'preferences'> {
  password_hash: string;
  first_name: string;
  last_name: string;
  phone?: string;
  avatar_url?: string;
  company_name?: string;
}


