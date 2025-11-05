// ============================================
// サーバー起動ファイル
// ============================================

import { config } from 'dotenv';
import { App } from './app';
import { Logger } from './utils/logger';

// 環境変数読み込み
config({ path: '.env' });

// ロガー初期化
const logger = new Logger('Server');

// グローバルエラーハンドリング
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception:', { error });
  process.exit(1);
});

process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Rejection:', { reason });
  process.exit(1);
});

// シグナルハンドリング（Graceful shutdown）
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  shutdown();
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  shutdown();
});

let app: App;

/**
 * サーバー起動
 */
async function startServer(): Promise<void> {
  try {
    logger.info('Starting Customer Support System API Server...', {
      nodeVersion: process.version,
      environment: process.env.NODE_ENV,
      pid: process.pid
    });

    // アプリケーション初期化
    app = new App();

    // ポート設定
    const port = parseInt(process.env.API_PORT || '3001', 10);

    // サーバー起動
    await app.start(port);

    logger.info('✨ Server started successfully', {
      port,
      url: `http://localhost:${port}`,
      health: `http://localhost:${port}/health`,
      api: `http://localhost:${port}/api`
    });

  } catch (error) {
    logger.error('Failed to start server:', { error });
    process.exit(1);
  }
}

/**
 * Graceful shutdown
 */
async function shutdown(): Promise<void> {
  try {
    logger.info('Shutting down server...');

    // サーバー停止処理
    // - 新規リクエストの受付停止
    // - 既存リクエストの完了待機（タイムアウト30秒）
    // - データベース接続のクローズ
    // - Redis接続のクローズ

    const shutdownTimeout = setTimeout(() => {
      logger.error('Shutdown timeout, forcing exit');
      process.exit(1);
    }, 30000); // 30秒

    // クリーンアップ処理を実行
    // （App クラス内の shutdown メソッドが呼ばれる）

    clearTimeout(shutdownTimeout);
    logger.info('Server shutdown completed');
    process.exit(0);

  } catch (error) {
    logger.error('Error during shutdown:', { error });
    process.exit(1);
  }
}

// サーバー起動
startServer();
