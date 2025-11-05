// ============================================
// ルートレイアウト
// ============================================

import { Metadata } from 'next';
import { Inter } from 'next/font/google';
import '@/styles/globals.css';
import '@/lib/aws-config'; // AWS Amplify設定
import { AuthProvider } from '@/contexts/AuthContext';

// -----------------------------------------
// フォント設定
// -----------------------------------------

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

// -----------------------------------------
// メタデータ設定
// -----------------------------------------

export const metadata: Metadata = {
  title: {
    default: 'Customer Support System',
    template: '%s | Customer Support System',
  },
  description: 'AI搭載カスタマーサポートシステム - 効率的なチケット管理とAI分析で顧客満足度を向上',
  keywords: [
    'カスタマーサポート',
    'チケット管理',
    'AI分析',
    '顧客満足度',
    'ヘルプデスク',
    'サポートシステム',
  ],
  authors: [{ name: 'Customer Support System Team' }],
  creator: 'Customer Support System',
  publisher: 'Customer Support System',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    url: '/',
    title: 'Customer Support System',
    description: 'AI搭載カスタマーサポートシステム',
    siteName: 'Customer Support System',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Customer Support System',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Customer Support System',
    description: 'AI搭載カスタマーサポートシステム',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // Google Search Console の確認コード（本番環境で設定）
    google: process.env.GOOGLE_VERIFICATION,
  },
};

// -----------------------------------------
// ビューポート設定
// -----------------------------------------

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1f2937' },
  ],
};

// -----------------------------------------
// ルートレイアウトコンポーネント
// -----------------------------------------

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html 
      lang="ja" 
      className={`${inter.variable} selection-brand`}
      suppressHydrationWarning
    >
      <head>
        {/* Favicon */}
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />

        {/* Preconnect to external domains */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />

        {/* Security headers */}
        <meta httpEquiv="X-Content-Type-Options" content="nosniff" />
        <meta httpEquiv="X-Frame-Options" content="DENY" />
        <meta httpEquiv="X-XSS-Protection" content="1; mode=block" />
        <meta httpEquiv="Referrer-Policy" content="strict-origin-when-cross-origin" />
        
        {/* DNS prefetch for better performance */}
        <link rel="dns-prefetch" href="//fonts.googleapis.com" />
        <link rel="dns-prefetch" href="//fonts.gstatic.com" />
      </head>
      
      <body 
        className={`
          ${inter.className} 
          min-h-screen 
          bg-gray-50 
          text-gray-900 
          antialiased 
          selection-brand
        `}
        suppressHydrationWarning
      >
        {/* Skip to main content link (accessibility) */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 px-4 py-2 bg-brand-600 text-white rounded-md focus-ring"
        >
          メインコンテンツにスキップ
        </a>

        {/* Main content */}
        <div id="main-content" className="min-h-screen">
          <AuthProvider>
            {children}
          </AuthProvider>
        </div>

        {/* Development tools (only in development) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="fixed bottom-4 right-4 z-50">
            <div className="bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded">
              <div className="sm:hidden">XS</div>
              <div className="hidden sm:block md:hidden">SM</div>
              <div className="hidden md:block lg:hidden">MD</div>
              <div className="hidden lg:block xl:hidden">LG</div>
              <div className="hidden xl:block 2xl:hidden">XL</div>
              <div className="hidden 2xl:block">2XL</div>
            </div>
          </div>
        )}

        {/* Analytics scripts (only in production) */}
        {process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_GA_ID && (
          <>
            <script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}', {
                    page_title: document.title,
                    page_location: window.location.href,
                  });
                `,
              }}
            />
          </>
        )}

        {/* Service Worker registration (if needed) */}
        {process.env.NODE_ENV === 'production' && (
          <script
            dangerouslySetInnerHTML={{
              __html: `
                if ('serviceWorker' in navigator) {
                  window.addEventListener('load', function() {
                    navigator.serviceWorker.register('/sw.js')
                      .then(function(registration) {
                        console.log('SW registered: ', registration);
                      })
                      .catch(function(registrationError) {
                        console.log('SW registration failed: ', registrationError);
                      });
                  });
                }
              `,
            }}
          />
        )}
      </body>
    </html>
  );
}