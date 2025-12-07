// ============================================
// データベース接続管理
// ============================================

import { Pool, PoolClient, QueryResult } from 'pg';
import { Logger } from '../utils/logger';

const logger = new Logger('Database');

/**
 * PostgreSQL接続プール管理
 */
export class DatabaseService {
  private static instance: DatabaseService;
  private pool: Pool;
  private isConnected: boolean = false;

  private constructor() {
    // 接続プール設定
    this.pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'customer_support',
      user: process.env.DB_USER || 'postgres',
      // 注意: 本番環境では必ず環境変数DB_PASSWORDを設定してください
      // デフォルト値は開発環境専用です
      password: process.env.DB_PASSWORD || (process.env.NODE_ENV === 'production' ? undefined : 'postgres123'),
      
      // プール設定
      min: parseInt(process.env.DB_POOL_MIN || '0', 10), // 最小接続数を0に変更
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),
      idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '30000', 10),
      connectionTimeoutMillis: 30000, // 30秒に延長
      
      // SSL設定（本番環境のみ）
      ssl: process.env.NODE_ENV === 'production' ? {
        rejectUnauthorized: false
      } : false
    });

    this.setupEventHandlers();
  }

  /**
   * シングルトンインスタンス取得
   */
  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  /**
   * イベントハンドラー設定
   */
  private setupEventHandlers(): void {
    this.pool.on('connect', (client: PoolClient) => {
      logger.debug('New database client connected');
    });

    this.pool.on('acquire', (client: PoolClient) => {
      logger.debug('Database client acquired from pool');
    });

    this.pool.on('remove', (client: PoolClient) => {
      logger.debug('Database client removed from pool');
    });

    this.pool.on('error', (err: Error, client: PoolClient) => {
      logger.error('Unexpected database error', { error: err });
    });
  }

  /**
   * データベース接続テスト
   */
  async connect(): Promise<void> {
    try {
      logger.info('Attempting database connection...', {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        database: process.env.DB_NAME,
        user: process.env.DB_USER
      });

      // より安全な接続方法：直接クライアントを作成
      const { Client } = require('pg');
      const client = new Client({
        host: process.env.DB_HOST || 'postgres',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        database: process.env.DB_NAME || 'customer_support',
        user: process.env.DB_USER || 'postgres',
        // 注意: 本番環境では必ず環境変数DB_PASSWORDを設定してください
        password: process.env.DB_PASSWORD || (process.env.NODE_ENV === 'production' ? undefined : 'postgres123'),
        connectionTimeoutMillis: 30000,
        query_timeout: 30000
      });

      await client.connect();
      
      // 接続テスト
      const result = await client.query('SELECT NOW() as current_time, version() as pg_version');
      
      logger.info('Database connected successfully', {
        currentTime: result.rows[0].current_time,
        pgVersion: result.rows[0].pg_version.split(' ')[0]
      });

      await client.end();
      this.isConnected = true;

    } catch (error) {
      logger.error('Failed to connect to database', { 
        error: error.message,
        code: error.code,
        detail: error.detail
      });
      throw error;
    }
  }

  /**
   * 接続状態チェック
   */
  public isReady(): boolean {
    return this.isConnected;
  }

  /**
   * クエリ実行
   */
  async query<T = any>(
    text: string,
    params?: any[]
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();

    try {
      const result = await this.pool.query<T>(text, params);
      const duration = Date.now() - startTime;

      logger.debug('Query executed', {
        query: text.substring(0, 100),
        rowCount: result.rowCount,
        duration_ms: duration
      });

      // スロークエリ警告（1秒以上）
      if (duration > 1000) {
        logger.warn('Slow query detected', {
          query: text.substring(0, 200),
          duration_ms: duration
        });
      }

      return result;

    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error('Query failed', {
        query: text.substring(0, 100),
        params,
        duration_ms: duration,
        error
      });

      throw error;
    }
  }

  /**
   * トランザクション実行
   */
  async transaction<T>(
    callback: (client: PoolClient) => Promise<T>
  ): Promise<T> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');
      logger.debug('Transaction started');

      const result = await callback(client);

      await client.query('COMMIT');
      logger.debug('Transaction committed');

      return result;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.warn('Transaction rolled back', { error });
      throw error;

    } finally {
      client.release();
    }
  }

  /**
   * クライアント取得（高度な操作用）
   */
  async getClient(): Promise<PoolClient> {
    return await this.pool.connect();
  }

  /**
   * 接続プールの状態取得
   */
  getPoolStats() {
    return {
      totalCount: this.pool.totalCount,
      idleCount: this.pool.idleCount,
      waitingCount: this.pool.waitingCount
    };
  }

  /**
   * データベース接続を閉じる
   */
  async close(): Promise<void> {
    try {
      await this.pool.end();
      this.isConnected = false;
      logger.info('Database connection pool closed');
    } catch (error) {
      logger.error('Error closing database connection', { error });
      throw error;
    }
  }

  // -----------------------------------------
  // ヘルパーメソッド
  // -----------------------------------------

  /**
   * 1行取得
   */
  async queryOne<T = any>(
    text: string,
    params?: any[]
  ): Promise<T | null> {
    const result = await this.query<T>(text, params);
    return result.rows[0] || null;
  }

  /**
   * 複数行取得
   */
  async queryMany<T = any>(
    text: string,
    params?: any[]
  ): Promise<T[]> {
    const result = await this.query<T>(text, params);
    return result.rows;
  }

  /**
   * INSERT実行（IDを返す）
   */
  async insert<T = any>(
    table: string,
    data: Record<string, any>
  ): Promise<T> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');

    const query = `
      INSERT INTO ${table} (${keys.join(', ')})
      VALUES (${placeholders})
      RETURNING *
    `;

    return await this.queryOne<T>(query, values);
  }

  /**
   * UPDATE実行
   */
  async update<T = any>(
    table: string,
    id: number,
    data: Record<string, any>
  ): Promise<T | null> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(', ');

    const query = `
      UPDATE ${table}
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${keys.length + 1}
      RETURNING *
    `;

    return await this.queryOne<T>(query, [...values, id]);
  }

  /**
   * DELETE実行
   */
  async delete(table: string, id: number): Promise<boolean> {
    const query = `DELETE FROM ${table} WHERE id = $1`;
    const result = await this.query(query, [id]);
    return (result.rowCount || 0) > 0;
  }

  /**
   * ソフトデリート実行
   */
  async softDelete(table: string, id: number): Promise<boolean> {
    const query = `
      UPDATE ${table}
      SET deleted_at = NOW()
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id
    `;
    const result = await this.query(query, [id]);
    return (result.rowCount || 0) > 0;
  }

  /**
   * IDで取得
   */
  async findById<T = any>(
    table: string,
    id: number
  ): Promise<T | null> {
    const query = `SELECT * FROM ${table} WHERE id = $1 AND deleted_at IS NULL`;
    return await this.queryOne<T>(query, [id]);
  }

  /**
   * 全件取得（ページネーション対応）
   */
  async findAll<T = any>(
    table: string,
    options?: {
      where?: Record<string, any>;
      orderBy?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<T[]> {
    let query = `SELECT * FROM ${table} WHERE deleted_at IS NULL`;
    const params: any[] = [];
    let paramIndex = 1;

    // WHERE句
    if (options?.where) {
      const whereConditions = Object.entries(options.where).map(([key, value]) => {
        params.push(value);
        return `${key} = $${paramIndex++}`;
      });
      query += ` AND ${whereConditions.join(' AND ')}`;
    }

    // ORDER BY
    if (options?.orderBy) {
      query += ` ORDER BY ${options.orderBy}`;
    }

    // LIMIT/OFFSET
    if (options?.limit) {
      query += ` LIMIT $${paramIndex++}`;
      params.push(options.limit);
    }
    if (options?.offset) {
      query += ` OFFSET $${paramIndex++}`;
      params.push(options.offset);
    }

    return await this.queryMany<T>(query, params);
  }

  /**
   * 件数取得
   */
  async count(
    table: string,
    where?: Record<string, any>
  ): Promise<number> {
    let query = `SELECT COUNT(*) as count FROM ${table} WHERE deleted_at IS NULL`;
    const params: any[] = [];

    if (where) {
      const whereConditions = Object.entries(where).map(([key, value], i) => {
        params.push(value);
        return `${key} = $${i + 1}`;
      });
      query += ` AND ${whereConditions.join(' AND ')}`;
    }

    const result = await this.queryOne<{ count: string }>(query, params);
    return parseInt(result?.count || '0', 10);
  }
}

// デフォルトエクスポート
export default DatabaseService;
