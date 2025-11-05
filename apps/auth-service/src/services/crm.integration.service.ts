// ============================================
// CRM連携サービス - 顧客情報統合管理
// ============================================

import type { User, Company } from '@customer-support/types';
import { MCPGatewayService, MCPResponse } from './mcp-gateway.service';
import { Logger } from '../utils/logger';
import { DatabaseService } from '../database/connection';

export interface CRMCustomer {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  company: {
    id: string;
    name: string;
    domain: string;
    tier: 'basic' | 'premium' | 'enterprise';
    subscription_status: 'active' | 'trial' | 'expired' | 'cancelled';
  };
  contact_info: {
    phone?: string;
    address?: string;
    timezone?: string;
  };
  interaction_history: {
    last_login: string;
    total_tickets: number;
    satisfaction_score: number;
    preferred_channel: 'email' | 'chat' | 'phone';
  };
  tags: string[];
  custom_fields: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface CRMContract {
  id: string;
  customer_id: string;
  plan_name: string;
  billing_cycle: 'monthly' | 'yearly';
  amount: number;
  currency: string;
  start_date: string;
  end_date: string;
  auto_renewal: boolean;
  features: string[];
  support_level: 'basic' | 'premium' | 'enterprise';
}

export interface CRMInteraction {
  id: string;
  customer_id: string;
  type: 'ticket' | 'call' | 'email' | 'meeting';
  subject: string;
  summary: string;
  outcome: string;
  agent_id: string;
  created_at: string;
  metadata: Record<string, any>;
}

export class CRMIntegrationService {
  private mcpGateway: MCPGatewayService;
  private db: DatabaseService;
  private logger: Logger;
  
  private readonly CONNECTION_ID = 'crm_system';

  constructor() {
    this.mcpGateway = new MCPGatewayService();
    this.db = DatabaseService.getInstance();
    this.logger = new Logger('CRMIntegration');
  }

  /**
   * 顧客情報をCRMから取得
   * @param email 顧客のメールアドレス
   * @returns CRM顧客情報
   */
  async getCustomerByEmail(email: string): Promise<CRMCustomer | null> {
    try {
      this.logger.info('Fetching customer from CRM', { email });

      const response = await this.mcpGateway.executeRequest<CRMCustomer>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: '/customers/by-email',
          parameters: { email }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Customer not found in CRM', { email });
        return null;
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch customer from CRM', { error, email });
      throw error;
    }
  }

