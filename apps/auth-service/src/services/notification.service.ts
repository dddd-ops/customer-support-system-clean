// ============================================
// Notification Service
// 通知管理サービス
// ============================================

import { Logger } from '../utils/logger';
import { RedisService } from './redis.service';

const logger = new Logger('NotificationService');

/**
 * 通知タイプ
 */
export enum NotificationType {
  TICKET_CREATED = 'ticket_created',
  TICKET_UPDATED = 'ticket_updated',
  TICKET_ASSIGNED = 'ticket_assigned',
  TICKET_RESOLVED = 'ticket_resolved',
  RESPONSE_ADDED = 'response_added',
  AI_ANALYSIS_COMPLETE = 'ai_analysis_complete',
  SYSTEM_ALERT = 'system_alert'
}

/**
 * 通知優先度
 */
export enum NotificationPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent'
}

/**
 * 通知チャンネル
 */
export enum NotificationChannel {
  EMAIL = 'email',
  IN_APP = 'in_app',
  SMS = 'sms',
  WEBHOOK = 'webhook'
}

/**
 * 通知データインターフェース
 */
export interface NotificationData {
  id: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  data?: any;
  recipient_id: number;
  recipient_email?: string;
  channels: NotificationChannel[];
  scheduled_at?: Date;
  created_at: Date;
  sent_at?: Date;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  retry_count: number;
  error_message?: string;
}

/**
 * 通知テンプレート
 */
export interface NotificationTemplate {
  type: NotificationType;
  subject: string;
  template: string;
  channels: NotificationChannel[];
}

/**
 * Notification Service Class
 */
export class NotificationService {
  private static instance: NotificationService;
  private redis: RedisService;
  private templates: Map<NotificationType, NotificationTemplate>;

  private constructor() {
    this.redis = RedisService.getInstance();
    this.templates = new Map();
    this.initializeTemplates();
  }

  /**
   * シングルトンインスタンス取得
   */
  public static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * 通知テンプレート初期化
   */
  private initializeTemplates(): void {
    this.templates.set(NotificationType.TICKET_CREATED, {
      type: NotificationType.TICKET_CREATED,
      subject: '新しいチケットが作成されました',
      template: 'チケット #[{{ticket_id}}] {{ticket_title}} が作成されました。',
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP]
    });

