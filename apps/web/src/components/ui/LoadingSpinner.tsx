// ============================================
// ローディングスピナーコンポーネント
// ============================================

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// -----------------------------------------
// ローディングスピナープロパティ
// -----------------------------------------

export interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  text?: string;
  overlay?: boolean;
}

// -----------------------------------------
// ローディングスピナーコンポーネント
// -----------------------------------------

export function LoadingSpinner({ 
  size = 'md', 
  className,
  text,
  overlay = false
}: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };

  const content = (
    <div className={cn(
      'flex flex-col items-center justify-center',
      overlay && 'min-h-[200px]'
    )}>
      <Loader2 className={cn(
        'animate-spin text-brand-500',
        sizeClasses[size],
        className
      )} />
      {text && (
        <p className="mt-2 text-sm text-gray-600">
          {text}
        </p>
      )}
    </div>
  );

  if (overlay) {
    return (
      <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-50">
        {content}
      </div>
    );
  }

  return content;
}

// -----------------------------------------
// フルページローディング
// -----------------------------------------

export function FullPageLoader({ text = '読み込み中...' }: { text?: string }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <LoadingSpinner size="lg" text={text} />
    </div>
  );
}

// -----------------------------------------
// インラインローディング
// -----------------------------------------

export function InlineLoader({ 
  text = '読み込み中...', 
  className 
}: { 
  text?: string; 
  className?: string; 
}) {
  return (
    <div className={cn('flex items-center gap-2 text-gray-600', className)}>
      <Loader2 className="h-4 w-4 animate-spin" />
      <span className="text-sm">{text}</span>
    </div>
  );
}