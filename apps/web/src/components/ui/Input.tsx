// ============================================
// インプットコンポーネント
// ============================================

import React from 'react';
import { cn } from '@/lib/utils';

// -----------------------------------------
// インプットコンポーネントプロパティ
// -----------------------------------------

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onRightIconClick?: () => void;
}

// -----------------------------------------
// インプットコンポーネント
// -----------------------------------------

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ 
    className, 
    type = 'text',
    label,
    helperText,
    error,
    leftIcon,
    rightIcon,
    onRightIconClick,
    id,
    ...props 
  }, ref) => {
    const inputId = id || `input-${Math.random().toString(36).substring(2, 9)}`;
    const hasError = Boolean(error);

    return (
      <div className="w-full">
        {/* ラベル */}
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            {label}
            {props.required && (
              <span className="text-red-500 ml-1">*</span>
            )}
          </label>
        )}

        {/* インプット */}
        <div className="relative">
          {/* 左アイコン */}
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <div className="h-5 w-5 text-gray-400">
                {leftIcon}
              </div>
            </div>
          )}

          {/* インプットフィールド */}
          <input
            type={type}
            id={inputId}
            className={cn(
              'block w-full border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors',
              leftIcon ? 'pl-10' : 'pl-3',
              rightIcon ? 'pr-10' : 'pr-3',
              'py-2',
              hasError && 'border-red-300 focus:ring-red-500 focus:border-red-500',
              props.disabled && 'bg-gray-50 text-gray-500 cursor-not-allowed',
              className
            )}
            ref={ref}
            {...props}
          />

          {/* 右アイコン */}
          {rightIcon && (
            <div 
              className={cn(
                'absolute inset-y-0 right-0 pr-3 flex items-center',
                onRightIconClick ? 'cursor-pointer' : 'pointer-events-none'
              )}
              onClick={onRightIconClick}
            >
              <div className={cn(
                'h-5 w-5',
                onRightIconClick ? 'text-gray-400 hover:text-gray-600' : 'text-gray-400'
              )}>
                {rightIcon}
              </div>
            </div>
          )}
        </div>

        {/* エラーメッセージ */}
        {error && (
          <p className="mt-1 text-sm text-red-600">
            {error}
          </p>
        )}

        {/* ヘルパーテキスト */}
        {helperText && !error && (
          <p className="mt-1 text-sm text-gray-500">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export { Input };