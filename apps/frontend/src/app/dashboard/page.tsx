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
  Plus
} from 'lucide-react';

import { useAuth } from '@/contexts/AuthContext';
import { cn, formatNumber, formatPercentage, formatRelativeTime } from '@/lib/utils';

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
  priority: 'urgent' | 'high' | 'medium' | 'low';
  customer: string;
  created_at: string;
}

// -----------------------------------------
// ダッシュボードページコンポーネント
// -----------------------------------------

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [ticketTrends, setTicketTrends] = useState<TicketTrend[]>([]);
  const [urgentTickets, setUrgentTickets] = useState<UrgentTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 認証チェック
  useEffect(() => {
    if (!isAuthenticated) {
      window.location.href = '/login';
    }
  }, [isAuthenticated]);

  // ダッシュボードデータの読み込み
  useEffect(() => {
    if (isAuthenticated) {
      loadDashboardData();
    }
  }, [isAuthenticated]);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      
      // モックデータ（実際のAPIが利用できない場合）
      const mockStats: DashboardStats = {
        new_tickets_count: 24,
        new_tickets_change: 12.5,
        avg_resolution_time: 2.4,
        resolution_time_change: -8.2,
        avg_satisfaction: 4.6,
        satisfaction_change: 5.1,
        ai_automation_rate: 68.3,
        automation_rate_change: 15.7,
      };

      const mockTrends: TicketTrend[] = [
        { date: '2024-01-01', created: 12, resolved: 8 },
        { date: '2024-01-02', created: 18, resolved: 15 },
        { date: '2024-01-03', created: 15, resolved: 12 },
        { date: '2024-01-04', created: 22, resolved: 18 },
        { date: '2024-01-05', created: 19, resolved: 16 },
        { date: '2024-01-06', created: 25, resolved: 20 },
        { date: '2024-01-07', created: 21, resolved: 19 },
      ];

      const mockUrgentTickets: UrgentTicket[] = [
        {
          id: 1,
          ticket_number: 'TKT-2024-000001',
          title: 'システム全体が停止しています',
          priority: 'urgent',
          customer: '田中太郎',
          created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        },
        {
          id: 2,
          ticket_number: 'TKT-2024-000002',
          title: '支払い処理でエラーが発生',
          priority: 'high',
          customer: '佐藤花子',
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        },
        {
          id: 3,
          ticket_number: 'TKT-2024-000003',
          title: 'ログインできない問題',
          priority: 'high',
          customer: '鈴木一郎',
          created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
        },
      ];

      setStats(mockStats);
      setTicketTrends(mockTrends);
      setUrgentTickets(mockUrgentTickets);

    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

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
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ダッシュボード</h1>
          <p className="text-gray-600 mt-1">
            おかえりなさい、{user?.name || 'ユーザー'}さん
          </p>
        </div>
        
        <button className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center gap-2">
          <Plus className="w-4 h-4" />
          新規チケット
        </button>
      </div>

      {/* 統計カード */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="新規チケット"
            value={stats.new_tickets_count}
            change={stats.new_tickets_change}
            icon={Ticket}
            color="blue"
          />
          <StatCard
            title="平均解決時間"
            value={`${stats.avg_resolution_time}時間`}
            change={stats.resolution_time_change}
            icon={Clock}
            color="green"
          />
          <StatCard
            title="顧客満足度"
            value={`${stats.avg_satisfaction}/5.0`}
            change={stats.satisfaction_change}
            icon={CheckCircle2}
            color="purple"
          />
          <StatCard
            title="AI自動化率"
            value={`${stats.ai_automation_rate}%`}
            change={stats.automation_rate_change}
            icon={Brain}
            color="orange"
          />
        </div>
      )}

      {/* グラフと緊急チケット */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* チケットトレンドグラフ */}
        <div className="lg:col-span-2 bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">チケットトレンド</h3>
          <div className="h-64">
            <div className="flex items-center justify-center h-full text-gray-500">
              グラフ表示エリア（Chart.js等の実装が必要）
            </div>
          </div>
        </div>

        {/* 緊急チケット */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">緊急チケット</h3>
          <div className="space-y-3">
            {urgentTickets.map((ticket) => (
              <UrgentTicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        </div>
      </div>

      {/* AI分析セクション */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">AI分析</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <Brain className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <p className="text-sm text-gray-600">自動分類</p>
            <p className="text-2xl font-bold text-blue-600">92%</p>
          </div>
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <Zap className="w-8 h-8 text-green-600 mx-auto mb-2" />
            <p className="text-sm text-gray-600">自動回答</p>
            <p className="text-2xl font-bold text-green-600">78%</p>
          </div>
          <div className="text-center p-4 bg-purple-50 rounded-lg">
            <Activity className="w-8 h-8 text-purple-600 mx-auto mb-2" />
            <p className="text-sm text-gray-600">予測分析</p>
            <p className="text-2xl font-bold text-purple-600">85%</p>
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
  color: 'blue' | 'green' | 'purple' | 'orange';
}

function StatCard({ title, value, change, icon: Icon, color }: StatCardProps) {
  const colorClasses = {
    blue: 'text-blue-600 bg-blue-50',
    green: 'text-green-600 bg-green-50',
    purple: 'text-purple-600 bg-purple-50',
    orange: 'text-orange-600 bg-orange-50',
  };

  const isPositive = change > 0;
  const isNegative = change < 0;

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={cn('p-3 rounded-full', colorClasses[color])}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
      <div className="mt-4 flex items-center">
        {isPositive && <ArrowUpRight className="w-4 h-4 text-green-500" />}
        {isNegative && <ArrowDownRight className="w-4 h-4 text-red-500" />}
        <span className={cn(
          'text-sm font-medium ml-1',
          isPositive ? 'text-green-600' : isNegative ? 'text-red-600' : 'text-gray-600'
        )}>
          {isPositive ? '+' : ''}{change}%
        </span>
        <span className="text-sm text-gray-500 ml-1">前月比</span>
      </div>
    </div>
  );
}

// -----------------------------------------
// 緊急チケットカードコンポーネント
// -----------------------------------------

interface UrgentTicketCardProps {
  ticket: UrgentTicket;
}

function UrgentTicketCard({ ticket }: UrgentTicketCardProps) {
  const priorityColors = {
    urgent: 'bg-red-100 text-red-800 border-red-200',
    high: 'bg-orange-100 text-orange-800 border-orange-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    low: 'bg-green-100 text-green-800 border-green-200',
  };

  const priorityLabels = {
    urgent: '緊急',
    high: '高',
    medium: '中',
    low: '低',
  };

  return (
    <div className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-900">{ticket.ticket_number}</p>
          <p className="text-sm text-gray-600 mt-1 line-clamp-2">{ticket.title}</p>
          <p className="text-xs text-gray-500 mt-1">{ticket.customer}</p>
        </div>
        <span className={cn(
          'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border',
          priorityColors[ticket.priority]
        )}>
          {priorityLabels[ticket.priority]}
        </span>
      </div>
      <p className="text-xs text-gray-500 mt-2">
        {formatRelativeTime(ticket.created_at)}
      </p>
    </div>
  );
}


