'use client';

// ============================================
// チケット一覧ページ
// ============================================

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Plus, 
  Search, 
  Filter, 
  SortAsc, 
  SortDesc,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  Trash2,
  Clock,
  User,
  Tag,
  AlertCircle,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useAuth } from '@/lib/auth';
import { ticketsAPI } from '@/lib/api';
import { 
  cn, 
  getTicketStatusInfo, 
  getTicketPriorityInfo, 
  formatRelativeTime,
  formatDateTime,
  truncate,
  buildQueryString 
} from '@/lib/utils';
import type { 
  Ticket, 
  TicketStatus, 
  TicketPriority, 
  TicketListQuery 
} from '@customer-support/types';

// -----------------------------------------
// フィルター・ソート設定
// -----------------------------------------

const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'オープン' },
  { value: 'in_progress', label: '対応中' },
  { value: 'pending_customer', label: '顧客待ち' },
  { value: 'resolved', label: '解決済み' },
  { value: 'closed', label: 'クローズ' },
];

const PRIORITY_OPTIONS: { value: TicketPriority; label: string }[] = [
  { value: 'urgent', label: '緊急' },
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' },
];

const SORT_OPTIONS = [
  { value: 'created_at', label: '作成日時' },
  { value: 'updated_at', label: '更新日時' },
  { value: 'priority', label: '優先度' },
  { value: 'status', label: 'ステータス' },
];

// -----------------------------------------
// チケット一覧ページコンポーネント
// -----------------------------------------

