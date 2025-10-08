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
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

import { useAuth } from '@/lib/auth';
import { dashboardAPI, aiAPI, mcpAPI } from '@/lib/api';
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
  customer_name: string;
  created_at: string;
  sla_breach_in_minutes: number;
}

// -----------------------------------------
// ダッシュボードページコンポーネント
// -----------------------------------------

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [ticketTrends, setTicketTrends] = useState<TicketTrend[]>([]);
  const [urgentTickets, setUrgentTickets] = useState<UrgentTicket[]>([]);
  const [recentAIProcesses, setRecentAIProcesses] = useState<any[]>([]);
  const [mcpStats, setMcpStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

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
      const mcpData = await mcpAPI.getStats();
      setMcpStats(mcpData);
      
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-500"></div>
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
            ようこそ、{user?.profile.first_name || user?.email}さん
          </p>
        </div>
        
        {hasRole(['agent', 'admin']) && (
          <button className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" />
            新規チケット
          </button>
        )}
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