// ============================================
// 認証レイアウト
// ============================================

import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ログイン | カスタマーサポートシステム',
  description: 'AI搭載カスタマーサポートシステムにログインしてください',
};

interface AuthLayoutProps {
  children: React.ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-brand-100">
      {children}
    </div>
  );
}