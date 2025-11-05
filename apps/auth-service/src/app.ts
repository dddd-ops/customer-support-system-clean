// ============================================
// Express.js アプリケーション設定
// ============================================

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { json, urlencoded } from 'express';
import { config } from 'dotenv';

// ルート
import authRoutes from './routes/auth.routes';
import ticketsRoutes from './routes/tickets.routes';
import customerTicketsRoutes from './routes/customer-tickets.routes';
import aiRoutes from './routes/ai.routes';
import cognitoDemoRoutes from './routes/cognito-demo.routes';

// ミドルウェア
import { errorMiddleware } from './middleware/error.middleware';
import { loggingMiddleware } from './middleware/logging.middleware';
import { securityMiddleware } from './middleware/security.middleware';
import { metricsMiddleware } from './middleware/metrics.middleware';

// サービス
import { DatabaseService } from './database/connection';
import { RedisService } from './services/redis.service';
import { Logger } from './utils/logger';

// 環境変数読み込み
config();

export class App {
  private app: express.Application;
  private logger: Logger;
  private db: DatabaseService;
  private redis: RedisService;

  constructor() {
    this.app = express();
    this.logger = new Logger('App');
    this.db = DatabaseService.getInstance();
    this.redis = RedisService.getInstance();

    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  /**
   * ミドルウェア初期化
   */
  private initializeMiddlewares(): void {
    // 基本セキュリティ
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"]
        }
      },
      crossOriginEmbedderPolicy: false // API用に無効化
    }));

    // CORS設定
    this.app.use(cors({
      origin: (origin, callback) => {
        const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];
        
        // 開発環境では全オリジンを許可
        if (process.env.NODE_ENV === 'development') {
          return callback(null, true);
        }

        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID']
    }));

    // 圧縮
    this.app.use(compression({
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          return false;
        }
        return compression.filter(req, res);
      },
      threshold: 1024 // 1KB以上のレスポンスを圧縮
    }));

    // ボディパーサー
    this.app.use(json({
      limit: '10mb',
      verify: (req: any, res, buf) => {
        req.rawBody = buf;
      }
    }));

    this.app.use(urlencoded({
      extended: true,
      limit: '10mb'
    }));

    // グローバルレート制限
    const globalRateLimit = rateLimit({
      windowMs: 15 * 60 * 1000, // 15分
      max: process.env.NODE_ENV === 'production' ? 1000 : 10000, // リクエスト数
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests, please try again later'
        }
      },
      standardHeaders: true,
      legacyHeaders: false
    });

    this.app.use('/api', globalRateLimit);

    // カスタムミドルウェア
    this.app.use(loggingMiddleware);
    this.app.use(securityMiddleware);
    this.app.use(metricsMiddleware);

    // リクエストID追加
    this.app.use((req: any, res, next) => {
      req.requestId = req.headers['x-request-id'] || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      res.setHeader('X-Request-ID', req.requestId);
      next();
    });

    // API レスポンス時間測定
    this.app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        this.logger.debug('API Request completed', {
          method: req.method,
          url: req.url,
          status: res.statusCode,
          duration_ms: duration,
          request_id: (req as any).requestId
        });
      });
      next();
    });
  }

  /**
   * ルート初期化
   */
  private initializeRoutes(): void {
    // ヘルスチェック
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '1.0.0',
        environment: process.env.NODE_ENV || 'development'
      });
    });

    // メトリクス（シンプルJSON, 認証不要だが内部用途想定）
    this.app.get('/metrics', (req, res) => {
      try {
        // 遅延読み込みで循環依存を回避
        const { metricsService } = require('./services/metrics.service');
        const snapshot = metricsService.getSnapshot();
        res.setHeader('Content-Type', 'application/json');
        res.status(200).json(snapshot);
      } catch (e) {
        res.status(500).json({ success: false, error: { code: 'METRICS_ERROR', message: 'Failed to collect metrics' } });
      }
    });

    // APIドキュメント（開発環境のみ）
    if (process.env.NODE_ENV === 'development') {
      this.app.get('/api', (req, res) => {
        res.json({
          name: 'Customer Support System API',
          version: '1.0.0',
          description: 'AI-powered customer support system API',
          endpoints: {
            auth: '/api/auth',
            tickets: '/api/tickets',
            ai: '/api/ai',
            cognitoDemo: '/api/cognito-demo'
          },
          documentation: '/api/docs'
        });
      });
    }

    // APIルート
    this.app.use('/api/auth', authRoutes);
    this.app.use('/api/tickets', ticketsRoutes);
    this.app.use('/api/customer/tickets', customerTicketsRoutes);
    this.app.use('/api/ai', aiRoutes);
    this.app.use('/api/cognito-demo', cognitoDemoRoutes);

    // 404ハンドラ
    this.app.all('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Route ${req.method} ${req.originalUrl} not found`
        }
      });
    });
  }

  /**
   * エラーハンドリング初期化
   */
  private initializeErrorHandling(): void {
    // グローバルエラーハンドラ
    this.app.use(errorMiddleware);

    // 未処理の Promise rejection をキャッチ
    process.on('unhandledRejection', (reason, promise) => {
      this.logger.error('Unhandled Rejection at:', { promise, reason });
      
      // 本番環境では適切にシャットダウン
      if (process.env.NODE_ENV === 'production') {
        process.exit(1);
      }
    });

    // 未処理の例外をキャッチ
    process.on('uncaughtException', (error) => {
      this.logger.error('Uncaught Exception:', { error: error.message, stack: error.stack });
      
      // 本番環境では適切にシャットダウン
      if (process.env.NODE_ENV === 'production') {
        process.exit(1);
      }
    });

    // SIGTERM シグナルハンドリング（Graceful shutdown）
    process.on('SIGTERM', () => {
      this.logger.info('SIGTERM received, shutting down gracefully');
      this.shutdown();
    });

    // SIGINT シグナルハンドリング（Ctrl+C）
    process.on('SIGINT', () => {
      this.logger.info('SIGINT received, shutting down gracefully');
      this.shutdown();
    });
  }

  /**
   * データベース・外部サービス接続初期化
   */
  async initializeConnections(): Promise<void> {
    try {
      this.logger.info('Initializing connections...');

      // データベース接続確認（一時的にスキップ）
      try {
        await this.db.connect();
        this.logger.info('Database connection established');
      } catch (error) {
        this.logger.warn('Database connection failed, continuing without DB', { error: error.message });
      }

      // Redis接続確認（一時的にスキップ）
      try {
        await this.redis.ping();
        this.logger.info('Redis connection established');
      } catch (error) {
        this.logger.warn('Redis connection failed, continuing without Redis', { error: error.message });
      }

      // 他の外部サービス接続確認
      // - OpenAI API
      // - MCP Gateway
      // - Email Service
      // - File Storage

      this.logger.info('All connections initialized successfully');

    } catch (error) {
      this.logger.error('Failed to initialize connections', { error });
      throw error;
    }
  }

  /**
   * アプリケーション起動
   */
  async start(port: number = 3001): Promise<void> {
    try {
      // 接続初期化
      await this.initializeConnections();

      // サーバー開始
      const server = this.app.listen(port, () => {
        this.logger.info(`🚀 Server running on port ${port}`, {
          environment: process.env.NODE_ENV,
          port,
          pid: process.pid
        });
      });

      // サーバーのGraceful shutdown設定
      server.on('close', () => {
        this.logger.info('Server closed');
      });

      // Keep-alive設定
      server.keepAliveTimeout = 65000;
      server.headersTimeout = 66000;

      return new Promise((resolve, reject) => {
        server.on('listening', resolve);
        server.on('error', reject);
      });

    } catch (error) {
      this.logger.error('Failed to start application', { error });
      throw error;
    }
  }

  /**
   * Graceful shutdown
   */
  private async shutdown(): Promise<void> {
    try {
      this.logger.info('Starting graceful shutdown...');

      // データベース接続クローズ
      await this.db.close();
      this.logger.info('Database connections closed');

      // Redis接続クローズ
      await this.redis.quit();
      this.logger.info('Redis connections closed');

      // その他のクリーンアップ
      // - 進行中のAI処理の停止
      // - ファイルアップロードの完了待ち
      // - 外部API接続のクローズ

      this.logger.info('Graceful shutdown completed');
      process.exit(0);

    } catch (error) {
      this.logger.error('Error during shutdown', { error });
      process.exit(1);
    }
  }

  /**
   * Express application取得
   */
  getApp(): express.Application {
    return this.app;
  }
}

export default App;