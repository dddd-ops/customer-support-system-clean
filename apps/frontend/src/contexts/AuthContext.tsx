'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Auth } from 'aws-amplify';
import type { CognitoUser } from 'aws-amplify/auth';

interface AuthContextType {
  user: CognitoUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (username: string, password: string, email: string) => Promise<void>;
  signOut: () => Promise<void>;
  confirmSignUp: (username: string, code: string) => Promise<void>;
  resendConfirmationCode: (username: string) => Promise<void>;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<CognitoUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isAuthenticated = !!user;

  // 認証状態の確認
  useEffect(() => {
    checkAuthState();
  }, []);

  const checkAuthState = async () => {
    try {
      setIsLoading(true);
      const currentUser = await Auth.currentAuthenticatedUser();
      setUser(currentUser);
    } catch (error) {
      console.log('User not authenticated:', error);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  // サインイン
  const signIn = async (username: string, password: string) => {
    try {
      setError(null);
      setIsLoading(true);
      const result = await Auth.signIn(username, password);
      setUser(result);
    } catch (error: any) {
      console.error('Sign in error:', error);
      setError(error.message || 'サインインに失敗しました');
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  // サインアップ
  const signUp = async (username: string, password: string, email: string) => {
    try {
      setError(null);
      setIsLoading(true);
      await Auth.signUp({
        username,
        password,
        attributes: {
          email,
          given_name: username, // 仮の名前
          family_name: 'User', // 仮の姓
        },
      });
    } catch (error: any) {
      console.error('Sign up error:', error);
      setError(error.message || 'サインアップに失敗しました');
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  // サインアウト
  const signOut = async () => {
    try {
      setError(null);
      await Auth.signOut();
      setUser(null);
    } catch (error: any) {
      console.error('Sign out error:', error);
      setError(error.message || 'サインアウトに失敗しました');
      throw error;
    }
  };

  // 確認コード送信
  const confirmSignUp = async (username: string, code: string) => {
    try {
      setError(null);
      setIsLoading(true);
      await Auth.confirmSignUp(username, code);
    } catch (error: any) {
      console.error('Confirm sign up error:', error);
      setError(error.message || '確認コードの検証に失敗しました');
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  // 確認コード再送信
  const resendConfirmationCode = async (username: string) => {
    try {
      setError(null);
      await Auth.resendSignUpCode(username);
    } catch (error: any) {
      console.error('Resend confirmation code error:', error);
      setError(error.message || '確認コードの再送信に失敗しました');
      throw error;
    }
  };

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    signIn,
    signUp,
    signOut,
    confirmSignUp,
    resendConfirmationCode,
    error,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

