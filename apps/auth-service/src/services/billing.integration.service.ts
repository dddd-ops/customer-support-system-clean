// ============================================
// 請求システム連携サービス - 課金・契約情報管理
// ============================================

import { MCPGatewayService } from './mcp-gateway.service';
import { Logger } from '../utils/logger';
import { DatabaseService } from '../database/connection';

export interface BillingCustomer {
  id: string;
  email: string;
  name: string;
  company_name: string;
  payment_methods: PaymentMethod[];
  billing_address: {
    street: string;
    city: string;
    state: string;
    postal_code: string;
    country: string;
  };
  tax_info: {
    tax_id?: string;
    tax_exempt: boolean;
  };
}

export interface PaymentMethod {
  id: string;
  type: 'card' | 'bank_transfer' | 'paypal';
  is_default: boolean;
  card?: {
    brand: string;
    last4: string;
    exp_month: number;
    exp_year: number;
  };
  status: 'active' | 'expired' | 'invalid';
}

export interface Subscription {
  id: string;
  customer_id: string;
  plan: {
    id: string;
    name: string;
    amount: number;
    currency: string;
    billing_cycle: 'monthly' | 'yearly';
    features: string[];
  };
  status: 'active' | 'trial' | 'past_due' | 'cancelled' | 'expired';
  current_period_start: string;
  current_period_end: string;
  trial_end?: string;
  cancel_at_period_end: boolean;
  cancelled_at?: string;
  metadata: Record<string, any>;
}

export interface Invoice {
  id: string;
  customer_id: string;
  subscription_id?: string;
  number: string;
  amount_due: number;
  amount_paid: number;
  currency: string;
  status: 'draft' | 'open' | 'paid' | 'void' | 'uncollectible';
  due_date: string;
  paid_at?: string;
  line_items: InvoiceLineItem[];
  pdf_url?: string;
  hosted_invoice_url?: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_amount: number;
  amount: number;
  period: {
    start: string;
    end: string;
  };
}

export interface PaymentIntent {
  id: string;
  amount: number;
  currency: string;
  status: 'requires_payment_method' | 'requires_confirmation' | 'requires_action' | 'processing' | 'succeeded' | 'cancelled';
  client_secret?: string;
  last_payment_error?: {
    code: string;
    message: string;
  };
}

export class BillingIntegrationService {
  private mcpGateway: MCPGatewayService;
  private db: DatabaseService;
  private logger: Logger;
  
  private readonly CONNECTION_ID = 'billing_system';

  constructor() {
    this.mcpGateway = new MCPGatewayService();
    this.db = DatabaseService.getInstance();
    this.logger = new Logger('BillingIntegration');
  }

  /**
   * 顧客の請求情報を取得
   * @param email 顧客メールアドレス
   * @returns 請求顧客情報
   */
  async getBillingCustomer(email: string): Promise<BillingCustomer | null> {
    try {
      this.logger.info('Fetching billing customer', { email });

      const response = await this.mcpGateway.executeRequest<BillingCustomer>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: '/customers/by-email',
          parameters: { email }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Billing customer not found', { email });
        return null;
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch billing customer', { error, email });
      throw error;
    }
  }

  /**
   * 顧客のサブスクリプション情報を取得
   * @param customerId 請求システムの顧客ID
   * @returns サブスクリプション情報
   */
  async getCustomerSubscription(customerId: string): Promise<Subscription | null> {
    try {
      this.logger.info('Fetching customer subscription', { customerId });

      const response = await this.mcpGateway.executeRequest<Subscription>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/customers/${customerId}/subscription`
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Subscription not found', { customerId });
        return null;
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch subscription', { error, customerId });
      throw error;
    }
  }

  /**
   * 顧客の請求書一覧を取得
   * @param customerId 請求システムの顧客ID
   * @param limit 取得件数制限
   * @returns 請求書一覧
   */
  async getCustomerInvoices(customerId: string, limit: number = 10): Promise<Invoice[]> {
    try {
      this.logger.info('Fetching customer invoices', { customerId, limit });

      const response = await this.mcpGateway.executeRequest<Invoice[]>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/customers/${customerId}/invoices`,
          parameters: { limit, status: 'all' }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Invoices not found', { customerId });
        return [];
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch invoices', { error, customerId });
      return [];
    }
  }