    this.templates.set(NotificationType.TICKET_UPDATED, {
      type: NotificationType.TICKET_UPDATED,
      subject: 'チケットが更新されました',
      template: 'チケット #[{{ticket_id}}] {{ticket_title}} が更新されました。',
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP]
    });

    this.templates.set(NotificationType.TICKET_ASSIGNED, {
      type: NotificationType.TICKET_ASSIGNED,
      subject: 'チケットが割り当てられました',
      template: 'チケット #[{{ticket_id}}] {{ticket_title}} があなたに割り当てられました。',
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP]
    });

    this.templates.set(NotificationType.TICKET_RESOLVED, {
      type: NotificationType.TICKET_RESOLVED,
      subject: 'チケットが解決されました',
      template: 'チケット #[{{ticket_id}}] {{ticket_title}} が解決されました。',
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP]
    });

    this.templates.set(NotificationType.RESPONSE_ADDED, {
      type: NotificationType.RESPONSE_ADDED,
      subject: '新しい返信が追加されました',
      template: 'チケット #[{{ticket_id}}] に新しい返信が追加されました。',
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP]
    });

    this.templates.set(NotificationType.AI_ANALYSIS_COMPLETE, {
      type: NotificationType.AI_ANALYSIS_COMPLETE,
      subject: 'AI分析が完了しました',
      template: 'チケット #[{{ticket_id}}] のAI分析が完了しました。',
      channels: [NotificationChannel.IN_APP]
    });

    this.templates.set(NotificationType.SYSTEM_ALERT, {
      type: NotificationType.SYSTEM_ALERT,
      subject: 'システムアラート',
      template: '{{message}}',
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP]
    });
  }

  /**
   * 通知送信
   * @param type 通知タイプ
   * @param recipientId 受信者ID
   * @param data 通知データ
   * @param priority 優先度
   * @param channels 送信チャンネル
   */
  async sendNotification(
    type: NotificationType,
    recipientId: number,
    data: any,
    priority: NotificationPriority = NotificationPriority.MEDIUM,
    channels?: NotificationChannel[]
  ): Promise<string> {
    try {
      const template = this.templates.get(type);
      if (!template) {
        throw new Error(`Template not found for type: ${type}`);
      }

      const notificationId = this.generateNotificationId();
      const recipientEmail = await this.getUserEmail(recipientId);

      const notification: NotificationData = {
        id: notificationId,
        type,
        priority,
        title: this.renderTemplate(template.subject, data),
        message: this.renderTemplate(template.template, data),
        data,
        recipient_id: recipientId,
        recipient_email: recipientEmail,
        channels: channels || template.channels,
        created_at: new Date(),
        status: 'pending',
        retry_count: 0
      };

      // 通知をキューに追加
      await this.queueNotification(notification);

      logger.info('Notification queued', {
        notification_id: notificationId,
        type,
        recipient_id: recipientId
      });

      return notificationId;

    } catch (error) {
      logger.error('Send notification error', error);
      throw error;
    }
  }

  /**
   * 通知キューに追加
   * @param notification 通知データ
   */
  private async queueNotification(notification: NotificationData): Promise<void> {
    try {
      const queueKey = `notification_queue:${notification.priority}`;
      await this.redis.rpush(queueKey, notification);
      
      // 高優先度通知の場合は即座に処理
      if (notification.priority === NotificationPriority.URGENT) {
        await this.processNotificationQueue(notification.priority);
      }
    } catch (error) {
      logger.error('Queue notification error', error);
      throw error;
    }
  }

  /**
   * 通知キューを処理
   * @param priority 優先度
   */
  async processNotificationQueue(priority?: NotificationPriority): Promise<void> {
    try {
      const priorities = priority ? [priority] : Object.values(NotificationPriority);
      
      for (const p of priorities) {
        const queueKey = `notification_queue:${p}`;
        
        while (true) {
          const notification = await this.redis.lrange(queueKey, 0, 0);
          if (!notification || notification.length === 0) break;
          
          const notif = notification[0] as NotificationData;
          await this.sendNotificationToChannels(notif);
          
          // 処理済み通知をキューから削除
          await this.redis.lrange(queueKey, 1, -1);
        }
      }
    } catch (error) {
      logger.error('Process notification queue error', error);
      throw error;
    }
  }

  /**
   * 各チャンネルに通知送信
   * @param notification 通知データ
   */
  private async sendNotificationToChannels(notification: NotificationData): Promise<void> {
    try {
      for (const channel of notification.channels) {
        try {
          switch (channel) {
            case NotificationChannel.EMAIL:
              await this.sendEmailNotification(notification);
              break;
            case NotificationChannel.IN_APP:
              await this.sendInAppNotification(notification);
              break;
            case NotificationChannel.SMS:
              await this.sendSMSNotification(notification);
              break;
            case NotificationChannel.WEBHOOK:
              await this.sendWebhookNotification(notification);
              break;
          }
        } catch (channelError) {
          logger.error(`Send notification to channel error: ${channel}`, channelError);
          // チャンネル別エラーは記録するが、全体の処理は継続
        }
      }

      // 通知ステータスを更新
      notification.status = 'sent';
      notification.sent_at = new Date();
      await this.updateNotificationStatus(notification);

    } catch (error) {
      logger.error('Send notification to channels error', error);
      
      // エラー時はリトライカウントを増加
      notification.retry_count++;
      notification.status = 'failed';
      notification.error_message = error instanceof Error ? error.message : 'Unknown error';
      
      if (notification.retry_count < 3) {
        // リトライ可能な場合は再度キューに追加
        await this.queueNotification(notification);
      } else {
        // 最大リトライ回数に達した場合は失敗として記録
        await this.updateNotificationStatus(notification);
      }
      
      throw error;
    }
  }

  /**
   * メール通知送信
   * @param notification 通知データ
   */
  private async sendEmailNotification(notification: NotificationData): Promise<void> {
    try {
      if (!notification.recipient_email) {
        throw new Error('Recipient email not found');
      }

      // TODO: 実際のメール送信実装
      // 現在はログ出力のみ
      logger.info('Email notification sent', {
        notification_id: notification.id,
        recipient_email: notification.recipient_email,
        subject: notification.title
      });

    } catch (error) {
      logger.error('Send email notification error', error);
      throw error;
    }
  }

  /**
   * アプリ内通知送信
   * @param notification 通知データ
   */
  private async sendInAppNotification(notification: NotificationData): Promise<void> {
    try {
      // ユーザーの通知キューに保存
      const userNotificationKey = `user_notifications:${notification.recipient_id}`;
      await this.redis.rpush(userNotificationKey, {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        created_at: notification.created_at,
        read: false
      });

      logger.info('In-app notification sent', {
        notification_id: notification.id,
        recipient_id: notification.recipient_id
      });

    } catch (error) {
      logger.error('Send in-app notification error', error);
      throw error;
    }
  }

  /**
   * SMS通知送信
   * @param notification 通知データ
   */
  private async sendSMSNotification(notification: NotificationData): Promise<void> {
    try {
      // TODO: 実際のSMS送信実装
      // 現在はログ出力のみ
      logger.info('SMS notification sent', {
        notification_id: notification.id,
        recipient_id: notification.recipient_id
      });

    } catch (error) {
      logger.error('Send SMS notification error', error);
      throw error;
    }
  }

  /**
   * Webhook通知送信
   * @param notification 通知データ
   */
  private async sendWebhookNotification(notification: NotificationData): Promise<void> {
    try {
      // TODO: 実際のWebhook送信実装
      // 現在はログ出力のみ
      logger.info('Webhook notification sent', {
        notification_id: notification.id,
        recipient_id: notification.recipient_id
      });

    } catch (error) {
      logger.error('Send webhook notification error', error);
      throw error;
    }
  }

  /**
   * ユーザーの未読通知取得
   * @param userId ユーザーID
   * @param limit 取得件数
   */
  async getUnreadNotifications(userId: number, limit: number = 50): Promise<any[]> {
    try {
      const userNotificationKey = `user_notifications:${userId}`;
      const notifications = await this.redis.lrange(userNotificationKey, -limit, -1);
      
      return notifications.filter((n: any) => !n.read);

    } catch (error) {
      logger.error('Get unread notifications error', error);
      throw error;
    }
  }

  /**
   * 通知を既読にする
   * @param userId ユーザーID
   * @param notificationId 通知ID
   */
  async markNotificationAsRead(userId: number, notificationId: string): Promise<void> {
    try {
      const userNotificationKey = `user_notifications:${userId}`;
      const notifications = await this.redis.lrange(userNotificationKey, 0, -1);
      
      const updatedNotifications = notifications.map((n: any) => {
        if (n.id === notificationId) {
          n.read = true;
          n.read_at = new Date();
        }
        return n;
      });

      // 更新された通知リストを保存
      await this.redis.del(userNotificationKey);
      if (updatedNotifications.length > 0) {
        await this.redis.rpush(userNotificationKey, ...updatedNotifications);
      }

      logger.info('Notification marked as read', {
        notification_id: notificationId,
        user_id: userId
      });

    } catch (error) {
      logger.error('Mark notification as read error', error);
      throw error;
    }
  }

  /**
   * 通知ステータス更新
   * @param notification 通知データ
   */
  private async updateNotificationStatus(notification: NotificationData): Promise<void> {
    try {
      const statusKey = `notification_status:${notification.id}`;
      await this.redis.set(statusKey, notification, 86400); // 24時間保存

    } catch (error) {
      logger.error('Update notification status error', error);
      throw error;
    }
  }

  /**
   * テンプレートレンダリング
   * @param template テンプレート文字列
   * @param data データ
   */
  private renderTemplate(template: string, data: any): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return data[key] || match;
    });
  }

  /**
   * ユーザーメールアドレス取得
   * @param userId ユーザーID
   */
  private async getUserEmail(userId: number): Promise<string | undefined> {
    try {
      // TODO: 実際のユーザー情報取得実装
      // 現在はダミーデータを返す
      return `user${userId}@example.com`;

    } catch (error) {
      logger.error('Get user email error', error);
      return undefined;
    }
  }

  /**
   * 通知ID生成
   */
  private generateNotificationId(): string {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 通知統計取得
   */
  async getNotificationStats(): Promise<any> {
    try {
      const stats = {
        total_sent: 0,
        total_failed: 0,
        pending_count: 0,
        by_type: {} as Record<string, number>,
        by_channel: {} as Record<string, number>
      };

      // TODO: 実際の統計データ取得実装
      // 現在はダミーデータを返す
      return stats;

    } catch (error) {
      logger.error('Get notification stats error', error);
      throw error;
    }
  }
}

export default NotificationService;

