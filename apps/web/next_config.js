/** @type {import('next').NextConfig} */
const nextConfig = {
  // App Router を使用（Next.js 13+のデフォルト）
  experimental: {
    // AppDir機能有効化（Next.js 14では標準）
    serverComponentsExternalPackages: ['@customer-support/types'],
  },

  // TypeScript設定
  typescript: {
    // 型エラーでもビルドを継続（開発時のみ）
    ignoreBuildErrors: false,
  },

  // ESLint設定
  eslint: {
    // ビルド時にESLintを実行
    ignoreDuringBuilds: false,
  },

  // 環境変数設定
  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY,
  },

  // 公開される環境変数（NEXT_PUBLIC_プレフィックス必須）
  publicRuntimeConfig: {
    // バックエンドAPI URL
    apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  },

  // 画像最適化設定
  images: {
    domains: [
      'localhost',
      'via.placeholder.com', // 開発用プレースホルダー
    ],
    formats: ['image/webp', 'image/avif'],
  },

  // セキュリティヘッダー
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },

  // API Routes設定
  async rewrites() {
    return [
      // バックエンドAPIプロキシ（開発時）
      {
        source: '/api/v1/:path*',
        destination: `${process.env.BACKEND_URL || 'http://localhost:3001'}/api/:path*`,
      },
    ];
  },

  // 本番ビルド最適化
  compress: true,
  poweredByHeader: false,

  // Webpack設定カスタマイズ
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    // カスタマイズが必要な場合
    if (dev) {
      // 開発時の設定
      config.watchOptions = {
        poll: 1000,
        aggregateTimeout: 300,
      };
    }

    return config;
  },
}

module.exports = nextConfig