  /**
   * 特定の請求書を取得
   * @param invoiceId 請求書ID
   * @returns 請求書詳細
   */
  async getInvoice(invoiceId: string): Promise<Invoice | null> {
    try {
      this.logger.info('Fetching invoice', { invoiceId });

      const response = await this.mcpGateway.executeRequest<Invoice>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/invoices/${invoiceId}`
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Invoice not found', { invoiceId });
        return null;
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch invoice', { error, invoiceId });
      throw error;
    }
  }

  /**
   * 支払い意図を作成
   * @param customerId 顧客ID
   * @param amount 金額
   * @param currency 通貨
   * @returns 支払い意図
   */
  async createPaymentIntent(
    customerId: string, 
    amount: number, 
    currency: string = 'usd'
  ): Promise<PaymentIntent | null> {
    try {
      this.logger.info('Creating payment intent', { customerId, amount, currency });

      const response = await this.mcpGateway.executeRequest<PaymentIntent>(
        this.CONNECTION_ID,
        {
          method: 'POST',
          resource: '/payment-intents',
          parameters: {
            customer_id: customerId,
            amount,
            currency,
            automatic_payment_methods: { enabled: true }
          }
        }
      );

      if (!response.success || !response.data) {
        this.logger.error('Failed to create payment intent', { customerId, amount });
        return null;
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to create payment intent', { error, customerId, amount });
      throw error;
    }
  }

  /**
   * サブスクリプションをキャンセル
   * @param subscriptionId サブスクリプションID
   * @param cancelAtPeriodEnd 期間終了時にキャンセルするか
   * @returns キャンセル結果
   */
  async cancelSubscription(
    subscriptionId: string, 
    cancelAtPeriodEnd: boolean = true
  ): Promise<boolean> {
    try {
      this.logger.info('Cancelling subscription', { subscriptionId, cancelAtPeriodEnd });

      const response = await this.mcpGateway.executeRequest(
        this.CONNECTION_ID,
        {
          method: 'POST',
          resource: `/subscriptions/${subscriptionId}/cancel`,
          parameters: {
            cancel_at_period_end: cancelAtPeriodEnd
          }
        }
      );

      if (!response.success) {
        this.logger.error('Failed to cancel subscription', { 
          subscriptionId, 
          error: response.error 
        });
        return false;
      }

      this.logger.info('Subscription cancelled successfully', { subscriptionId });
      return true;

    } catch (error) {
      this.logger.error('Failed to cancel subscription', { error, subscriptionId });
      return false;
    }
  }

  /**
   * 顧客の支払い履歴を取得
   * @param customerId 顧客ID
   * @param limit 取得件数制限
   * @returns 支払い履歴
   */
  async getPaymentHistory(customerId: string, limit: number = 20): Promise<any[]> {
    try {
      this.logger.info('Fetching payment history', { customerId, limit });

      const response = await this.mcpGateway.executeRequest<any[]>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/customers/${customerId}/payments`,
          parameters: { limit, status: 'all' }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Payment history not found', { customerId });
        return [];
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch payment history', { error, customerId });
      return [];
    }
  }

