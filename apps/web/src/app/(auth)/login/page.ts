'use client';

// ============================================
// ログインページ
// ============================================

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail, AlertCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

import { authAPI } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import type { LoginRequest } from '@customer-support/types';

// -----------------------------------------
// バリデーションスキーマ
// -----------------------------------------

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'メールアドレスを入力してください')
    .email('有効なメールアドレスを入力してください'),
  password: z
    .string()
    .min(1, 'パスワードを入力してください')
    .min(6, 'パスワードは6文字以上で入力してください'),
  remember_me: z.boolean().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;

// -----------------------------------------
// ログインページコンポーネント
// -----------------------------------------

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated } = useAuth();
  
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // リダイレクト先の取得
  const redirectTo = searchParams.get('redirect') || '/dashboard';

  // フォーム設定
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    watch,
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
    defaultValues: {
      email: '',
      password: '',
      remember_me: false,
    },
  });

  // 既にログイン済みの場合はダッシュボードにリダイレクト
  useEffect(() => {
    if (isAuthenticated) {
      router.replace(redirectTo);
    }
  }, [isAuthenticated, router, redirectTo]);

  // ログイン処理
  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setLoginError(null);

    try {
      // デバイス情報の収集
      const deviceInfo = {
        device_type: 'desktop' as const,
        os: navigator.platform || 'Unknown',
        browser: navigator.userAgent.split(' ').slice(-1)[0] || 'Unknown',
      };

      const loginRequest: LoginRequest = {
        ...data,
        device_info: deviceInfo,
      };

      // API呼び出し
      const response = await authAPI.login(loginRequest);
      
      // 認証状態を更新
      login(response.access_token, response.refresh_token, response.user);
      
      // 成功メッセージ
      toast.success(`ようこそ、${response.user.profile.first_name || response.user.email}さん！`);
      
      // リダイレクト
      router.replace(redirectTo);
      
    } catch (error: any) {
      console.error('Login error:', error);
      
      // エラーメッセージの設定
      let errorMessage = 'ログインに失敗しました';
      
      if (error.status === 401) {
        errorMessage = 'メールアドレスまたはパスワードが正しくありません';
      } else if (error.status === 429) {
        errorMessage = 'ログイン試行回数が上限に達しました。しばらく待ってから再試行してください';
      } else if (error.status === 403) {
        errorMessage = 'アカウントがロックされています。管理者にお問い合わせください';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setLoginError(errorMessage);
      toast.error(errorMessage);
      
    } finally {
      setIsLoading(false);
    }
  };

  // デモアカウントログイン
  const handleDemoLogin = async (role: 'admin' | 'agent' | 'customer') => {
    const demoAccounts = {
      admin: { email: 'admin@example.com', password: 'admin123' },
      agent: { email: 'agent@example.com', password: 'agent123' },
      customer: { email: 'customer@example.com', password: 'customer123' },
    };

    const account = demoAccounts[role];
    await onSubmit({ ...account, remember_me: false });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-brand-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* ヘッダー */}
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 bg-brand-500 rounded-2xl flex items-center justify-center mb-4">
            <Lock className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            カスタマーサポート
          </h1>
          <p className="text-gray-600">
            アカウントにログインしてください
          </p>
        </div>

        {/* ログインフォーム */}
        <div className="bg-white rounded-2xl shadow-soft p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* エラーメッセージ */}
            {loginError && (
              <div className="bg-error/10 border border-error/20 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-error flex-shrink-0 mt-0.5" />
                <p className="text-sm text-error">{loginError}</p>
              </div>
            )}

            {/* メールアドレス */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                メールアドレス
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  {...register('email')}
                  type="email"
                  id="email"
                  autoComplete="email"
                  className={cn(
                    'block w-full pl-10 pr-3 py-3 border rounded-lg shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors',
                    errors.email
                      ? 'border-error focus:ring-error/20 focus:border-error'
                      : 'border-gray-300'
                  )}
                  placeholder="your@email.com"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-sm text-error">{errors.email.message}</p>
              )}
            </div>

            {/* パスワード */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                パスワード
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  autoComplete="current-password"
                  className={cn(
                    'block w-full pl-10 pr-10 py-3 border rounded-lg shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors',
                    errors.password
                      ? 'border-error focus:ring-error/20 focus:border-error'
                      : 'border-gray-300'
                  )}
                  placeholder="パスワードを入力"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-sm text-error">{errors.password.message}</p>
              )}
            </div>

            {/* ログイン状態を保持 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  {...register('remember_me')}
                  id="remember_me"
                  type="checkbox"
                  className="h-4 w-4 text-brand-600 focus:ring-brand-500 border-gray-300 rounded"
                />
                <label htmlFor="remember_me" className="ml-2 block text-sm text-gray-700">
                  ログイン状態を保持
                </label>
              </div>
              <a
                href="/forgot-password"
                className="text-sm text-brand-600 hover:text-brand-500 font-medium"
              >
                パスワードを忘れた場合
              </a>
            </div>

            {/* ログインボタン */}
            <button
              type="submit"
              disabled={isLoading || !isValid}
              className={cn(
                'w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white transition-colors',
                isLoading || !isValid
                  ? 'bg-gray-300 cursor-not-allowed'
                  : 'bg-brand-600 hover:bg-brand-700 focus:ring-2 focus:ring-offset-2 focus:ring-brand-500'
              )}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ログイン中...
                </>
              ) : (
                'ログイン'
              )}
            </button>
          </form>

          {/* デモアカウント */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-center text-sm text-gray-600 mb-4">
              デモアカウントでお試し
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => handleDemoLogin('admin')}
                disabled={isLoading}
                className="px-3 py-2 text-xs font-medium text-brand-700 bg-brand-50 border border-brand-200 rounded-lg hover:bg-brand-100 transition-colors disabled:opacity-50"
              >
                管理者
              </button>
              <button
                onClick={() => handleDemoLogin('agent')}
                disabled={isLoading}
                className="px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors disabled:opacity-50"
              >
                エージェント
              </button>
              <button
                onClick={() => handleDemoLogin('customer')}
                disabled={isLoading}
                className="px-3 py-2 text-xs font-medium text-gray-700 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
              >
                顧客
              </button>
            </div>
          </div>
        </div>

        {/* フッター */}
        <div className="text-center mt-8">
          <p className="text-sm text-gray-600">
            アカウントをお持ちでない場合は{' '}
            <a href="/register" className="text-brand-600 hover:text-brand-500 font-medium">
              新規登録
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}