  /**
   * 顧客情報をCRMから複数取得
   * @param customerIds 顧客ID配列
   * @returns CRM顧客情報配列
   */
  async getCustomersByIds(customerIds: string[]): Promise<CRMCustomer[]> {
    try {
      this.logger.info('Fetching multiple customers from CRM', { 
        customer_count: customerIds.length 
      });

      const response = await this.mcpGateway.executeRequest<CRMCustomer[]>(
        this.CONNECTION_ID,
        {
          method: 'POST',
          resource: '/customers/batch',
          parameters: { customer_ids: customerIds }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Failed to fetch customers from CRM', { customerIds });
        return [];
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch multiple customers from CRM', { error, customerIds });
      return [];
    }
  }

  /**
   * 顧客の契約情報取得
   * @param customerId CRM顧客ID
   * @returns 契約情報
   */
  async getCustomerContract(customerId: string): Promise<CRMContract | null> {
    try {
      this.logger.info('Fetching customer contract from CRM', { customerId });

      const response = await this.mcpGateway.executeRequest<CRMContract>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/customers/${customerId}/contract`
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Contract not found in CRM', { customerId });
        return null;
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch contract from CRM', { error, customerId });
      throw error;
    }
  }

  /**
   * 顧客のインタラクション履歴取得
   * @param customerId CRM顧客ID
   * @param limit 取得件数制限
   * @returns インタラクション履歴
   */
  async getCustomerInteractions(
    customerId: string, 
    limit: number = 10
  ): Promise<CRMInteraction[]> {
    try {
      this.logger.info('Fetching customer interactions from CRM', { 
        customerId, 
        limit 
      });

      const response = await this.mcpGateway.executeRequest<CRMInteraction[]>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/customers/${customerId}/interactions`,
          parameters: { limit, sort: 'created_at:desc' }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Interactions not found in CRM', { customerId });
        return [];
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch interactions from CRM', { error, customerId });
      return [];
    }
  }

  /**
   * 新しいインタラクションをCRMに記録
   * @param customerId CRM顧客ID
   * @param interaction インタラクション情報
   * @returns 記録結果
   */
  async recordInteraction(
    customerId: string, 
    interaction: Omit<CRMInteraction, 'id' | 'customer_id' | 'created_at'>
  ): Promise<boolean> {
    try {
      this.logger.info('Recording interaction to CRM', { 
        customerId, 
        interaction_type: interaction.type 
      });

      const response = await this.mcpGateway.executeRequest(
        this.CONNECTION_ID,
        {
          method: 'POST',
          resource: `/customers/${customerId}/interactions`,
          parameters: {
            ...interaction,
            customer_id: customerId
          }
        }
      );

      if (!response.success) {
        this.logger.warn('Failed to record interaction in CRM', { 
          customerId, 
          error: response.error 
        });
        return false;
      }

      this.logger.info('Interaction recorded successfully in CRM', { customerId });
      return true;

    } catch (error) {
      this.logger.error('Failed to record interaction in CRM', { error, customerId });
      return false;
    }
  }

  /**
   * 顧客情報の同期（CRM → ローカルDB）
   * @param email 顧客メールアドレス
   * @returns 同期されたユーザー情報
   */
  async syncCustomerData(email: string): Promise<User | null> {
    try {
      this.logger.info('Syncing customer data from CRM', { email });

      // CRMから顧客情報取得
      const crmCustomer = await this.getCustomerByEmail(email);
      if (!crmCustomer) {
        return null;
      }

      // ローカルDBでユーザーを検索
      const existingUserQuery = `
        SELECT * FROM users WHERE email = $1 AND deleted_at IS NULL
      `;
      const existingUserResult = await this.db.query(existingUserQuery, [email]);

      let user: User;

      if (existingUserResult.rows.length > 0) {
        // 既存ユーザーの更新
        user = await this.updateUserFromCRM(existingUserResult.rows[0], crmCustomer);
      } else {
        // 新規ユーザーの作成
        user = await this.createUserFromCRM(crmCustomer);
      }

      // 企業情報の同期
      await this.syncCompanyData(crmCustomer.company);

      this.logger.info('Customer data synced successfully', { 
        email, 
        user_id: user.id 
      });

      return user;

    } catch (error) {
      this.logger.error('Failed to sync customer data', { error, email });
      throw error;
    }
  }

  /**
   * CRMデータからユーザー作成
   */
  private async createUserFromCRM(crmCustomer: CRMCustomer): Promise<User> {
    const insertQuery = `
      INSERT INTO users (
        email, role, profile, preferences, timezone, language,
        is_active, email_verified_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const profile = {
      first_name: crmCustomer.first_name,
      last_name: crmCustomer.last_name,
      phone: crmCustomer.contact_info.phone,
      crm_customer_id: crmCustomer.id,
      subscription_tier: crmCustomer.company.tier,
      preferred_channel: crmCustomer.interaction_history.preferred_channel
    };

    const preferences = {
      notifications: {
        email: true,
        in_app: true,
        slack: false
      },
      theme: 'light',
      language: 'en'
    };

    const result = await this.db.query(insertQuery, [
      crmCustomer.email,
      'customer',
      JSON.stringify(profile),
      JSON.stringify(preferences),
      crmCustomer.contact_info.timezone || 'UTC',
      'en',
      crmCustomer.company.subscription_status === 'active',
      new Date().toISOString()
    ]);

    return result.rows[0];
  }

  /**
   * CRMデータからユーザー更新
   */
  private async updateUserFromCRM(existingUser: User, crmCustomer: CRMCustomer): Promise<User> {
    const updateQuery = `
      UPDATE users 
      SET 
        profile = $1,
        timezone = $2,
        is_active = $3,
        updated_at = NOW()
      WHERE id = $4
      RETURNING *
    `;

    const updatedProfile = {
      ...existingUser.profile,
      first_name: crmCustomer.first_name,
      last_name: crmCustomer.last_name,
      phone: crmCustomer.contact_info.phone,
      crm_customer_id: crmCustomer.id,
      subscription_tier: crmCustomer.company.tier,
      preferred_channel: crmCustomer.interaction_history.preferred_channel
    };

    const result = await this.db.query(updateQuery, [
      JSON.stringify(updatedProfile),
      crmCustomer.contact_info.timezone || 'UTC',
      crmCustomer.company.subscription_status === 'active',
      existingUser.id
    ]);

    return result.rows[0];
  }

  /**
   * 企業情報の同期
   */
  private async syncCompanyData(crmCompany: CRMCustomer['company']): Promise<void> {
    const existingCompanyQuery = `
      SELECT * FROM companies WHERE domain = $1
    `;
    const existingCompanyResult = await this.db.query(existingCompanyQuery, [crmCompany.domain]);

    if (existingCompanyResult.rows.length === 0) {
      // 新規企業作成
      const insertCompanyQuery = `
        INSERT INTO companies (
          name, domain, subscription_plan, is_active
        ) VALUES ($1, $2, $3, $4)
      `;

      await this.db.query(insertCompanyQuery, [
        crmCompany.name,
        crmCompany.domain,
        crmCompany.tier,
        crmCompany.subscription_status === 'active'
      ]);
    } else {
      // 既存企業更新
      const updateCompanyQuery = `
        UPDATE companies 
        SET 
          name = $1,
          subscription_plan = $2,
          is_active = $3,
          updated_at = NOW()
        WHERE domain = $4
      `;

      await this.db.query(updateCompanyQuery, [
        crmCompany.name,
        crmCompany.tier,
        crmCompany.subscription_status === 'active',
        crmCompany.domain
      ]);
    }
  }

  /**
   * チケット作成時のCRM連携
   * @param ticketId チケットID
   * @param userId ユーザーID
   */
  async notifyTicketCreated(ticketId: number, userId: number): Promise<void> {
    try {
      // ユーザー情報取得
      const userQuery = `
        SELECT u.*, c.name as company_name 
        FROM users u 
        LEFT JOIN companies c ON u.company_id = c.id 
        WHERE u.id = $1
      `;
      const userResult = await this.db.query(userQuery, [userId]);
      
      if (userResult.rows.length === 0) {
        return;
      }

      const user = userResult.rows[0];
      const crmCustomerId = user.profile?.crm_customer_id;

      if (!crmCustomerId) {
        this.logger.warn('No CRM customer ID found for user', { userId });
        return;
      }

      // チケット情報取得
      const ticketQuery = `
        SELECT * FROM tickets WHERE id = $1
      `;
      const ticketResult = await this.db.query(ticketQuery, [ticketId]);
      
      if (ticketResult.rows.length === 0) {
        return;
      }

      const ticket = ticketResult.rows[0];

      // CRMにインタラクション記録
      await this.recordInteraction(crmCustomerId, {
        type: 'ticket',
        subject: ticket.title,
        summary: ticket.content.substring(0, 200) + (ticket.content.length > 200 ? '...' : ''),
        outcome: 'created',
        agent_id: 'system',
        metadata: {
          ticket_id: ticketId,
          ticket_number: ticket.ticket_number,
          priority: ticket.priority,
          category_id: ticket.category_id
        }
      });

    } catch (error) {
      this.logger.error('Failed to notify CRM of ticket creation', { error, ticketId, userId });
    }
  }

  /**
   * CRM接続のヘルスチェック
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.mcpGateway.executeRequest(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: '/health',
          timeout: 5000
        }
      );

      return response.success;

    } catch (error) {
      this.logger.error('CRM health check failed', { error });
      return false;
    }
  }
}