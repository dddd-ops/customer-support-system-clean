// ============================================
// チケット管理サービス - CRUD・ビジネスロジック
// ============================================

import type { 
  Ticket,
  TicketListItem,
  TicketListQuery,
  CreateTicketRequest,
  UpdateTicketRequest,
  TicketResponse,
  CreateResponseRequest,
  TicketStatus,
  TicketPriority,
  PaginationMeta,
  User
} from '@customer-support/types';
import { DatabaseService } from '../database/connection';
import { Logger } from '../utils/logger';
import { AIService } from './ai.service';
import { NotificationService } from './notification.service';

export interface TicketListResult {
  tickets: TicketListItem[];
  pagination: PaginationMeta;
  aggregations: {
    status_counts: Record<TicketStatus, number>;
    priority_counts: Record<TicketPriority, number>;
    avg_resolution_time: number;
  };
}

export class TicketsService {
  private db: DatabaseService;
  private logger: Logger;
  private aiService: AIService;
  private notificationService: NotificationService;

  constructor() {
    this.db = DatabaseService.getInstance();
    this.logger = new Logger('TicketsService');
    this.aiService = new AIService();
    this.notificationService = new NotificationService();
  }

  /**
   * チケット一覧取得
   * @param query フィルタ・ページング情報
   * @param requestUser リクエストユーザー
   * @returns チケット一覧と集計情報
   */
  async getTickets(query: TicketListQuery, requestUser: User): Promise<TicketListResult> {
    try {
      const {
        page = 1,
        per_page = 20,
        search,
        status,
        priority,
        category_id,
        assigned_to,
        created_from,
        created_to,
        include_resolved = false,
        sort_by = 'created_at',
        sort_order = 'desc'
      } = query;

      // ページング設定
      const limit = Math.min(per_page, 100); // 最大100件
      const offset = (page - 1) * limit;

      // WHERE条件構築
      const conditions: string[] = ['t.deleted_at IS NULL'];
      const params: any[] = [];
      let paramIndex = 1;

      // アクセス権限に基づくフィルタリング
      if (requestUser.role === 'customer') {
        conditions.push(`t.user_id = $${paramIndex++}`);
        params.push(requestUser.id);
      } else if (requestUser.role === 'agent') {
        conditions.push(`(t.assigned_to = $${paramIndex++} OR t.assigned_to IS NULL OR t.company_id = $${paramIndex++})`);
        params.push(requestUser.id, requestUser.company_id);
      }
      // adminは全チケットにアクセス可能

      // 解決済み除外設定
      if (!include_resolved) {
        conditions.push(`t.status NOT IN ('resolved', 'closed')`);
      }

      // 検索条件
      if (search) {
        conditions.push(`(
          to_tsvector('english', t.title || ' ' || t.content) @@ plainto_tsquery('english', $${paramIndex++})
          OR t.ticket_number ILIKE $${paramIndex++}
        )`);
        params.push(search, `%${search}%`);
      }

      // ステータスフィルタ
      if (status && status.length > 0) {
        conditions.push(`t.status = ANY($${paramIndex++})`);
        params.push(status);
      }

      // 優先度フィルタ
      if (priority && priority.length > 0) {
        conditions.push(`t.priority = ANY($${paramIndex++})`);
        params.push(priority);
      }

      // カテゴリフィルタ
      if (category_id && category_id.length > 0) {
        conditions.push(`t.category_id = ANY($${paramIndex++})`);
        params.push(category_id);
      }

      // 担当者フィルタ
      if (assigned_to && assigned_to.length > 0) {
        conditions.push(`t.assigned_to = ANY($${paramIndex++})`);
        params.push(assigned_to);
      }

      // 日付範囲フィルタ
      if (created_from) {
        conditions.push(`t.created_at >= $${paramIndex++}`);
        params.push(created_from);
      }
      if (created_to) {
        conditions.push(`t.created_at <= $${paramIndex++}`);
        params.push(created_to);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      // ソート設定
      const validSortFields = ['created_at', 'updated_at', 'priority', 'status', 'sla_due_at'];
      const sortField = validSortFields.includes(sort_by) ? sort_by : 'created_at';
      const sortDirection = sort_order === 'asc' ? 'ASC' : 'DESC';

      // メインクエリ
      const ticketsQuery = `
        SELECT 
          t.id,
          t.uuid,
          t.ticket_number,
          t.title,
          t.status,
          t.priority,
          t.category_id,
          t.user_id,
          t.assigned_to,
          t.sla_due_at,
          t.created_at,
          t.updated_at,
          -- ユーザー情報
          u.email as user_email,
          u.profile->>'first_name' as user_first_name,
          u.profile->>'last_name' as user_last_name,
          c.name as company_name,
          -- カテゴリ情報
          cat.name as category_name,
          cat.color as category_color,
          -- 担当者情報
          agent.profile->>'first_name' as agent_first_name,
          agent.profile->>'last_name' as agent_last_name,
          agent.profile->>'avatar_url' as agent_avatar_url,
          -- 統計情報
          (SELECT COUNT(*) FROM ticket_responses tr WHERE tr.ticket_id = t.id AND tr.deleted_at IS NULL) as response_count,
          (SELECT MAX(tr.created_at) FROM ticket_responses tr WHERE tr.ticket_id = t.id AND tr.deleted_at IS NULL) as last_response_at,
          -- SLA状態計算
          CASE 
            WHEN t.sla_due_at IS NULL THEN 'on_time'
            WHEN t.sla_due_at > NOW() + INTERVAL '2 hours' THEN 'on_time'
            WHEN t.sla_due_at > NOW() THEN 'at_risk'
            ELSE 'overdue'
          END as sla_status
        FROM tickets t
        LEFT JOIN users u ON t.user_id = u.id
        LEFT JOIN companies c ON u.company_id = c.id
        LEFT JOIN categories cat ON t.category_id = cat.id
        LEFT JOIN users agent ON t.assigned_to = agent.id
        ${whereClause}
        ORDER BY t.${sortField} ${sortDirection}
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;

      params.push(limit, offset);

      // カウントクエリ
      const countQuery = `
        SELECT COUNT(*) as total
        FROM tickets t
        LEFT JOIN users u ON t.user_id = u.id
        ${whereClause}
      `;

      // 集計クエリ
      const aggregationQuery = `
        SELECT
          t.status,
          t.priority,
          COUNT(*) as count,
          AVG(t.resolution_time_minutes) as avg_resolution_time
        FROM tickets t
        LEFT JOIN users u ON t.user_id = u.id
        ${whereClause}
        GROUP BY t.status, t.priority
      `;

      // クエリ実行
      const [ticketsResult, countResult, aggregationResult] = await Promise.all([
        this.db.query(ticketsQuery, params),
        this.db.query(countQuery, params.slice(0, -2)), // LIMIT/OFFSETを除く
        this.db.query(aggregationQuery, params.slice(0, -2))
      ]);

      // チケットリスト変換
      const tickets: TicketListItem[] = ticketsResult.rows.map(row => ({
        id: row.id,
        uuid: row.uuid,
        ticket_number: row.ticket_number,
        title: row.title,
        status: row.status,
        priority: row.priority,
        category: row.category_id ? {
          id: row.category_id,
          name: row.category_name,
          color: row.category_color
        } : undefined,
        user: {
          id: row.user_id,
          name: [row.user_first_name, row.user_last_name].filter(Boolean).join(' ') || 'Unknown',
          email: row.user_email,
          company_name: row.company_name
        },
        assigned_agent: row.assigned_to ? {
          id: row.assigned_to,
          name: [row.agent_first_name, row.agent_last_name].filter(Boolean).join(' ') || 'Unknown',
          avatar_url: row.agent_avatar_url
        } : undefined,
        response_count: parseInt(row.response_count),
        last_response_at: row.last_response_at,
        sla_due_at: row.sla_due_at,
        sla_status: row.sla_status,
        created_at: row.created_at,
        updated_at: row.updated_at
      }));

      // ページング情報
      const total = parseInt(countResult.rows[0].total);
      const totalPages = Math.ceil(total / limit);
      const pagination: PaginationMeta = {
        current_page: page,
        per_page: limit,
        total,
        total_pages: totalPages,
        has_next_page: page < totalPages,
        has_prev_page: page > 1
      };

      // 集計情報処理
      const statusCounts: Record<TicketStatus, number> = {
        open: 0,
        in_progress: 0,
        pending_customer: 0,
        resolved: 0,
        closed: 0
      };
      const priorityCounts: Record<TicketPriority, number> = {
        low: 0,
        medium: 0,
        high: 0,
        urgent: 0
      };

      let totalResolutionTime = 0;
      let resolvedCount = 0;

      aggregationResult.rows.forEach(row => {
        statusCounts[row.status] = parseInt(row.count);
        priorityCounts[row.priority] = parseInt(row.count);
        
        if (row.avg_resolution_time) {
          totalResolutionTime += parseFloat(row.avg_resolution_time) * parseInt(row.count);
          resolvedCount += parseInt(row.count);
        }
      });

      const aggregations = {
        status_counts: statusCounts,
        priority_counts: priorityCounts,
        avg_resolution_time: resolvedCount > 0 ? Math.round(totalResolutionTime / resolvedCount) : 0
      };

      this.logger.info('Tickets retrieved', { 
        user_id: requestUser.id,
        count: tickets.length,
        total
      });

      return { tickets, pagination, aggregations };

    } catch (error) {
      this.logger.error('Failed to get tickets', { error, user_id: requestUser.id });
      throw error;
    }
  }

  /**
   * チケット詳細取得
   * @param ticketId チケットID
   * @param requestUser リクエストユーザー
   * @returns チケット詳細情報
   */
  async getTicketById(ticketId: number, requestUser: User): Promise<Ticket | null> {
    try {
      // アクセス権限チェック
      await this.checkTicketAccess(ticketId, requestUser);

      const query = `
        SELECT 
          t.*,
          -- ユーザー情報
          u.email as user_email,
          u.profile as user_profile,
          c.name as company_name,
          -- カテゴリ情報
          cat.name as category_name,
          cat.description as category_description,
          cat.color as category_color,
          -- 担当者情報
          agent.email as agent_email,
          agent.profile as agent_profile
        FROM tickets t
        LEFT JOIN users u ON t.user_id = u.id
        LEFT JOIN companies c ON u.company_id = c.id
        LEFT JOIN categories cat ON t.category_id = cat.id
        LEFT JOIN users agent ON t.assigned_to = agent.id
        WHERE t.id = $1 AND t.deleted_at IS NULL
      `;

      const result = await this.db.query(query, [ticketId]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];

      // 返信・添付ファイル・監査ログを並行取得
      const [responses, attachments, auditLogs] = await Promise.all([
        this.getTicketResponses(ticketId),
        this.getTicketAttachments(ticketId),
        requestUser.role === 'admin' ? this.getTicketAuditLogs(ticketId) : Promise.resolve([])
      ]);

      const ticket: Ticket = {
        id: row.id,
        uuid: row.uuid,
        ticket_number: row.ticket_number,
        title: row.title,
        content: row.content,
        status: row.status,
        priority: row.priority,
        category_id: row.category_id,
        subcategory_id: row.subcategory_id,
        user_id: row.user_id,
        assigned_to: row.assigned_to,
        company_id: row.company_id,
        ai_classification: row.ai_classification || {},
        ai_confidence: row.ai_confidence,
        ai_processing_status: row.ai_processing_status,
        ai_last_processed_at: row.ai_last_processed_at,
        ai_model_version: row.ai_model_version,
        metadata: row.metadata || {},
        tags: row.tags || [],
        source: row.source,
        channel: row.channel,
        sla_due_at: row.sla_due_at,
        first_response_at: row.first_response_at,
        resolution_time_minutes: row.resolution_time_minutes,
        satisfaction_score: row.satisfaction_score,
        satisfaction_comment: row.satisfaction_comment,
        satisfaction_submitted_at: row.satisfaction_submitted_at,
        created_at: row.created_at,
        updated_at: row.updated_at,
        resolved_at: row.resolved_at,
        closed_at: row.closed_at,

        // リレーション
        user: {
          id: row.user_id,
          email: row.user_email,
          profile: row.user_profile || {}
        },
        assigned_agent: row.assigned_to ? {
          id: row.assigned_to,
          email: row.agent_email,
          profile: row.agent_profile || {}
        } : undefined,
        category: row.category_id ? {
          id: row.category_id,
          name: row.category_name,
          description: row.category_description,
          color: row.category_color
        } : undefined,
        responses,
        attachments,
        audit_logs: auditLogs
      };

      this.logger.info('Ticket retrieved', { 
        ticket_id: ticketId,
        user_id: requestUser.id 
      });

      return ticket;

    } catch (error) {
      this.logger.error('Failed to get ticket', { 
        error, 
        ticket_id: ticketId, 
        user_id: requestUser.id 
      });
      throw error;
    }
  }

  /**
   * チケット作成
   * @param createRequest チケット作成データ
   * @param requestUser 作成ユーザー
   * @returns 作成されたチケット
   */
  async createTicket(createRequest: CreateTicketRequest, requestUser: User): Promise<Ticket> {
    try {
      const {
        title,
        content,
        category_id,
        priority = 'medium',
        tags = [],
        attachments = [],
        metadata = {}
      } = createRequest;

      this.logger.info('Creating ticket', { 
        user_id: requestUser.id,
        title: title.substring(0, 50),
        category_id,
        priority
      });

      // トランザクション開始
      await this.db.query('BEGIN');

      try {
        // チケット作成
        const ticketQuery = `
          INSERT INTO tickets (
            title, content, status, priority, category_id, user_id, company_id,
            metadata, tags, source, ai_processing_status
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11
          ) RETURNING id, uuid, ticket_number, created_at
        `;

        const ticketResult = await this.db.query(ticketQuery, [
          title,
          content,
          'open',
          priority,
          category_id,
          requestUser.id,
          requestUser.company_id,
          JSON.stringify({ ...metadata, customer_tier: requestUser.subscription_plan || 'basic' }),
          tags,
          'web',
          'pending'
        ]);

        const createdTicket = ticketResult.rows[0];

        // 添付ファイル処理
        if (attachments.length > 0) {
          await this.processAttachments(createdTicket.id, attachments, requestUser.id);
        }

        // コミット
        await this.db.query('COMMIT');

        // AI分析をキューに追加（非同期）
        this.aiService.queueTicketAnalysis(createdTicket.id, {
          analysis_types: ['classification', 'sentiment', 'urgency'],
          priority: priority === 'urgent' ? 'high' : 'normal'
        }).catch(error => {
          this.logger.warn('Failed to queue AI analysis', { 
            ticket_id: createdTicket.id, 
            error 
          });
        });

        // 通知送信（非同期）
        this.notificationService.notifyTicketCreated(createdTicket.id, requestUser.id)
          .catch(error => {
            this.logger.warn('Failed to send ticket creation notification', { 
              ticket_id: createdTicket.id, 
              error 
            });
          });

        this.logger.info('Ticket created successfully', { 
          ticket_id: createdTicket.id,
          ticket_number: createdTicket.ticket_number,
          user_id: requestUser.id
        });

        // 作成されたチケットの詳細を取得して返す
        return await this.getTicketById(createdTicket.id, requestUser)!;

      } catch (error) {
        await this.db.query('ROLLBACK');
        throw error;
      }

    } catch (error) {
      this.logger.error('Failed to create ticket', { 
        error, 
        user_id: requestUser.id 
      });
      throw error;
    }
  }

  /**
   * チケット更新
   * @param ticketId チケットID
   * @param updateRequest 更新データ
   * @param requestUser 更新ユーザー
   * @returns 更新されたチケット
   */
  async updateTicket(
    ticketId: number, 
    updateRequest: UpdateTicketRequest, 
    requestUser: User
  ): Promise<Ticket> {
    try {
      // アクセス権限チェック
      await this.checkTicketAccess(ticketId, requestUser, 'update');

      const {
        title,
        content,
        status,
        priority,
        assigned_to,
        category_id,
        tags
      } = updateRequest;

      this.logger.info('Updating ticket', { 
        ticket_id: ticketId,
        user_id: requestUser.id,
        fields: Object.keys(updateRequest)
      });

      // 現在のチケット状態を取得
      const currentTicket = await this.getTicketById(ticketId, requestUser);
      if (!currentTicket) {
        throw new Error('Ticket not found');
      }

      // 更新フィールドの準備
      const updateFields: string[] = [];
      const updateValues: any[] = [];
      let paramIndex = 1;

      if (title !== undefined) {
        updateFields.push(`title = $${paramIndex++}`);
        updateValues.push(title);
      }
      if (content !== undefined) {
        updateFields.push(`content = $${paramIndex++}`);
        updateValues.push(content);
      }
      if (status !== undefined) {
        updateFields.push(`status = $${paramIndex++}`);
        updateValues.push(status);
        
        // ステータス変更に伴う特別処理
        if (status === 'resolved' && currentTicket.status !== 'resolved') {
          updateFields.push(`resolved_at = NOW()`);
          if (currentTicket.first_response_at) {
            updateFields.push(`resolution_time_minutes = EXTRACT(EPOCH FROM (NOW() - created_at)) / 60`);
          }
        }
        if (status === 'closed' && currentTicket.status !== 'closed') {
          updateFields.push(`closed_at = NOW()`);
        }
      }
      if (priority !== undefined) {
        updateFields.push(`priority = $${paramIndex++}`);
        updateValues.push(priority);
      }
      if (assigned_to !== undefined) {
        updateFields.push(`assigned_to = $${paramIndex++}`);
        updateValues.push(assigned_to);
        
        // 初回割り当ての場合
        if (!currentTicket.first_response_at && assigned_to) {
          updateFields.push(`first_response_at = NOW()`);
        }
      }
      if (category_id !== undefined) {
        updateFields.push(`category_id = $${paramIndex++}`);
        updateValues.push(category_id);
      }
      if (tags !== undefined) {
        updateFields.push(`tags = $${paramIndex++}`);
        updateValues.push(tags);
      }

      if (updateFields.length === 0) {
        throw new Error('No fields to update');
      }

      // 更新クエリ実行
      updateFields.push(`updated_at = NOW()`);
      updateValues.push(ticketId);

      const updateQuery = `
        UPDATE tickets 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex} AND deleted_at IS NULL
        RETURNING *
      `;

      await this.db.query(updateQuery, updateValues);

      // 担当者変更の通知（非同期）
      if (assigned_to !== undefined && assigned_to !== currentTicket.assigned_to) {
        this.notificationService.notifyTicketAssigned(ticketId, assigned_to, requestUser.id)
          .catch(error => {
            this.logger.warn('Failed to send assignment notification', { 
              ticket_id: ticketId, 
              error 
            });
          });
      }

      // ステータス変更の通知（非同期）
      if (status !== undefined && status !== currentTicket.status) {
        this.notificationService.notifyTicketStatusChanged(ticketId, status, requestUser.id)
          .catch(error => {
            this.logger.warn('Failed to send status change notification', { 
              ticket_id: ticketId, 
              error 
            });
          });
      }

      this.logger.info('Ticket updated successfully', { 
        ticket_id: ticketId,
        user_id: requestUser.id
      });

      // 更新されたチケットの詳細を取得して返す
      return await this.getTicketById(ticketId, requestUser)!;

    } catch (error) {
      this.logger.error('Failed to update ticket', { 
        error, 
        ticket_id: ticketId, 
        user_id: requestUser.id 
      });
      throw error;
    }
  }

  /**
   * プライベートメソッド群
   */

  private async checkTicketAccess(
    ticketId: number, 
    user: User, 
    action: 'read' | 'update' = 'read'
  ): Promise<void> {
    if (user.role === 'admin') {
      return; // 管理者は全アクセス可能
    }

    const query = `
      SELECT user_id, assigned_to, company_id 
      FROM tickets 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await this.db.query(query, [ticketId]);

    if (result.rows.length === 0) {
      throw new Error('Ticket not found');
    }

    const ticket = result.rows[0];

    if (user.role === 'customer') {
      // 顧客は自分のチケットのみアクセス可能
      if (ticket.user_id !== user.id) {
        throw new Error('Access denied');
      }
    } else if (user.role === 'agent') {
      // エージェントは担当チケットまたは同じ企業のチケットにアクセス可能
      if (ticket.assigned_to !== user.id && ticket.company_id !== user.company_id) {
        throw new Error('Access denied');
      }
    }
  }

  private async getTicketResponses(ticketId: number): Promise<TicketResponse[]> {
    const query = `
      SELECT 
        tr.*,
        u.email as created_by_email,
        u.profile as created_by_profile
      FROM ticket_responses tr
      LEFT JOIN users u ON tr.created_by = u.id
      WHERE tr.ticket_id = $1 AND tr.deleted_at IS NULL
      ORDER BY tr.created_at ASC
    `;

    const result = await this.db.query(query, [ticketId]);
    
    return result.rows.map(row => ({
      id: row.id,
      uuid: row.uuid,
      ticket_id: row.ticket_id,
      parent_id: row.parent_id,
      content: row.content,
      content_type: row.content_type,
      type: row.type,
      ai_model: row.ai_model,
      ai_confidence: row.ai_confidence,
      ai_prompt_tokens: row.ai_prompt_tokens,
      ai_completion_tokens: row.ai_completion_tokens,
      ai_processing_time_ms: row.ai_processing_time_ms,
      quality_score: row.quality_score,
      ai_sources: row.ai_sources || { knowledge_articles: [], similar_tickets: [] },
      created_by: row.created_by,
      created_by_type: row.created_by_type,
      is_internal: row.is_internal,
      is_solution: row.is_solution,
      metadata: row.metadata || {},
      created_at: row.created_at,
      updated_at: row.updated_at,
      created_by_user: row.created_by ? {
        id: row.created_by,
        email: row.created_by_email,
        profile: row.created_by_profile || {}
      } : undefined
    }));
  }

  private async getTicketAttachments(ticketId: number): Promise<any[]> {
    const query = `
      SELECT * FROM ticket_attachments 
      WHERE ticket_id = $1 
      ORDER BY created_at ASC
    `;
    const result = await this.db.query(query, [ticketId]);
    return result.rows;
  }

  private async getTicketAuditLogs(ticketId: number): Promise<any[]> {
    const query = `
      SELECT 
        tal.*,
        u.email as user_email,
        u.profile as user_profile
      FROM ticket_audit_logs tal
      LEFT JOIN users u ON tal.user_id = u.id
      WHERE tal.ticket_id = $1
      ORDER BY tal.created_at DESC
      LIMIT 50
    `;
    const result = await this.db.query(query, [ticketId]);
    return result.rows;
  }

  private async processAttachments(ticketId: number, attachments: any[], userId: number): Promise<void> {
    // 添付ファイル処理の実装
    // 実際にはファイルアップロード、ウイルススキャン等が必要
    for (const attachment of attachments) {
      const query = `
        INSERT INTO ticket_attachments (
          ticket_id, filename, original_filename, file_path,
          file_size_bytes, mime_type, uploaded_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `;
      
      await this.db.query(query, [
        ticketId,
        attachment.filename,
        attachment.filename,
        `/uploads/${ticketId}/${attachment.filename}`, // 実際のパス
        attachment.size,
        attachment.content_type,
        userId
      ]);
    }
  }
}