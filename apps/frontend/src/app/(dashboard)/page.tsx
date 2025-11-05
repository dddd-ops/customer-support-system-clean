'use client';

// ============================================
// ダッシュボードページ
// ============================================

import { useState, useEffect } from 'react';
import { 
  Ticket, 
  Users, 
  Clock, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle2,
  Brain,
  Zap,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Search,
  Filter,
  Eye,
  MessageSquare,
  Calendar,
  User
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

import { useAuth } from '@/contexts/AuthContext';
import { dashboardAPI, aiAPI, mcpAPI } from '@/lib/api';
import { cn, formatNumber, formatPercentage, formatRelativeTime } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

// -----------------------------------------
// 型定義
// -----------------------------------------

interface DashboardStats {
  new_tickets_count: number;
  new_tickets_change: number;
  avg_resolution_time: number;
  resolution_time_change: number;
  avg_satisfaction: number;
  satisfaction_change: number;
  ai_automation_rate: number;
  automation_rate_change: number;
}

interface TicketTrend {
  date: string;
  created: number;
  resolved: number;
}

interface UrgentTicket {
  id: number;
  ticket_number: string;
  title: string;
  customer_name: string;
  created_at: string;
  sla_breach_in_minutes: number;
}

interface TicketListItem {
  id: number;
  title: string;
  status: 'open' | 'in_progress' | 'pending_customer' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  category: string;
  customer_name: string;
  customer_email: string;
  created_at: string;
  updated_at: string;
  assigned_to?: string;
  response_count: number;
}

interface TicketListQuery {
  page?: number;
  per_page?: number;
  search?: string;
  status?: string[];
  priority?: string[];
  category?: string[];
  assigned_to?: string[];
  created_from?: string;
  created_to?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

// -----------------------------------------
// ダッシュボードページコンポーネント
// -----------------------------------------

export default function DashboardPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [ticketTrends, setTicketTrends] = useState<TicketTrend[]>([]);
  const [urgentTickets, setUrgentTickets] = useState<UrgentTicket[]>([]);
  const [recentAIProcesses, setRecentAIProcesses] = useState<any[]>([]);
  const [mcpStats, setMcpStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // チケット一覧の状態管理
  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTickets, setTotalTickets] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      loadDashboardData();
      loadTickets();
    }
  }, [isAuthenticated, authLoading]);

  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      loadTickets();
    }
  }, [currentPage, searchQuery, statusFilter, priorityFilter]);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      
      // モックデータの生成（実際のAPIがない場合）
      const mockStats: DashboardStats = {
        new_tickets_count: 42,
        new_tickets_change: 0.15,
        avg_resolution_time: 185, // minutes
        resolution_time_change: -0.08,
        avg_satisfaction: 4.3,
        satisfaction_change: 0.12,
        ai_automation_rate: 0.68,
        automation_rate_change: 0.23,
      };

      const mockTicketTrends: TicketTrend[] = [
        { date: '2024-09-21', created: 23, resolved: 18 },
        { date: '2024-09-22', created: 31, resolved: 25 },
        { date: '2024-09-23', created: 28, resolved: 32 },
        { date: '2024-09-24', created: 35, resolved: 29 },
        { date: '2024-09-25', created: 41, resolved: 38 },
        { date: '2024-09-26', created: 38, resolved: 35 },
        { date: '2024-09-27', created: 42, resolved: 40 },
      ];

      const mockUrgentTickets: UrgentTicket[] = [
        {
          id: 1,
          ticket_number: 'TKT-2024-001234',
          title: 'システム全体でログインできない問題',
          customer_name: '株式会社テックソリューション',
          created_at: '2024-09-28T08:30:00Z',
          sla_breach_in_minutes: 45,
        },
        {
          id: 2,
          ticket_number: 'TKT-2024-001235',
          title: '支払い処理が完了しないエラー',
          customer_name: 'デジタルマーケティング合同会社',
          created_at: '2024-09-28T09:15:00Z',
          sla_breach_in_minutes: 20,
        },
      ];

      const mockRecentAI = [
        {
          id: 1,
          type: 'classification',
          ticket_number: 'TKT-2024-001236',
          status: 'completed',
          confidence: 0.92,
          created_at: '2024-09-28T10:15:00Z',
        },
        {
          id: 2,
          type: 'sentiment',
          ticket_number: 'TKT-2024-001237',
          status: 'completed',
          confidence: 0.87,
          created_at: '2024-09-28T10:12:00Z',
        },
      ];

      // データを設定
      setStats(mockStats);
      setTicketTrends(mockTicketTrends);
      setUrgentTickets(mockUrgentTickets);
      setRecentAIProcesses(mockRecentAI);

      // MCP統計情報の取得（モック対応）
      try {
        const mcpData = await mcpAPI.getStats();
        setMcpStats(mcpData);
      } catch (error) {
        // MCP APIが利用できない場合はモックデータを使用
        setMcpStats({
          connections: {
            crm: { status: 'connected', last_sync: '2024-09-28T10:00:00Z' },
            billing: { status: 'connected', last_sync: '2024-09-28T09:45:00Z' },
            knowledge: { status: 'disconnected', last_sync: '2024-09-28T08:30:00Z' }
          },
          metrics: {
            total_synced_customers: 1247,
            sync_success_rate: 0.94
          }
        });
      }
      
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadTickets = async () => {
    try {
      setTicketsLoading(true);
      setTicketsError(null);

      // クエリパラメータを構築
      const queryParams = new URLSearchParams();
      queryParams.append('page', currentPage.toString());
      queryParams.append('per_page', '20');
      
      if (searchQuery) {
        queryParams.append('search', searchQuery);
      }
      
      if (statusFilter.length > 0) {
        statusFilter.forEach(status => queryParams.append('status', status));
      }
      
      if (priorityFilter.length > 0) {
        priorityFilter.forEach(priority => queryParams.append('priority', priority));
      }

      // API呼び出し
      const response = await fetch(`/api/tickets?${queryParams.toString()}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('チケット一覧の取得に失敗しました');
      }

      const result = await response.json();
      
      if (result.success) {
        setTickets(result.data.tickets);
        setTotalPages(result.data.pagination.total_pages);
        setTotalTickets(result.data.pagination.total);
      } else {
        throw new Error(result.error?.message || 'チケット一覧の取得に失敗しました');
      }

    } catch (error) {
      console.error('Failed to load tickets:', error);
      setTicketsError(error instanceof Error ? error.message : 'エラーが発生しました');
      
      // エラー時はモックデータを表示
      const mockTickets: TicketListItem[] = [
        {
          id: 1,
          title: 'ログインできない問題',
          status: 'open',
          priority: 'high',
          category: 'technical',
          customer_name: '田中太郎',
          customer_email: 'tanaka@example.com',
          created_at: '2024-01-15T10:30:00Z',
          updated_at: '2024-01-15T10:30:00Z',
          response_count: 0
        },
        {
          id: 2,
          title: '請求書の確認',
          status: 'in_progress',
          priority: 'medium',
          category: 'billing',
          customer_name: '佐藤花子',
          customer_email: 'sato@example.com',
          created_at: '2024-01-15T09:15:00Z',
          updated_at: '2024-01-15T11:45:00Z',
          assigned_to: '山田太郎',
          response_count: 2
        },
        {
          id: 3,
          title: '新機能の要望',
          status: 'pending_customer',
          priority: 'low',
          category: 'feature_request',
          customer_name: '鈴木一郎',
          customer_email: 'suzuki@example.com',
          created_at: '2024-01-14T16:20:00Z',
          updated_at: '2024-01-15T08:30:00Z',
          assigned_to: '田中花子',
          response_count: 1
        }
      ];
      
      setTickets(mockTickets);
      setTotalPages(1);
      setTotalTickets(mockTickets.length);
    } finally {
      setTicketsLoading(false);
    }
  };

  // ヘルパー関数
  const getStatusLabel = (status: string) => {
    const statusMap = {
      'open': '受付済み',
      'in_progress': '対応中',
      'pending_customer': '顧客待ち',
      'resolved': '解決済み',
      'closed': '完了'
    };
    return statusMap[status as keyof typeof statusMap] || status;
  };

  const getStatusColor = (status: string) => {
    const colorMap = {
      'open': 'bg-blue-100 text-blue-800',
      'in_progress': 'bg-yellow-100 text-yellow-800',
      'pending_customer': 'bg-orange-100 text-orange-800',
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

  // 認証チェック
  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">認証が必要です</h2>
          <p className="text-gray-600">ログインしてください</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* ヘッダー */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            ダッシュボード
          </h1>
          <p className="text-gray-600 mt-1">
            ようこそ、{user?.username || 'ユーザー'}さん
          </p>
        </div>
        
        <button className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center gap-2">
          <Plus className="w-4 h-4" />
          新規チケット
        </button>
      </div>

      {/* 統計カード */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="新規チケット"
          value={stats?.new_tickets_count || 0}
          change={stats?.new_tickets_change || 0}
          icon={Ticket}
          color="blue"
        />
        <StatCard
          title="平均解決時間"
          value={`${Math.floor((stats?.avg_resolution_time || 0) / 60)}h ${(stats?.avg_resolution_time || 0) % 60}m`}
          change={stats?.resolution_time_change || 0}
          icon={Clock}
          color="amber"
          isInverted
        />
        <StatCard
          title="顧客満足度"
          value={`${(stats?.avg_satisfaction || 0).toFixed(1)}/5.0`}
          change={stats?.satisfaction_change || 0}
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="AI自動化率"
          value={formatPercentage(stats?.ai_automation_rate || 0)}
          change={stats?.automation_rate_change || 0}
          icon={Brain}
          color="violet"
        />
      </div>

      {/* チャートとAI分析 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* チケット推移グラフ */}
        <div className="lg:col-span-2 card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">チケット推移</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={ticketTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(date) => new Date(date).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' })}
                />
                <YAxis />
                <Tooltip 
                  labelFormatter={(date) => new Date(date).toLocaleDateString('ja-JP')}
                />
                <Line 
                  type="monotone" 
                  dataKey="created" 
                  stroke="#3b82f6" 
                  strokeWidth={2}
                  name="新規"
                />
                <Line 
                  type="monotone" 
                  dataKey="resolved" 
                  stroke="#10b981" 
                  strokeWidth={2}
                  name="解決"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI分析結果 */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Brain className="w-5 h-5 text-violet-500" />
            <h3 className="text-lg font-semibold text-gray-900">AI分析状況</h3>
          </div>
          <div className="space-y-4">
            {recentAIProcesses.map((process) => (
              <div key={process.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="w-2 h-2 bg-emerald-500 rounded-full mt-2"></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {process.ticket_number}
                  </p>
                  <p className="text-xs text-gray-600">
                    {process.type === 'classification' ? '分類分析' : '感情分析'}
                    • 信頼度 {formatPercentage(process.confidence)}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatRelativeTime(process.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 緊急チケットとMCP状況 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 緊急チケット */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            <h3 className="text-lg font-semibold text-gray-900">緊急チケット</h3>
          </div>
          <div className="space-y-3">
            {urgentTickets.map((ticket) => (
              <div key={ticket.id} className="border border-red-200 bg-red-50 rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {ticket.title}
                    </p>
                    <p className="text-xs text-gray-600">
                      {ticket.ticket_number} • {ticket.customer_name}
                    </p>
                    <p className="text-xs text-red-600 font-medium">
                      SLA超過: {ticket.sla_breach_in_minutes}分
                    </p>
                  </div>
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    緊急
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* MCP統合状況 */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5 text-blue-500" />
            <h3 className="text-lg font-semibold text-gray-900">外部システム連携</h3>
          </div>
          
          {mcpStats && (
            <div className="space-y-4">
              {/* 接続状況 */}
              <div className="space-y-2">
                {Object.entries(mcpStats.connections).map(([system, status]: [string, any]) => (
                  <div key={system} className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 capitalize">{system}</span>
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-2 h-2 rounded-full",
                        status.status === 'connected' ? 'bg-emerald-500' : 'bg-red-500'
                      )}></div>
                      <span className="text-xs text-gray-500">
                        {formatRelativeTime(status.last_sync)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* 統計 */}
              <div className="pt-4 border-t border-gray-200">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatNumber(mcpStats.metrics.total_synced_customers)}
                    </p>
                    <p className="text-xs text-gray-600">同期済み顧客</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatPercentage(mcpStats.metrics.sync_success_rate)}
                    </p>
                    <p className="text-xs text-gray-600">同期成功率</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* チケット一覧セクション */}
        <div className="mt-8">
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">チケット一覧</h2>
              <div className="flex items-center gap-3">
                <Button
                  onClick={() => setShowFilters(!showFilters)}
                  variant="outline"
                  size="sm"
                >
                  <Filter className="w-4 h-4 mr-2" />
                  フィルター
                </Button>
                <Button size="sm">
                  <Plus className="w-4 h-4 mr-2" />
                  新規チケット
                </Button>
              </div>
            </div>

            {/* 検索・フィルター */}
            <div className="mb-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    type="text"
                    placeholder="チケットを検索..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {showFilters && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">ステータス</label>
                    <div className="space-y-2">
                      {['open', 'in_progress', 'pending_customer', 'resolved', 'closed'].map(status => (
                        <label key={status} className="flex items-center">
                          <input
                            type="checkbox"
                            checked={statusFilter.includes(status)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setStatusFilter([...statusFilter, status]);
                              } else {
                                setStatusFilter(statusFilter.filter(s => s !== status));
                              }
                            }}
                            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-sm text-gray-700">{getStatusLabel(status)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">優先度</label>
                    <div className="space-y-2">
                      {['low', 'medium', 'high', 'urgent'].map(priority => (
                        <label key={priority} className="flex items-center">
                          <input
                            type="checkbox"
                            checked={priorityFilter.includes(priority)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setPriorityFilter([...priorityFilter, priority]);
                              } else {
                                setPriorityFilter(priorityFilter.filter(p => p !== priority));
                              }
                            }}
                            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-sm text-gray-700">{getPriorityLabel(priority)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-end">
                    <Button
                      onClick={() => {
                        setStatusFilter([]);
                        setPriorityFilter([]);
                        setSearchQuery('');
                      }}
                      variant="outline"
                      size="sm"
                    >
                      フィルターをクリア
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* チケット一覧テーブル */}
            {ticketsLoading ? (
              <div className="flex items-center justify-center py-12">
                <LoadingSpinner className="w-8 h-8" />
                <span className="ml-2 text-gray-600">チケットを読み込み中...</span>
              </div>
            ) : ticketsError ? (
              <div className="text-center py-12">
                <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
                <p className="text-red-600 mb-4">{ticketsError}</p>
                <Button onClick={loadTickets} variant="outline">
                  再試行
                </Button>
              </div>
            ) : tickets.length === 0 ? (
              <div className="text-center py-12">
                <Ticket className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">チケットが見つかりません</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        チケット
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        ステータス
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        優先度
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        顧客
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        担当者
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        作成日時
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        操作
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {tickets.map((ticket) => (
                      <tr key={ticket.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              #{ticket.id} {ticket.title}
                            </div>
                            <div className="text-sm text-gray-500">
                              {ticket.category} • {ticket.response_count}件の返信
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(ticket.status)}`}>
                            {getStatusLabel(ticket.status)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(ticket.priority)}`}>
                            {getPriorityLabel(ticket.priority)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-gray-900">{ticket.customer_name}</div>
                            <div className="text-sm text-gray-500">{ticket.customer_email}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {ticket.assigned_to || '未割り当て'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(ticket.created_at)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => window.location.href = `/dashboard/tickets/${ticket.id}`}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => window.location.href = `/dashboard/tickets/${ticket.id}#reply`}
                            >
                              <MessageSquare className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* ページネーション */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-6">
                <div className="text-sm text-gray-700">
                  {totalTickets}件中 {((currentPage - 1) * 20) + 1}-{Math.min(currentPage * 20, totalTickets)}件を表示
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => setCurrentPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    variant="outline"
                    size="sm"
                  >
                    前へ
                  </Button>
                  <span className="text-sm text-gray-700">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    onClick={() => setCurrentPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    variant="outline"
                    size="sm"
                  >
                    次へ
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------
// 統計カードコンポーネント
// -----------------------------------------

interface StatCardProps {
  title: string;
  value: string | number;
  change: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'blue' | 'amber' | 'emerald' | 'violet';
  isInverted?: boolean;
}

function StatCard({ title, value, change, icon: Icon, color, isInverted = false }: StatCardProps) {
  const colorClasses = {
    blue: 'text-blue-600 bg-blue-100',
    amber: 'text-amber-600 bg-amber-100',
    emerald: 'text-emerald-600 bg-emerald-100',
    violet: 'text-violet-600 bg-violet-100',
  };

  const changeColor = isInverted 
    ? (change < 0 ? 'text-emerald-600' : 'text-red-600')
    : (change > 0 ? 'text-emerald-600' : 'text-red-600');

  const ChangeIcon = isInverted 
    ? (change < 0 ? ArrowDownRight : ArrowUpRight)
    : (change > 0 ? ArrowUpRight : ArrowDownRight);

  return (
    <div className="card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
          <div className="flex items-center gap-1 mt-2">
            <ChangeIcon className={cn('w-4 h-4', changeColor)} />
            <span className={cn('text-sm font-medium', changeColor)}>
              {Math.abs(change * 100).toFixed(1)}%
            </span>
            <span className="text-sm text-gray-500">前週比</span>
          </div>
        </div>
        <div className={cn('p-3 rounded-xl', colorClasses[color])}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
