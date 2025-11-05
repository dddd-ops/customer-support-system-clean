'use client';

// ============================================
// ホームページ（ランディングページ）
// ============================================

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ArrowRight, 
  Shield, 
  Brain, 
  Zap, 
  BarChart3, 
  Users, 
  CheckCircle,
  Star,
  Ticket,
  Clock,
  TrendingUp
} from 'lucide-react';

import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

// -----------------------------------------
// ホームページコンポーネント
// -----------------------------------------

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  // 認証済みユーザーは自動的にダッシュボードにリダイレクト
  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, router]);

  // 認証済みの場合は何も表示しない（リダイレクト中）
  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* ヘッダー */}
      <header className="absolute inset-x-0 top-0 z-50">
        <nav className="flex items-center justify-between p-6 lg:px-8" aria-label="Global">
          <div className="flex lg:flex-1">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center">
                <Ticket className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-gray-900">
                Customer Support System
              </span>
            </div>
          </div>
          
          <div className="flex lg:flex-1 lg:justify-end">
            <button
              onClick={() => router.push('/login')}
              className="text-sm font-semibold leading-6 text-gray-900 hover:text-brand-600 transition-colors"
            >
              ログイン <span aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </nav>
      </header>

      {/* ヒーローセクション */}
      <section className="relative isolate px-6 pt-14 lg:px-8">
        <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80">
          <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-brand-200 to-brand-400 opacity-30 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]" />
        </div>
        
        <div className="mx-auto max-w-2xl py-32 sm:py-48 lg:py-56">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-6xl">
              AI搭載
              <span className="text-brand-600">カスタマーサポート</span>
              システム
            </h1>
            <p className="mt-6 text-lg leading-8 text-gray-600">
              最新のAI技術とMCP統合により、効率的なチケット管理と優れた顧客体験を実現。
              サポート業務を自動化し、顧客満足度を向上させます。
            </p>
            <div className="mt-10 flex items-center justify-center gap-x-6">
              <button
                onClick={() => router.push('/login')}
                className="rounded-md bg-brand-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 transition-colors"
              >
                今すぐ始める
              </button>
              <button
                onClick={() => {
                  document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-sm font-semibold leading-6 text-gray-900 hover:text-brand-600 transition-colors"
              >
                詳細を見る <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>

        <div className="absolute inset-x-0 top-[calc(100%-13rem)] -z-10 transform-gpu overflow-hidden blur-3xl sm:top-[calc(100%-30rem)]">
          <div className="relative left-[calc(50%+3rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 bg-gradient-to-tr from-brand-200 to-brand-400 opacity-30 sm:left-[calc(50%+36rem)] sm:w-[72.1875rem]" />
        </div>
      </section>

      {/* 統計セクション */}
      <section className="bg-gray-50 py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl lg:max-w-none">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                実績と信頼
              </h2>
              <p className="mt-4 text-lg leading-8 text-gray-600">
                多くの企業が導入し、確実な成果を上げています
              </p>
            </div>
            <dl className="mt-16 grid grid-cols-1 gap-0.5 overflow-hidden rounded-2xl text-center sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col bg-white p-8">
                <dt className="text-sm font-semibold leading-6 text-gray-600">
                  チケット解決時間短縮
                </dt>
                <dd className="order-first text-3xl font-bold tracking-tight text-brand-600">
                  68%
                </dd>
              </div>
              <div className="flex flex-col bg-white p-8">
                <dt className="text-sm font-semibold leading-6 text-gray-600">
                  顧客満足度向上
                </dt>
                <dd className="order-first text-3xl font-bold tracking-tight text-brand-600">
                  4.8/5.0
                </dd>
              </div>
              <div className="flex flex-col bg-white p-8">
                <dt className="text-sm font-semibold leading-6 text-gray-600">
                  AI自動化率
                </dt>
                <dd className="order-first text-3xl font-bold tracking-tight text-brand-600">
                  85%
                </dd>
              </div>
              <div className="flex flex-col bg-white p-8">
                <dt className="text-sm font-semibold leading-6 text-gray-600">
                  導入企業数
                </dt>
                <dd className="order-first text-3xl font-bold tracking-tight text-brand-600">
                  500+
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 機能セクション */}
      <section id="features" className="py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              主要機能
            </h2>
            <p className="mt-6 text-lg leading-8 text-gray-600">
              AI技術とMCP統合により、カスタマーサポート業務を革新的に改善
            </p>
          </div>
          
          <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
            <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-3">
              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900">
                  <Brain className="h-5 w-5 flex-none text-brand-600" />
                  AI自動分析
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600">
                  <p className="flex-auto">
                    チケット内容を自動分析し、カテゴリ分類、感情分析、緊急度判定を実行。
                    適切な担当者への自動割り当てと回答候補の生成を行います。
                  </p>
                </dd>
              </div>

              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900">
                  <Zap className="h-5 w-5 flex-none text-brand-600" />
                  MCP統合
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600">
                  <p className="flex-auto">
                    CRM、請求システム、ナレッジベースとの統合により、
                    顧客情報の一元管理と最適なサポート体験を提供します。
                  </p>
                </dd>
              </div>

              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900">
                  <BarChart3 className="h-5 w-5 flex-none text-brand-600" />
                  分析レポート
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600">
                  <p className="flex-auto">
                    詳細な分析レポートで業務効率を可視化。
                    KPI追跡、トレンド分析、改善提案により継続的な最適化を実現します。
                  </p>
                </dd>
              </div>

              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900">
                  <Shield className="h-5 w-5 flex-none text-brand-600" />
                  セキュリティ
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600">
                  <p className="flex-auto">
                    エンタープライズレベルのセキュリティ機能。
                    役割ベースアクセス制御、データ暗号化、監査ログで安全性を確保します。
                  </p>
                </dd>
              </div>

              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900">
                  <Clock className="h-5 w-5 flex-none text-brand-600" />
                  SLA管理
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600">
                  <p className="flex-auto">
                    自動SLA監視とアラート機能により、
                    サービスレベルの維持と顧客への迅速な対応を保証します。
                  </p>
                </dd>
              </div>

              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900">
                  <Users className="h-5 w-5 flex-none text-brand-600" />
                  チームコラボレーション
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600">
                  <p className="flex-auto">
                    リアルタイムコラボレーション機能で、
                    チーム全体での効率的な問題解決とナレッジ共有を促進します。
                  </p>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* CTAセクション */}
      <section className="bg-brand-600">
        <div className="px-6 py-24 sm:px-6 sm:py-32 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              今すぐカスタマーサポートを<br />
              次のレベルへ
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-brand-200">
              AI搭載カスタマーサポートシステムで、
              顧客満足度向上と業務効率化を同時に実現しましょう。
            </p>
            <div className="mt-10 flex items-center justify-center gap-x-6">
              <button
                onClick={() => router.push('/login')}
                className="rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-brand-600 shadow-sm hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors"
              >
                無料で始める
              </button>
              <button
                onClick={() => router.push('/contact')}
                className="text-sm font-semibold leading-6 text-white hover:text-brand-200 transition-colors"
              >
                お問い合わせ <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* フッター */}
      <footer className="bg-white">
        <div className="mx-auto max-w-7xl px-6 py-12 md:flex md:items-center md:justify-between lg:px-8">
          <div className="flex justify-center space-x-6 md:order-2">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 bg-brand-500 rounded flex items-center justify-center">
                <Ticket className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm text-gray-600">
                Customer Support System
              </span>
            </div>
          </div>
          <div className="mt-8 md:order-1 md:mt-0">
            <p className="text-center text-xs leading-5 text-gray-500">
              &copy; 2024 Customer Support System. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}