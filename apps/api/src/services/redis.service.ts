// ============================================
// Redis Service
// キャッシュ・セッション管理
// ============================================

import Redis, { Redis as RedisClient } from 'ioredis';
import { Logger } from '../utils/logger';

const logger = new Logger('RedisService');

/**
 * Redis Service Class
 */
export class RedisService {
  private static instance: RedisService;
  private client: RedisClient;
  private isConnected: boolean = false;

  private constructor() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      }
    });

    this.setupEventHandlers();
  }

  /**
   * シングルトンインスタンス取得
   */
  public static getInstance(): RedisService {
    if (!RedisService.instance) {
      RedisService.instance = new RedisService();
    }
    return RedisService.instance;
  }

  /**
   * イベントハンドラー設定
   */
  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      this.isConnected = true;
      logger.info('Redis client connected');
    });

    this.client.on('ready', () => {
      logger.info('Redis client ready');
    });

    this.client.on('error', (error: Error) => {
      logger.error('Redis client error', { error });
    });

    this.client.on('close', () => {
      this.isConnected = false;
      logger.warn('Redis client connection closed');
    });

    this.client.on('reconnecting', () => {
      logger.info('Redis client reconnecting');
    });
  }

  /**
   * 接続状態チェック
   */
  public isReady(): boolean {
    return this.isConnected && this.client.status === 'ready';
  }

  /**
   * 値を設定（TTL付き）
   */
  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      
      if (ttl) {
        await this.client.setex(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
      
      logger.debug('Redis SET', { key, ttl });
    } catch (error) {
      logger.error('Redis SET failed', { key, error });
      throw error;
    }
  }

  /**
   * 値を取得
   */
  async get<T = any>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      
      if (!value) {
        return null;
      }
      
      logger.debug('Redis GET', { key });
      return JSON.parse(value) as T;
    } catch (error) {
      logger.error('Redis GET failed', { key, error });
      throw error;
    }
  }

  /**
   * 値を削除
   */
  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
      logger.debug('Redis DEL', { key });
    } catch (error) {
      logger.error('Redis DEL failed', { key, error });
      throw error;
    }
  }

  /**
   * パターンマッチで複数のキーを削除
   */
  async delPattern(pattern: string): Promise<void> {
    try {
      const keys = await this.client.keys(pattern);
      
      if (keys.length > 0) {
        await this.client.del(...keys);
        logger.debug('Redis DEL pattern', { pattern, count: keys.length });
      }
    } catch (error) {
      logger.error('Redis DEL pattern failed', { pattern, error });
      throw error;
    }
  }

  /**
   * キーの存在確認
   */
  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Redis EXISTS failed', { key, error });
      throw error;
    }
  }

  /**
   * TTLを設定
   */
  async expire(key: string, seconds: number): Promise<void> {
    try {
      await this.client.expire(key, seconds);
      logger.debug('Redis EXPIRE', { key, seconds });
    } catch (error) {
      logger.error('Redis EXPIRE failed', { key, error });
      throw error;
    }
  }

  /**
   * 残りTTLを取得
   */
  async ttl(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (error) {
      logger.error('Redis TTL failed', { key, error });
      throw error;
    }
  }

  /**
   * インクリメント
   */
  async incr(key: string): Promise<number> {
    try {
      return await this.client.incr(key);
    } catch (error) {
      logger.error('Redis INCR failed', { key, error });
      throw error;
    }
  }

  /**
   * 指定値だけインクリメント
   */
  async incrBy(key: string, value: number): Promise<number> {
    try {
      return await this.client.incrby(key, value);
    } catch (error) {
      logger.error('Redis INCRBY failed', { key, error });
      throw error;
    }
  }

  /**
   * ハッシュに値を設定
   */
  async hset(key: string, field: string, value: any): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.client.hset(key, field, serialized);
      logger.debug('Redis HSET', { key, field });
    } catch (error) {
      logger.error('Redis HSET failed', { key, field, error });
      throw error;
    }
  }

  /**
   * ハッシュから値を取得
   */
  async hget<T = any>(key: string, field: string): Promise<T | null> {
    try {
      const value = await this.client.hget(key, field);
      
      if (!value) {
        return null;
      }
      
      return JSON.parse(value) as T;
    } catch (error) {
      logger.error('Redis HGET failed', { key, field, error });
      throw error;
    }
  }

  /**
   * ハッシュ全体を取得
   */
  async hgetall<T = Record<string, any>>(key: string): Promise<T | null> {
    try {
      const value = await this.client.hgetall(key);
      
      if (!value || Object.keys(value).length === 0) {
        return null;
      }
      
      // 各フィールドをパース
      const parsed: Record<string, any> = {};
      for (const [field, val] of Object.entries(value)) {
        parsed[field] = JSON.parse(val);
      }
      
      return parsed as T;
    } catch (error) {
      logger.error('Redis HGETALL failed', { key, error });
      throw error;
    }
  }

  /**
   * ハッシュからフィールドを削除
   */
  async hdel(key: string, field: string): Promise<void> {
    try {
      await this.client.hdel(key, field);
      logger.debug('Redis HDEL', { key, field });
    } catch (error) {
      logger.error('Redis HDEL failed', { key, field, error });
      throw error;
    }
  }

  /**
   * リストに追加（右側）
   */
  async rpush(key: string, value: any): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.client.rpush(key, serialized);
      logger.debug('Redis RPUSH', { key });
    } catch (error) {
      logger.error('Redis RPUSH failed', { key, error });
      throw error;
    }
  }

  /**
   * リストから取得（範囲指定）
   */
  async lrange<T = any>(key: string, start: number, stop: number): Promise<T[]> {
    try {
      const values = await this.client.lrange(key, start, stop);
      return values.map(v => JSON.parse(v)) as T[];
    } catch (error) {
      logger.error('Redis LRANGE failed', { key, error });
      throw error;
    }
  }

  /**
   * セッションを保存
   */
  async setSession(sessionId: string, data: any, ttl: number = 86400): Promise<void> {
    const key = `session:${sessionId}`;
    await this.set(key, data, ttl);
  }

  /**
   * セッションを取得
   */
  async getSession<T = any>(sessionId: string): Promise<T | null> {
    const key = `session:${sessionId}`;
    return await this.get<T>(key);
  }

  /**
   * セッションを削除
   */
  async deleteSession(sessionId: string): Promise<void> {
    const key = `session:${sessionId}`;
    await this.del(key);
  }

  /**
   * 接続を閉じる
   */
  async quit(): Promise<void> {
    try {
      await this.client.quit();
      logger.info('Redis client connection closed gracefully');
    } catch (error) {
      logger.error('Error closing Redis connection', { error });
      throw error;
    }
  }

  /**
   * Redisクライアント取得（高度な操作用）
   */
  getClient(): RedisClient {
    return this.client;
  }
}

export default RedisService;