  /**
   * チケット作成時の請求情報チェック
   * @param userId ユーザーID
   * @returns 請求状態情報
   */
  async checkBillingStatusForTicket(userId: number): Promise<{
    canCreateTicket: boolean;
    billingStatus: 'active' | 'trial' | 'past_due' | 'cancelled';
    subscription?: Subscription;
    reason?: string;
  }> {
    try {
      // ユーザー情報取得
      const userQuery = `
        SELECT u.*, c.domain as company_domain 
        FROM users u 
        LEFT JOIN companies c ON u.company_id = c.id 
        WHERE u.id = $1
      `;
      const userResult = await this.db.query(userQuery, [userId]);
      
      if (userResult.rows.length === 0) {
        return {
          canCreateTicket: false,
          billingStatus: 'cancelled',
          reason: 'User not found'
        };
      }

      const user = userResult.rows[0];

      // 請求顧客情報取得
      const billingCustomer = await this.getBillingCustomer(user.email);
      if (!billingCustomer) {
        return {
          canCreateTicket: true, // 請求情報がない場合は基本利用を許可
          billingStatus: 'trial'
        };
      }

      // サブスクリプション情報取得
      const subscription = await this.getCustomerSubscription(billingCustomer.id);
      if (!subscription) {
        return {
          canCreateTicket: true,
          billingStatus: 'trial'
        };
      }

      // サブスクリプション状態による判定
      let canCreateTicket = true;
      let reason: string | undefined;

      switch (subscription.status) {
        case 'active':
        case 'trial':
          canCreateTicket = true;
          break;
        
        case 'past_due':
          canCreateTicket = true; // 猶予期間として許可
          reason = 'Payment is past due. Please update your payment method.';
          break;
        
        case 'cancelled':
        case 'expired':
          canCreateTicket = false;
          reason = 'Subscription has been cancelled or expired. Please reactivate your subscription.';
          break;
      }

      return {
        canCreateTicket,
        billingStatus: subscription.status,
        subscription,
        reason
      };

    } catch (error) {
      this.logger.error('Failed to check billing status', { error, userId });
      
      // エラー時は基本的にチケット作成を許可（サービス継続性重視）
      return {
        canCreateTicket: true,
        billingStatus: 'active'
      };
    }
  }

  /**
   * 請求関連の問い合わせ情報を取得
   * @param userId ユーザーID
   * @returns 請求コンテキスト情報
   */
  async getBillingContextForTicket(userId: number): Promise<{
    customer?: BillingCustomer;
    subscription?: Subscription;
    recentInvoices: Invoice[];
    paymentIssues: string[];
  }> {
    try {
      // ユーザー情報取得
      const userQuery = `SELECT email FROM users WHERE id = $1`;
      const userResult = await this.db.query(userQuery, [userId]);
      
      if (userResult.rows.length === 0) {
        return { recentInvoices: [], paymentIssues: [] };
      }

      const user = userResult.rows[0];

      // 請求情報を並行取得
      const billingCustomer = await this.getBillingCustomer(user.email);
      if (!billingCustomer) {
        return { recentInvoices: [], paymentIssues: [] };
      }

      const [subscription, recentInvoices] = await Promise.all([
        this.getCustomerSubscription(billingCustomer.id),
        this.getCustomerInvoices(billingCustomer.id, 5)
      ]);

      // 支払い問題の検出
      const paymentIssues: string[] = [];

      if (subscription?.status === 'past_due') {
        paymentIssues.push('Subscription payment is past due');
      }

      const unpaidInvoices = recentInvoices.filter(inv => 
        inv.status === 'open' && new Date(inv.due_date) < new Date()
      );
      if (unpaidInvoices.length > 0) {
        paymentIssues.push(`${unpaidInvoices.length} overdue invoice(s)`);
      }

      const expiredPaymentMethods = billingCustomer.payment_methods.filter(pm => 
        pm.status === 'expired'
      );
      if (expiredPaymentMethods.length > 0) {
        paymentIssues.push('Payment method has expired');
      }

      return {
        customer: billingCustomer,
        subscription,
        recentInvoices,
        paymentIssues
      };

    } catch (error) {
      this.logger.error('Failed to get billing context', { error, userId });
      return { recentInvoices: [], paymentIssues: [] };
    }
  }

  /**
   * 請求システムヘルスチェック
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
      this.logger.error('Billing system health check failed', { error });
      return false;
    }
  }
}