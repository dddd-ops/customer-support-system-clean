'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface TicketStatus {
  id: number;
  ticket_number: string;
  title: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  created_at: string;
  updated_at: string;
  responses?: Array<{
    id: number;
    content: string;
    created_at: string;
    is_customer: boolean;
  }>;
}

export default function TicketStatusPage() {
  const [ticketNumber, setTicketNumber] = useState('');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketStatus | null>(null);

  const getStatusLabel = (status: string) => {
    const statusMap = {
      'open': '受付済み',
      'in_progress': '対応中',
      'resolved': '解決済み',
      'closed': '完了'
    };
    return statusMap[status as keyof typeof statusMap] || status;
  };

  const getStatusColor = (status: string) => {
    const colorMap = {
      'open': 'bg-blue-100 text-blue-800',
      'in_progress': 'bg-yellow-100 text-yellow-800',
      'resolved': 'bg-green-100 text-green-800',
      'closed': 'bg-gray-100 text-gray-800'
    };
    return colorMap[status as keyof typeof colorMap] || 'bg-gray-100 text-gray-800';
  };

  const getPriorityLabel = (priority: string) => {
    const priorityMap = {
      'low': '低',
      'medium': '中',
      'high': '高',
      'urgent': '緊急'
    };
    return priorityMap[priority as keyof typeof priorityMap] || priority;
  };

  const getPriorityColor = (priority: string) => {
    const colorMap = {
      'low': 'bg-gray-100 text-gray-800',
      'medium': 'bg-blue-100 text-blue-800',
      'high': 'bg-orange-100 text-orange-800',
      'urgent': 'bg-red-100 text-red-800'
    };
    return colorMap[priority as keyof typeof colorMap] || 'bg-gray-100 text-gray-800';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTicket(null);

    if (!ticketNumber.trim() || !email.trim()) {
      setError('チケット番号とメールアドレスの両方を入力してください');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`/api/tickets/status?ticket_number=${encodeURIComponent(ticketNumber)}&email=${encodeURIComponent(email)}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('チケットが見つかりません。チケット番号とメールアドレスを確認してください。');
        }
        throw new Error('チケット情報の取得に失敗しました');
      }

      const result = await response.json();
      setTicket(result.data);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            チケット状況確認
          </h1>
          <p className="text-gray-600">
            チケット番号とメールアドレスでお問い合わせの状況を確認できます
          </p>
        </div>

        {/* 検索フォーム */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <form onSubmit={handleSearch} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="ticketNumber" className="block text-sm font-medium text-gray-700 mb-2">
                  チケット番号
                </label>
                <Input
                  id="ticketNumber"
                  type="text"
                  value={ticketNumber}
                  onChange={(e) => setTicketNumber(e.target.value)}
                  placeholder="例: TKT-2024-001"
                  className="w-full"
                />
              </div>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                  メールアドレス
                </label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@company.com"
                  className="w-full"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex">
                  <svg className="w-5 h-5 text-red-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="ml-3">
                    <p className="text-sm text-red-800">{error}</p>
                  </div>
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full md:w-auto"
            >
              {isLoading ? (
                <>
                  <LoadingSpinner className="w-4 h-4 mr-2" />
                  検索中...
                </>
              ) : (
                'チケット状況を確認する'
              )}
            </Button>
          </form>
        </div>

        {/* チケット情報表示 */}
        {ticket && (
          <div className="bg-white rounded-lg shadow-lg p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">
                チケット #{ticket.ticket_number}
              </h2>
              <div className="flex space-x-3">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(ticket.status)}`}>
                  {getStatusLabel(ticket.status)}
                </span>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getPriorityColor(ticket.priority)}`}>
                  {getPriorityLabel(ticket.priority)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">件名</h3>
                <p className="text-gray-700">{ticket.title}</p>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">作成日時</h3>
                <p className="text-gray-700">{formatDate(ticket.created_at)}</p>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">最終更新日時</h3>
                <p className="text-gray-700">{formatDate(ticket.updated_at)}</p>
              </div>
            </div>

            {/* 対応履歴 */}
            {ticket.responses && ticket.responses.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">対応履歴</h3>
                <div className="space-y-4">
                  {ticket.responses.map((response, index) => (
                    <div
                      key={response.id}
                      className={`p-4 rounded-lg ${
                        response.is_customer
                          ? 'bg-blue-50 border-l-4 border-blue-400'
                          : 'bg-gray-50 border-l-4 border-gray-400'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className={`text-sm font-medium ${
                          response.is_customer ? 'text-blue-800' : 'text-gray-800'
                        }`}>
                          {response.is_customer ? 'お客様からのメッセージ' : 'サポート担当者からの返信'}
                        </span>
                        <span className="text-sm text-gray-500">
                          {formatDate(response.created_at)}
                        </span>
                      </div>
                      <p className={`text-sm ${
                        response.is_customer ? 'text-blue-700' : 'text-gray-700'
                      }`}>
                        {response.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ステータス別メッセージ */}
            <div className="mt-8 p-4 rounded-lg bg-blue-50 border border-blue-200">
              <h4 className="font-semibold text-blue-900 mb-2">現在の状況</h4>
              {ticket.status === 'open' && (
                <p className="text-blue-800">
                  お問い合わせを受け付けました。担当者が内容を確認し、順次対応いたします。
                </p>
              )}
              {ticket.status === 'in_progress' && (
                <p className="text-blue-800">
                  現在対応中です。解決までしばらくお待ちください。
                </p>
              )}
              {ticket.status === 'resolved' && (
                <p className="text-blue-800">
                  お問い合わせは解決済みです。ご不明な点がございましたら、再度お問い合わせください。
                </p>
              )}
              {ticket.status === 'closed' && (
                <p className="text-blue-800">
                  お問い合わせは完了いたしました。ご利用いただき、ありがとうございました。
                </p>
              )}
            </div>

            <div className="mt-6 text-center">
              <Button
                onClick={() => {
                  setTicket(null);
                  setTicketNumber('');
                  setEmail('');
                  setError(null);
                }}
                variant="outline"
              >
                新しい検索を行う
              </Button>
            </div>
          </div>
        )}

        {/* ヘルプ情報 */}
        <div className="mt-8 bg-white rounded-lg shadow-lg p-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">よくあるご質問</h3>
          <div className="space-y-4">
            <div>
              <h4 className="font-medium text-gray-900">チケット番号がわからない場合</h4>
              <p className="text-sm text-gray-600">
                お問い合わせ送信時に表示されたチケット番号をご確認ください。メールでもお送りしています。
              </p>
            </div>
            <div>
              <h4 className="font-medium text-gray-900">緊急の場合</h4>
              <p className="text-sm text-gray-600">
                お急ぎの場合は、お電話でもお問い合わせください。TEL: 03-1234-5678（平日 9:00-18:00）
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}




