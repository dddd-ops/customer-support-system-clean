// ============================================
// 認証ユーティリティ
// ============================================

import { jwtDecode } from 'jwt-decode';
import type { User, UserRole, TokenPayload } from '@customer-support/types';

// -----------------------------------------
// トークン管理
// -----------------------------------------

export class AuthTokenManager {
  private static readonly ACCESS_TOKEN_KEY = 'auth_token';
  private static readonly REFRESH_TOKEN_KEY = 'refresh_token';
  private static readonly USER_KEY = 'user';

  // アクセストークン取得
  static getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(this.ACCESS_TOKEN_KEY);
  }

  // リフレッシュトークン取得
  static getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(this.REFRESH_TOKEN_KEY);
  }

  // ユーザー情報取得
  static getUser(): User | null {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem(this.USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  }

  // トークン保存
  static setTokens(accessToken: string, refreshToken: string, user: User): void {
    if (typeof window === 'undefined') return;
    
    localStorage.setItem(this.ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(this.REFRESH_TOKEN_KEY, refreshToken);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  }

  // 全トークンクリア
  static clearTokens(): void {
    if (typeof window === 'undefined') return;
    
    localStorage.removeItem(this.ACCESS_TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }

  // トークン有効性チェック
  static isTokenValid(token: string | null): boolean {
    if (!token) return false;
    
    try {
      const payload = jwtDecode<TokenPayload>(token);
      const currentTime = Math.floor(Date.now() / 1000);
      
      // 有効期限チェック（5分のバッファを設ける）
      return payload.exp > currentTime + 300;
    } catch {
      return false;
    }
  }

  // トークンペイロード取得
  static getTokenPayload(token: string): TokenPayload | null {
    try {
      return jwtDecode<TokenPayload>(token);
    } catch {
      return null;
    }
  }
}

// -----------------------------------------
// 認証状態管理
// -----------------------------------------

export class AuthManager {
  // ログイン状態チェック
  static isAuthenticated(): boolean {
    const token = AuthTokenManager.getAccessToken();
    return AuthTokenManager.isTokenValid(token);
  }

  // 現在のユーザー取得
  static getCurrentUser(): User | null {
    if (!this.isAuthenticated()) return null;
    return AuthTokenManager.getUser();
  }

  // ユーザーロール取得
  static getUserRole(): UserRole | null {
    const user = this.getCurrentUser();
    return user?.role || null;
  }

  // 権限チェック
  static hasPermission(permission: string): boolean {
    const token = AuthTokenManager.getAccessToken();
    if (!token || !AuthTokenManager.isTokenValid(token)) return false;

    const payload = AuthTokenManager.getTokenPayload(token);
    return payload?.permissions?.includes(permission) || false;
  }

  // ロールチェック
  static hasRole(roles: UserRole | UserRole[]): boolean {
    const userRole = this.getUserRole();
    if (!userRole) return false;

    const targetRoles = Array.isArray(roles) ? roles : [roles];
    return targetRoles.includes(userRole);
  }

  // 管理者チェック
  static isAdmin(): boolean {
    return this.hasRole('admin');
  }

  // エージェントチェック（サポート担当者）
  static isAgent(): boolean {
    return this.hasRole(['agent', 'admin']);
  }

  // 顧客チェック
  static isCustomer(): boolean {
    return this.hasRole('customer');
  }

  // ログアウト
  static logout(): void {
    AuthTokenManager.clearTokens();
    
    // ログインページにリダイレクト
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
}

// -----------------------------------------
// 認証ガード関数
// -----------------------------------------

export interface AuthGuardOptions {
  roles?: UserRole[];
  permissions?: string[];
  redirectTo?: string;
  fallback?: () => React.ReactNode;
}

export function requireAuth(options: AuthGuardOptions = {}) {
  return function <T extends Record<string, any>>(Component: React.ComponentType<T>) {
    const AuthGuardedComponent = (props: T) => {
      const isAuthenticated = AuthManager.isAuthenticated();
      
      // 認証チェック
      if (!isAuthenticated) {
        if (typeof window !== 'undefined') {
          window.location.href = options.redirectTo || '/login';
        }
        return options.fallback ? options.fallback() : null;
      }

      // ロールチェック
      if (options.roles && !AuthManager.hasRole(options.roles)) {
        if (options.fallback) {
          return options.fallback();
        }
        throw new Error('Insufficient permissions');
      }

      // 権限チェック
      if (options.permissions) {
        const hasAllPermissions = options.permissions.every(permission => 
          AuthManager.hasPermission(permission)
        );
        
        if (!hasAllPermissions) {
          if (options.fallback) {
            return options.fallback();
          }
          throw new Error('Insufficient permissions');
        }
      }

      return <Component {...props} />;
    };

    AuthGuardedComponent.displayName = `AuthGuarded(${Component.displayName || Component.name})`;
    return AuthGuardedComponent;
  };
}

// -----------------------------------------
// React Hook: 認証状態
// -----------------------------------------

import { useState, useEffect } from 'react';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const checkAuth = () => {
      const authenticated = AuthManager.isAuthenticated();
      const currentUser = AuthManager.getCurrentUser();
      
      setIsAuthenticated(authenticated);
      setUser(currentUser);
      setIsLoading(false);
    };

    checkAuth();

    // ストレージ変更を監視（他のタブでのログアウト検知）
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === AuthTokenManager['ACCESS_TOKEN_KEY']) {
        checkAuth();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const login = (accessToken: string, refreshToken: string, userData: User) => {
    AuthTokenManager.setTokens(accessToken, refreshToken, userData);
    setUser(userData);
    setIsAuthenticated(true);
  };

  const logout = () => {
    AuthManager.logout();
    setUser(null);
    setIsAuthenticated(false);
  };

  return {
    user,
    isLoading,
    isAuthenticated,
    login,
    logout,
    hasRole: AuthManager.hasRole,
    hasPermission: AuthManager.hasPermission,
    isAdmin: AuthManager.isAdmin,
    isAgent: AuthManager.isAgent,
    isCustomer: AuthManager.isCustomer,
  };
}

// -----------------------------------------
// React Hook: 権限チェック
// -----------------------------------------

export function usePermissions() {
  const { user, isAuthenticated } = useAuth();

  const hasPermission = (permission: string): boolean => {
    return isAuthenticated && AuthManager.hasPermission(permission);
  };

  const hasRole = (roles: UserRole | UserRole[]): boolean => {
    return isAuthenticated && AuthManager.hasRole(roles);
  };

  const hasAnyPermission = (permissions: string[]): boolean => {
    return permissions.some(permission => hasPermission(permission));
  };

  const hasAllPermissions = (permissions: string[]): boolean => {
    return permissions.every(permission => hasPermission(permission));
  };

  return {
    hasPermission,
    hasRole,
    hasAnyPermission,
    hasAllPermissions,
    isAdmin: AuthManager.isAdmin(),
    isAgent: AuthManager.isAgent(),
    isCustomer: AuthManager.isCustomer(),
  };
}

// -----------------------------------------
// エクスポート
// -----------------------------------------

export default AuthManager;