export default function TicketsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasRole, hasPermission } = useAuth();
  
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTickets, setSelectedTickets] = useState<number[]>([]);

  // フィルター・検索状態
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority[]>([]);
  const [sortBy, setSortBy] = useState<string>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);

  const perPage = 20;

  // URLパラメータからフィルター設定を読み込み
  useEffect(() => {
    const params = Object.fromEntries(searchParams.entries());
    
    if (params.search) setSearchQuery(params.search);
    if (params.status) setStatusFilter(params.status.split(',') as TicketStatus[]);
    if (params.priority) setPriorityFilter(params.priority.split(',') as TicketPriority[]);
    if (params.sort_by) setSortBy(params.sort_by);
    if (params.sort_order) setSortOrder(params.sort_order as 'asc' | 'desc');
    if (params.page) setCurrentPage(parseInt(params.page) || 1);
  }, [searchParams]);

  // チケット一覧の取得
  useEffect(() => {
    loadTickets();
  }, [currentPage, searchQuery, statusFilter, priorityFilter, sortBy, sortOrder]);

  // URLパラメータの更新
  useEffect(() => {
    const params: Record<string, any> = {};
    
    if (searchQuery) params.search = searchQuery;
    if (statusFilter.length > 0) params.status = statusFilter.join(',');
    if (priorityFilter.length > 0) params.priority = priorityFilter.join(',');
    if (sortBy !== 'created_at') params.sort_by = sortBy;
    if (sortOrder !== 'desc') params.sort_order = sortOrder;
    if (currentPage > 1) params.page = currentPage;

    const queryString = buildQueryString(params);
    const newUrl = queryString ? `/tickets?${queryString}` : '/tickets';
    
    window.history.replaceState({}, '', newUrl);
  }, [searchQuery, statusFilter, priorityFilter, sortBy, sortOrder, currentPage]);

  const loadTickets = async () => {
    try {
      setIsLoading(true);
      
      const query: TicketListQuery = {
        page: currentPage,
        per_page: perPage,
        search: searchQuery || undefined,
        status: statusFilter.length > 0 ? statusFilter : undefined,
        priority: priorityFilter.length > 0 ? priorityFilter : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      };

      // モックデータ（実際のAPIが利用できない場合）
      const mockTickets: Ticket[] = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        ticket_number: `TKT-2024-${String(1000 + i).padStart(6, '0')}`,
        title: [
          'ログイン画面でエラーが発生します',
          '支払い処理が完了しません',
          'ダッシュボードの表示が遅い',
          'メール通知が届かない問題',
          'データエクスポート機能について',
        ][i % 5],
        content: 'チケットの詳細内容がここに表示されます。',
        status: ['open', 'in_progress', 'pending_customer', 'resolved', 'closed'][i % 5] as TicketStatus,
        priority: ['low', 'medium', 'high', 'urgent'][i % 4] as TicketPriority,
        user_id: 1,
        assignee_id: i % 3 === 0 ? 2 : null,
        category_id: 1,
        created_at: new Date(Date.now() - i * 3600000).toISOString(),
        updated_at: new Date(Date.now() - i * 1800000).toISOString(),
        customer: {
          id: 1,
          name: '田中太郎',
          email: 'tanaka@example.com',
          company: 'サンプル株式会社',
        },
        assignee: i % 3 === 0 ? {
          id: 2,
          name: '佐藤花子',
          email: 'sato@example.com',
        } : null,
        response_count: Math.floor(Math.random() * 10),
        tags: ['bug', 'urgent'].slice(0, Math.floor(Math.random() * 3)),
        last_response_at: new Date(Date.now() - i * 1800000).toISOString(),
        sla_due_at: new Date(Date.now() + (24 - i) * 3600000).toISOString(),
      }));

      // フィルタリング適用
      let filteredTickets = mockTickets;
      
      if (searchQuery) {
        filteredTickets = filteredTickets.filter(ticket =>
          ticket.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ticket.ticket_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ticket.customer.name.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }
      
      if (statusFilter.length > 0) {
        filteredTickets = filteredTickets.filter(ticket =>
          statusFilter.includes(ticket.status)
        );
      }
      
      if (priorityFilter.length > 0) {
        filteredTickets = filteredTickets.filter(ticket =>
          priorityFilter.includes(ticket.priority)
        );
      }

      setTickets(filteredTickets);
      setTotalCount(filteredTickets.length);

    } catch (error) {
      console.error('Failed to load tickets:', error);
      toast.error('チケットの読み込みに失敗しました');
    } finally {
      setIsLoading(false);
    }
  };

  // ページネーション計算
  const totalPages = Math.ceil(totalCount / perPage);
  const startIndex = (currentPage - 1) * perPage + 1;
  const endIndex = Math.min(currentPage * perPage, totalCount);

  // フィルターリセット
  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter([]);
    setPriorityFilter([]);
    setSortBy('created_at');
    setSortOrder('desc');
    setCurrentPage(1);
  };

  // ソート切り替え
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  // チケット選択
  const handleSelectTicket = (ticketId: number) => {
    setSelectedTickets(prev =>
      prev.includes(ticketId)
        ? prev.filter(id => id !== ticketId)
        : [...prev, ticketId]
    );
  };

  // 全選択切り替え
  const handleSelectAll = () => {
    setSelectedTickets(
      selectedTickets.length === tickets.length 
        ? [] 
        : tickets.map(ticket => ticket.id)
    );
  };

  // チケット詳細表示
  const viewTicket = (ticketId: number) => {
    router.push(`/tickets/${ticketId}`);
  };

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">チケット管理</h1>
          <p className="text-gray-600 mt-1">
            {totalCount}件のチケット
          </p>
        </div>
        
        {hasPermission('ticket:create') && (
          <button 
            onClick={() => router.push('/tickets/new')}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            新規チケット
          </button>
        )}
      </div>

      {/* 検索・フィルター */}
      <div className="card">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* 検索バー */}
          <div className="flex-1">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                placeholder="チケット番号、タイトル、顧客名で検索..."
              />
            </div>
          </div>

          {/* フィルターボタン */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors',
              showFilters || statusFilter.length > 0 || priorityFilter.length > 0
                ? 'bg-brand-50 border-brand-200 text-brand-700'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            )}
          >
            <Filter className="w-4 h-4" />
            フィルター
            {(statusFilter.length > 0 || priorityFilter.length > 0) && (
              <span className="bg-brand-500 text-white text-xs rounded-full px-2 py-0.5">
                {statusFilter.length + priorityFilter.length}
              </span>
            )}
          </button>
        </div>

        {/* フィルターパネル */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* ステータスフィルター */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ステータス
                </label>
                <div className="space-y-2">
                  {STATUS_OPTIONS.map((option) => (
                    <label key={option.value} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={statusFilter.includes(option.value)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setStatusFilter([...statusFilter, option.value]);
                          } else {
                            setStatusFilter(statusFilter.filter(s => s !== option.value));
                          }
                        }}
                        className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* 優先度フィルター */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  優先度
                </label>
                <div className="space-y-2">
                  {PRIORITY_OPTIONS.map((option) => (
                    <label key={option.value} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={priorityFilter.includes(option.value)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setPriorityFilter([...priorityFilter, option.value]);
                          } else {
                            setPriorityFilter(priorityFilter.filter(p => p !== option.value));
                          }
                        }}
                        className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* ソート設定 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ソート
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="block w-full border-gray-300 rounded-md focus:ring-brand-500 focus:border-brand-500"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <div className="mt-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={sortOrder === 'desc'}
                      onChange={(e) => setSortOrder(e.target.checked ? 'desc' : 'asc')}
                      className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">降順</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={resetFilters}
                className="text-sm text-gray-600 hover:text-gray-800"
              >
                フィルターをリセット
              </button>
            </div>
          </div>
        )}
      </div>

      {/* チケットテーブル */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
          </div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-12">
            <Ticket className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">条件に一致するチケットが見つかりません</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left">
                      <input
                        type="checkbox"
                        checked={selectedTickets.length === tickets.length}
                        onChange={handleSelectAll}
                        className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                      />
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      チケット
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      ステータス
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      優先度
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      顧客
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      担当者
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      更新日時
                    </th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {tickets.map((ticket) => (
                    <TicketRow
                      key={ticket.id}
                      ticket={ticket}
                      isSelected={selectedTickets.includes(ticket.id)}
                      onSelect={() => handleSelectTicket(ticket.id)}
                      onView={() => viewTicket(ticket.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* ページネーション */}
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  前へ
                </button>
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  次へ
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">{startIndex}</span>
                    {' - '}
                    <span className="font-medium">{endIndex}</span>
                    {' of '}
                    <span className="font-medium">{totalCount}</span>
                    {' 件'}
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                    <button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// -----------------------------------------
// チケット行コンポーネント
// -----------------------------------------

interface TicketRowProps {
  ticket: Ticket;
  isSelected: boolean;
  onSelect: () => void;
  onView: () => void;
}

function TicketRow({ ticket, isSelected, onSelect, onView }: TicketRowProps) {
  const { hasPermission } = useAuth();
  const statusInfo = getTicketStatusInfo(ticket.status);
  const priorityInfo = getTicketPriorityInfo(ticket.priority);

  return (
    <tr className={cn('hover:bg-gray-50', isSelected && 'bg-brand-50')}>
      <td className="px-6 py-4">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onSelect}
          className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
        />
      </td>
      
      <td className="px-6 py-4">
        <div className="flex flex-col">
          <button
            onClick={onView}
            className="text-sm font-medium text-brand-600 hover:text-brand-900 text-left"
          >
            {ticket.ticket_number}
          </button>
          <p className="text-sm text-gray-900 mt-1 max-w-xs truncate">
            {ticket.title}
          </p>
          {ticket.tags.length > 0 && (
            <div className="flex gap-1 mt-1">
              {ticket.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </td>
      
      <td className="px-6 py-4">
        <span className={cn(
          'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
          statusInfo.color
        )}>
          {statusInfo.label}
        </span>
      </td>
      
      <td className="px-6 py-4">
        <span className={cn(
          'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
          priorityInfo.color
        )}>
          {priorityInfo.label}
        </span>
      </td>
      
      <td className="px-6 py-4">
        <div className="flex flex-col">
          <p className="text-sm font-medium text-gray-900">
            {ticket.customer.name}
          </p>
          <p className="text-sm text-gray-500">
            {ticket.customer.company}
          </p>
        </div>
      </td>
      
      <td className="px-6 py-4">
        {ticket.assignee ? (
          <div className="flex items-center">
            <div className="w-6 h-6 bg-brand-500 rounded-full flex items-center justify-center">
              <span className="text-xs font-medium text-white">
                {ticket.assignee.name[0]}
              </span>
            </div>
            <span className="ml-2 text-sm text-gray-900">
              {ticket.assignee.name}
            </span>
          </div>
        ) : (
          <span className="text-sm text-gray-500">未割り当て</span>
        )}
      </td>
      
      <td className="px-6 py-4 text-sm text-gray-500">
        {formatRelativeTime(ticket.updated_at)}
      </td>
      
      <td className="px-6 py-4 text-right text-sm font-medium">
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={onView}
            className="text-brand-600 hover:text-brand-900"
            title="詳細表示"
          >
            <Eye className="w-4 h-4" />
          </button>
          
          {hasPermission('ticket:update') && (
            <button
              onClick={() => {}} // 編集機能は次の実装で
              className="text-gray-600 hover:text-gray-900"
              title="編集"
            >
              <Edit className="w-4 h-4" />
            </button>
          )}
          
          {hasPermission('ticket:delete') && (
            <button
              onClick={() => {}} // 削除機能は次の実装で
              className="text-red-600 hover:text-red-900"
              title="削除"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}