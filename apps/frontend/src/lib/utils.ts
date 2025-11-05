// ============================================
// 共通ユーティリティ関数
// ============================================

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatDistanceToNow, format, parseISO } from 'date-fns';
import { ja } from 'date-fns/locale';
import type { TicketStatus, TicketPriority, UserRole } from '@customer-support/types';

// -----------------------------------------
// CSS クラス結合ユーティリティ
// -----------------------------------------

/**
 * Tailwind CSS クラスをマージ（重複クラスを適切に処理）
 * clsx + tailwind-merge の組み合わせ
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// -----------------------------------------
// 日付・時刻ユーティリティ
// -----------------------------------------

/**
 * 相対時刻表示（例: "2時間前"）
 */
export function formatRelativeTime(date: string | Date): string {
  const targetDate = typeof date === 'string' ? parseISO(date) : date;
  return formatDistanceToNow(targetDate, { 
    addSuffix: true,
    locale: ja,
  });
}

/**
 * 日付フォーマット
 */
export function formatDate(date: string | Date, formatStr: string = 'yyyy/MM/dd'): string {
  const targetDate = typeof date === 'string' ? parseISO(date) : date;
  return format(targetDate, formatStr, { locale: ja });
}

/**
 * 日時フォーマット
 */
export function formatDateTime(date: string | Date): string {
  return formatDate(date, 'yyyy/MM/dd HH:mm');
}

/**
 * 今日かどうかの判定
 */
export function isToday(date: string | Date): boolean {
  const targetDate = typeof date === 'string' ? parseISO(date) : date;
  const today = new Date();
  return format(targetDate, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd');
}

/**
 * 数値をフォーマット（例: 1000 → "1,000"）
 */
export function formatNumber(num: number): string {
  return new Intl.NumberFormat('ja-JP').format(num);
}

/**
 * パーセンテージをフォーマット（例: 0.68 → "68%"）
 */
export function formatPercentage(num: number): string {
  return `${Math.round(num * 100)}%`;
}

// -----------------------------------------
// ステータス・優先度表示ユーティリティ
// -----------------------------------------

/**
 * チケットステータスの表示名とスタイル
 */
export function getTicketStatusInfo(status: TicketStatus) {
  const statusMap = {
    open: {
      label: 'オープン',
      color: 'text-red-700 bg-red-50 border-red-200',
      badgeColor: 'bg-red-500',
    },
    in_progress: {
      label: '対応中',
      color: 'text-amber-700 bg-amber-50 border-amber-200',
      badgeColor: 'bg-amber-500',
    },
    pending_customer: {
      label: '顧客待ち',
      color: 'text-violet-700 bg-violet-50 border-violet-200',
      badgeColor: 'bg-violet-500',
    },
    resolved: {
      label: '解決済み',
      color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      badgeColor: 'bg-emerald-500',
    },
    closed: {
      label: 'クローズ',
      color: 'text-gray-700 bg-gray-50 border-gray-200',
      badgeColor: 'bg-gray-500',
    },
  };

  return statusMap[status] || statusMap.open;
}

/**
 * 優先度の表示名とスタイル
 */
export function getTicketPriorityInfo(priority: TicketPriority) {
  const priorityMap = {
    low: {
      label: '低',
      color: 'text-gray-700 bg-gray-50 border-gray-200',
      badgeColor: 'bg-gray-500',
      order: 1,
    },
    medium: {
      label: '中',
      color: 'text-amber-700 bg-amber-50 border-amber-200',
      badgeColor: 'bg-amber-500',
      order: 2,
    },
    high: {
      label: '高',
      color: 'text-red-700 bg-red-50 border-red-200',
      badgeColor: 'bg-red-500',
      order: 3,
    },
    urgent: {
      label: '緊急',
      color: 'text-red-800 bg-red-100 border-red-300',
      badgeColor: 'bg-red-600',
      order: 4,
    },
  };

  return priorityMap[priority] || priorityMap.medium;
}

/**
 * ユーザーロールの表示名
 */
export function getUserRoleLabel(role: UserRole): string {
  const roleMap = {
    customer: '顧客',
    agent: 'エージェント',
    admin: '管理者',
  };

  return roleMap[role] || role;
}

// -----------------------------------------
// 文字列操作ユーティリティ
// -----------------------------------------

/**
 * 文字列の切り詰め
 */
export function truncate(text: string, maxLength: number = 100): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

/**
 * HTMLタグの除去
 */
export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

/**
 * 検索キーワードのハイライト
 */
export function highlightText(text: string, query: string): string {
  if (!query.trim()) return text;
  
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return text.replace(regex, '<mark class="bg-yellow-200">$1</mark>');
}

// -----------------------------------------
// 数値・統計ユーティリティ
// -----------------------------------------

// formatNumber と formatPercentage は上記で既に定義済み

/**
 * 変化率の計算とフォーマット
 */
export function formatChange(current: number, previous: number): {
  value: number;
  percentage: string;
  isPositive: boolean;
  isNegative: boolean;
} {
  const change = current - previous;
  const percentage = previous === 0 ? 0 : (change / previous) * 100;
  
  return {
    value: change,
    percentage: `${percentage > 0 ? '+' : ''}${percentage.toFixed(1)}%`,
    isPositive: change > 0,
    isNegative: change < 0,
  };
}

// -----------------------------------------
// ファイル操作ユーティリティ
// -----------------------------------------

/**
 * ファイルサイズのフォーマット
 */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * ファイル拡張子の取得
 */
export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || '';
}

