'use client';

// ============================================
// チケット詳細ページ
// ============================================

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Edit, 
  Save, 
  X, 
  User, 
  Clock, 
  Tag, 
  Paperclip, 
  Send,
  Brain,
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';

import { useAuth } from '@/lib/auth';
import { ticketsAPI, aiAPI } from '@/lib/api';
import { 
  cn, 
  getTicketStatusInfo, 
  getTicketPriorityInfo, 
  formatDateTime,
  formatRelativeTime,
  formatFileSize,
  getFileTypeIcon
} from '@/lib/utils';
import type { 
  Ticket, 
  TicketResponse, 
  TicketStatus, 
  TicketPriority,
  TicketAttachment,
  UpdateTicketRequest,
  CreateResponseRequest
} from '@customer-support/types';

// -----------------------------------------
// バリデーションスキーマ
// -----------------------------------------

const updateTicketSchema = z.object({
  title: z.string().min(1, 'タイトルは必須です').max(500, 'タイトルは500文字以内で入力してください'),
  status: z.enum(['open', 'in_progress', 'pending_customer', 'resolved', 'closed']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  assigned_to: z.number().nullable().optional(),
});

const responseSchema = z.object({
  content: z.string().min(1, '返信内容は必須です'),
  is_internal: z.boolean().optional(),
  is_solution: z.boolean().optional(),
});

type UpdateTicketFormData = z.infer<typeof updateTicketSchema>;
type ResponseFormData = z.infer<typeof responseSchema>;

// -----------------------------------------
// チケット詳細ページコンポーネント
// -----------------------------------------

export default function TicketDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, hasRole, hasPermission } = useAuth();
  
  const ticketId = parseInt(params.id as string);
  
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [responses, setResponses] = useState<TicketResponse[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmittingResponse, setIsSubmittingResponse] = useState(false);
  const [showAiAnalysis, setShowAiAnalysis] = useState(false);
  const [isRunningAI, setIsRunningAI] = useState(false);

  // フォーム設定
  const updateForm = useForm<UpdateTicketFormData>({
    resolver: zodResolver(updateTicketSchema),
  });

  const responseForm = useForm<ResponseFormData>({
    resolver: zodResolver(responseSchema),
    defaultValues: {
      content: '',
      is_internal: false,
      is_solution: false,
    },
  });

  useEffect(() => {
    if (ticketId) {
      loadTicketData();
    }
  }, [ticketId]);

  const loadTicketData = async () => {
    try {
      setIsLoading(true);
      
      // モックデータ（実際のAPIが利用できない場合）
      const mockTicket: Ticket = {
        id: ticketId,
        ticket_number: `TKT-2024-${String(1000 + ticketId).padStart(6, '0')}`,
        title: 'ログイン画面でエラーが発生します',
        content: `ログイン画面でユーザー名とパスワードを入力して「ログイン」ボタンをクリックすると、
「接続エラーが発生しました」というメッセージが表示され、ログインできません。

エラーが発生する手順：
1. ログイン画面にアクセス
2. 正しいユーザー名とパスワードを入力
3. 「ログイン」ボタンをクリック
4. エラーメッセージが表示される

ブラウザ: Chrome 最新版
OS: Windows 11
発生時刻: 2024-09-28 10:30頃

急ぎで対応していただけると助かります。`,
        status: 'open',
        priority: 'high',
        user_id: 1,
        assignee_id: 2,
        category_id: 1,
        created_at: '2024-09-28T10:30:00Z',
        updated_at: '2024-09-28T11:15:00Z',
        customer: {
          id: 1,
          name: '田中太郎',
          email: 'tanaka@example.com',
          company: 'サンプル株式会社',
        },
        assignee: {
          id: 2,
          name: '佐藤花子',
          email: 'sato@example.com',
        },
        response_count: 3,
        tags: ['login', 'error', 'urgent'],
        last_response_at: '2024-09-28T11:15:00Z',
        sla_due_at: '2024-09-29T10:30:00Z',
        attachments: [
          {
            id: 1,
            filename: 'error_screenshot.png',
            size: 245760,
            content_type: 'image/png',
            url: '/api/attachments/1',
            uploaded_at: '2024-09-28T10:32:00Z',
          }
        ],
      };

      const mockResponses: TicketResponse[] = [
        {
          id: 1,
          ticket_id: ticketId,
          content: 'お問い合わせありがとうございます。ログインエラーについて確認いたします。',
          content_type: 'text',
          is_internal: false,
          is_solution: false,
          user_id: 2,
          created_at: '2024-09-28T10:45:00Z',
          user: {
            id: 2,
            name: '佐藤花子',
            email: 'sato@example.com',
            role: 'agent',
          },
        },
        {
          id: 2,
          ticket_id: ticketId,
          content: 'サーバーログを確認したところ、認証サーバーの一時的な問題が原因でした。現在復旧作業中です。',
          content_type: 'text',
          is_internal: true,
          is_solution: false,
          user_id: 2,
          created_at: '2024-09-28T11:00:00Z',
          user: {
            id: 2,
            name: '佐藤花子',
            email: 'sato@example.com',
            role: 'agent',
          },
        },
        {
          id: 3,
          ticket_id: ticketId,
          content: 'ログイン問題が解決いたしました。ご確認いただけますでしょうか。',
          content_type: 'text',
          is_internal: false,
          is_solution: true,
          user_id: 2,
          created_at: '2024-09-28T11:15:00Z',
          user: {
            id: 2,
            name: '佐藤花子',
            email: 'sato@example.com',
            role: 'agent',
          },
        },
      ];

      setTicket(mockTicket);
      setResponses(mockResponses);

      // フォームにデータを設定
      updateForm.reset({
        title: mockTicket.title,
        status: mockTicket.status,
        priority: mockTicket.priority,
        assigned_to: mockTicket.assignee_id,
      });

    } catch (error) {
      console.error('Failed to load ticket:', error);
      toast.error('チケットの読み込みに失敗しました');
    } finally {
      setIsLoading(false);
    }
  };

  // チケット更新
  const handleUpdateTicket = async (data: UpdateTicketFormData) => {
    if (!ticket) return;

    try {
      const updateData: UpdateTicketRequest = {
        title: data.title,
        status: data.status,
        priority: data.priority,
        assigned_to: data.assigned_to,
      };

      // 実際のAPI呼び出し（モック対応）
      // const updatedTicket = await ticketsAPI.updateTicket(ticket.id, updateData);
      
      // モック更新
      const updatedTicket = { ...ticket, ...updateData };
      setTicket(updatedTicket);
      setIsEditing(false);
      
      toast.success('チケットを更新しました');
    } catch (error) {
      console.error('Failed to update ticket:', error);
      toast.error('チケットの更新に失敗しました');
    }
  };

  // 返信送信
  const handleSubmitResponse = async (data: ResponseFormData) => {
    if (!ticket) return;

    try {
      setIsSubmittingResponse(true);
      
      const responseData: CreateResponseRequest = {
        content: data.content,
        is_internal: data.is_internal,
        is_solution: data.is_solution,
      };

      // 実際のAPI呼び出し（モック対応）
      // const newResponse = await ticketsAPI.createResponse(ticket.id, responseData);
      
      // モック返信
      const newResponse: TicketResponse = {
        id: responses.length + 1,
        ticket_id: ticket.id,
        content: data.content,
        content_type: 'text',
        is_internal: data.is_internal || false,
        is_solution: data.is_solution || false,
        user_id: user?.id || 1,
        created_at: new Date().toISOString(),
        user: {
          id: user?.id || 1,
          name: user?.profile.first_name || user?.email || '匿名',
          email: user?.email || '',
          role: user?.role || 'agent',
        },
      };

      setResponses([...responses, newResponse]);
      responseForm.reset();
      
      toast.success('返信を送信しました');
    } catch (error) {
      console.error('Failed to submit response:', error);
      toast.error('返信の送信に失敗しました');
    } finally {
      setIsSubmittingResponse(false);
    }
  };

  // AI分析実行
  const runAIAnalysis = async () => {
    if (!ticket) return;

    try {
      setIsRunningAI(true);
      const analysis = await aiAPI.analyzeTicket(ticket.id);
      setAiAnalysis(analysis);
      setShowAiAnalysis(true);
      toast.success('AI分析が完了しました');
    } catch (error) {
      console.error('Failed to run AI analysis:', error);
      toast.error('AI分析に失敗しました');
    } finally {
      setIsRunningAI(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <p className="text-gray-500">チケットが見つかりません</p>
      </div>
    );
  }

  const statusInfo = getTicketStatusInfo(ticket.status);
  const priorityInfo = getTicketPriorityInfo(ticket.priority);

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {ticket.ticket_number}
            </h1>
            <p className="text-gray-600">{ticket.customer.name} • {ticket.customer.company}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {hasRole(['agent', 'admin']) && (
            <>
              <button
                onClick={runAIAnalysis}
                disabled={isRunningAI}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-violet-700 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100 disabled:opacity-50"
              >
                {isRunningAI ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Brain className="w-4 h-4" />
                )}
                AI分析
              </button>
              
              {hasPermission('ticket:update') && (
                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  {isEditing ? <X className="w-4 h-4" /> : <Edit className="w-4 h-4" />}
                  {isEditing ? 'キャンセル' : '編集'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* メインコンテンツ */}
        <div className="lg:col-span-2 space-y-6">
          {/* チケット詳細 */}
          <div className="card">
            {isEditing ? (
              <form onSubmit={updateForm.handleSubmit(handleUpdateTicket)} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    タイトル
                  </label>
                  <input
                    {...updateForm.register('title')}
                    className="block w-full border-gray-300 rounded-lg focus:ring-brand-500 focus:border-brand-500"
                  />
                  {updateForm.formState.errors.title && (
                    <p className="mt-1 text-sm text-red-600">
                      {updateForm.formState.errors.title.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      ステータス
                    </label>
                    <select
                      {...updateForm.register('status')}
                      className="block w-full border-gray-300 rounded-lg focus:ring-brand-500 focus:border-brand-500"
                    >
                      <option value="open">オープン</option>
                      <option value="in_progress">対応中</option>
                      <option value="pending_customer">顧客待ち</option>
                      <option value="resolved">解決済み</option>
                      <option value="closed">クローズ</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      優先度
                    </label>
                    <select
                      {...updateForm.register('priority')}
                      className="block w-full border-gray-300 rounded-lg focus:ring-brand-500 focus:border-brand-500"
                    >
                      <option value="low">低</option>
                      <option value="medium">中</option>
                      <option value="high">高</option>
                      <option value="urgent">緊急</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    キャンセル
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-600 border border-transparent rounded-lg hover:bg-brand-700"
                  >
                    <Save className="w-4 h-4" />
                    保存
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  {ticket.title}
                </h2>
                
                <div className="flex items-center gap-4">
                  <span className={cn(
                    'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border',
                    statusInfo.color
                  )}>
                    {statusInfo.label}
                  </span>
                  
                  <span className={cn(
                    'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border',
                    priorityInfo.color
                  )}>
                    {priorityInfo.label}
                  </span>

                  {ticket.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800"
                    >
                      <Tag className="w-3 h-3 mr-1" />
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="prose max-w-none">
                  <div className="whitespace-pre-wrap text-gray-700">
                    {ticket.content}
                  </div>
                </div>

                {/* 添付ファイル */}
                {ticket.attachments && ticket.attachments.length > 0 && (
                  <div className="border-t pt-4">
                    <h3 className="text-sm font-medium text-gray-900 mb-2">添付ファイル</h3>
                    <div className="space-y-2">
                      {ticket.attachments.map((attachment) => (
                        <div key={attachment.id} className="flex items-center gap-3 p-2 border border-gray-200 rounded-lg">
                          <span className="text-lg">{getFileTypeIcon(attachment.filename)}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {attachment.filename}
                            </p>
                            <p className="text-xs text-gray-500">
                              {formatFileSize(attachment.size)}
                            </p>
                          </div>
                          <a
                            href={attachment.url}
                            className="text-brand-600 hover:text-brand-900"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Eye className="w-4 h-4" />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 返信履歴 */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              返信履歴 ({responses.length})
            </h3>
            
            <div className="space-y-4">
              {responses.map((response) => (
                <div
                  key={response.id}
                  className={cn(
                    'border rounded-lg p-4',
                    response.is_internal 
                      ? 'border-amber-200 bg-amber-50' 
                      : 'border-gray-200 bg-white'
                  )}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-brand-500 rounded-full flex items-center justify-center">
                        <span className="text-xs font-medium text-white">
                          {response.user.name[0]}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {response.user.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatDateTime(response.created_at)}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {response.is_internal && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          <EyeOff className="w-3 h-3 mr-1" />
                          内部メモ
                        </span>
                      )}
                      {response.is_solution && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          解決策
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="prose max-w-none">
                    <div className="whitespace-pre-wrap text-gray-700">
                      {response.content}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 返信フォーム */}
          {hasPermission('ticket:respond') && (
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">返信</h3>
              
              <form onSubmit={responseForm.handleSubmit(handleSubmitResponse)} className="space-y-4">
                <div>
                  <textarea
                    {...responseForm.register('content')}
                    rows={6}
                    className="block w-full border-gray-300 rounded-lg focus:ring-brand-500 focus:border-brand-500"
                    placeholder="返信内容を入力してください..."
                  />
                  {responseForm.formState.errors.content && (
                    <p className="mt-1 text-sm text-red-600">
                      {responseForm.formState.errors.content.message}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center">
                      <input
                        {...responseForm.register('is_internal')}
                        type="checkbox"
                        className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">内部メモ</span>
                    </label>
                    
                    <label className="flex items-center">
                      <input
                        {...responseForm.register('is_solution')}
                        type="checkbox"
                        className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">この返信で解決</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingResponse}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-600 border border-transparent rounded-lg hover:bg-brand-700 disabled:opacity-50"
                  >
                    {isSubmittingResponse ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    送信
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* サイドバー */}
        <div className="space-y-6">
          {/* チケット情報 */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">チケット情報</h3>
            
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">作成日時</span>
                <span className="font-medium">{formatDateTime(ticket.created_at)}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">更新日時</span>
                <span className="font-medium">{formatRelativeTime(ticket.updated_at)}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">担当者</span>
                <span className="font-medium">
                  {ticket.assignee ? ticket.assignee.name : '未割り当て'}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">返信数</span>
                <span className="font-medium">{ticket.response_count}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">SLA期限</span>
                <span className="font-medium text-amber-600">
                  {formatDateTime(ticket.sla_due_at)}
                </span>
              </div>
            </div>
          </div>

          {/* AI分析結果 */}
          {aiAnalysis && showAiAnalysis && (
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">AI分析結果</h3>
                <button
                  onClick={() => setShowAiAnalysis(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              
              <div className="space-y-4 text-sm">
                <div>
                  <span className="block text-gray-600 mb-1">分類</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{aiAnalysis.classification.category}</span>
                    <span className="text-xs text-gray-500">
                      ({(aiAnalysis.classification.confidence * 100).toFixed(0)}%)
                    </span>
                  </div>
                </div>
                
                <div>
                  <span className="block text-gray-600 mb-1">感情分析</span>
                  <span className={cn(
                    'font-medium',
                    aiAnalysis.sentiment.label === 'frustrated' ? 'text-red-600' : 'text-green-600'
                  )}>
                    {aiAnalysis.sentiment.label === 'frustrated' ? '不満' : '通常'}
                  </span>
                </div>
                
                <div>
                  <span className="block text-gray-600 mb-1">緊急度</span>
                  <span className="font-medium">{aiAnalysis.urgency.level}</span>
                </div>
                
                <div>
                  <span className="block text-gray-600 mb-1">推奨回答</span>
                  <p className="text-gray-700 text-xs bg-gray-50 p-2 rounded">
                    {aiAnalysis.suggested_response}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 関連チケット */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">関連チケット</h3>
            
            <div className="space-y-3">
              <div className="text-center text-gray-500 text-sm">
                関連チケットはありません
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}