/**
 * ファイルタイプアイコンの取得
 */
export function getFileTypeIcon(filename: string): string {
  const extension = getFileExtension(filename);
  
  const iconMap: Record<string, string> = {
    pdf: '📄',
    doc: '📝',
    docx: '📝',
    xls: '📊',
    xlsx: '📊',
    ppt: '📊',
    pptx: '📊',
    txt: '📄',
    jpg: '🖼️',
    jpeg: '🖼️',
    png: '🖼️',
    gif: '🖼️',
    zip: '🗜️',
    rar: '🗜️',
  };

  return iconMap[extension] || '📁';
}

// -----------------------------------------
// URL・ルーティングユーティリティ
// -----------------------------------------

/**
 * クエリパラメータのオブジェクト化
 */
export function parseQueryParams(search: string): Record<string, string> {
  const params = new URLSearchParams(search);
  const result: Record<string, string> = {};
  
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  
  return result;
}

/**
 * オブジェクトからクエリ文字列を生成
 */
export function buildQueryString(params: Record<string, any>): string {
  const searchParams = new URLSearchParams();
  
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      if (Array.isArray(value)) {
        value.forEach(v => searchParams.append(key, String(v)));
      } else {
        searchParams.set(key, String(value));
      }
    }
  });
  
  return searchParams.toString();
}

// -----------------------------------------
// バリデーションユーティリティ
// -----------------------------------------

/**
 * メールアドレスの簡易バリデーション
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * パスワード強度チェック
 */
export function checkPasswordStrength(password: string): {
  score: number;
  feedback: string[];
} {
  const feedback: string[] = [];
  let score = 0;

  if (password.length >= 8) score += 1;
  else feedback.push('8文字以上にしてください');

  if (/[a-z]/.test(password)) score += 1;
  else feedback.push('小文字を含めてください');

  if (/[A-Z]/.test(password)) score += 1;
  else feedback.push('大文字を含めてください');

  if (/\d/.test(password)) score += 1;
  else feedback.push('数字を含めてください');

  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score += 1;
  else feedback.push('記号を含めてください');

  return { score, feedback };
}

// -----------------------------------------
// エラーハンドリングユーティリティ
// -----------------------------------------

/**
 * エラーメッセージの正規化
 */
export function normalizeErrorMessage(error: any): string {
  if (typeof error === 'string') return error;
  if (error?.message) return error.message;
  if (error?.response?.data?.message) return error.response.data.message;
  return 'エラーが発生しました';
}

/**
 * 開発環境でのデバッグログ
 */
export function debugLog(message: string, data?: any): void {
  if (process.env.NODE_ENV === 'development') {
    console.log(`[DEBUG] ${message}`, data);
  }
}

// -----------------------------------------
// キーボードショートカット
// -----------------------------------------

/**
 * キーボードイベントのチェック
 */
export function isKeyboardEvent(
  event: KeyboardEvent,
  key: string,
  modifiers?: { ctrl?: boolean; shift?: boolean; alt?: boolean; meta?: boolean }
): boolean {
  if (event.key !== key) return false;
  
  if (modifiers?.ctrl && !event.ctrlKey) return false;
  if (modifiers?.shift && !event.shiftKey) return false;
  if (modifiers?.alt && !event.altKey) return false;
  if (modifiers?.meta && !event.metaKey) return false;
  
  return true;
}