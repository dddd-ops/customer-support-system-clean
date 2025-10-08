// ============================================
// ロギングユーティリティ
// ============================================

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug'
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  context: string;
  message: string;
  metadata?: Record<string, any>;
  error?: Error;
}

/**
 * 構造化ロガー
 * 本番環境ではJSON形式で出力、開発環境では読みやすい形式で出力
 */
export class Logger {
  private context: string;
  private minLevel: LogLevel;

  // ログレベルの優先度
  private static levelPriority: Record<LogLevel, number> = {
    [LogLevel.ERROR]: 0,
    [LogLevel.WARN]: 1,
    [LogLevel.INFO]: 2,
    [LogLevel.DEBUG]: 3
  };

  constructor(context: string = 'App') {
    this.context = context;
    
    // 環境変数からログレベルを設定
    const envLevel = (process.env.LOG_LEVEL || 'info').toLowerCase();
    this.minLevel = Object.values(LogLevel).includes(envLevel as LogLevel)
      ? (envLevel as LogLevel)
      : LogLevel.INFO;
  }

  /**
   * エラーログ
   */
  error(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.ERROR, message, metadata);
  }

  /**
   * 警告ログ
   */
  warn(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.WARN, message, metadata);
  }

  /**
   * 情報ログ
   */
  info(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.INFO, message, metadata);
  }

  /**
   * デバッグログ
   */
  debug(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.DEBUG, message, metadata);
  }

  /**
   * ログ出力
   */
  private log(level: LogLevel, message: string, metadata?: Record<string, any>): void {
    // ログレベルのフィルタリング
    if (!this.shouldLog(level)) {
      return;
    }

    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      context: this.context,
      message,
      ...(metadata && { metadata: this.sanitizeMetadata(metadata) })
    };

    // 開発環境では読みやすい形式で出力
    if (process.env.NODE_ENV === 'development') {
      this.formatDevelopmentLog(logEntry);
    } else {
      // 本番環境ではJSON形式で出力
      console.log(JSON.stringify(logEntry));
    }
  }

  /**
   * ログを出力すべきか判定
   */
  private shouldLog(level: LogLevel): boolean {
    return Logger.levelPriority[level] <= Logger.levelPriority[this.minLevel];
  }

  /**
   * メタデータのサニタイゼーション（機密情報のマスキング）
   */
  private sanitizeMetadata(metadata: Record<string, any>): Record<string, any> {
    const sensitiveKeys = [
      'password',
      'token',
      'apiKey',
      'secret',
      'authorization',
      'cookie',
      'creditCard',
      'ssn'
    ];

    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(metadata)) {
      // 機密情報のキーをマスキング
      if (sensitiveKeys.some(k => key.toLowerCase().includes(k.toLowerCase()))) {
        sanitized[key] = '***REDACTED***';
      } 
      // エラーオブジェクトの処理
      else if (value instanceof Error) {
        sanitized[key] = {
          name: value.name,
          message: value.message,
          stack: value.stack
        };
      }
      // ネストされたオブジェクトの再帰処理
      else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeMetadata(value);
      }
      // 通常の値
      else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * 開発環境用の読みやすいログフォーマット
   */
  private formatDevelopmentLog(logEntry: LogEntry): void {
    const colors = {
      [LogLevel.ERROR]: '\x1b[31m', // 赤
      [LogLevel.WARN]: '\x1b[33m',  // 黄
      [LogLevel.INFO]: '\x1b[36m',  // シアン
      [LogLevel.DEBUG]: '\x1b[90m'  // グレー
    };

    const reset = '\x1b[0m';
    const color = colors[logEntry.level];
    
    const timestamp = new Date(logEntry.timestamp).toLocaleTimeString('ja-JP');
    const levelStr = logEntry.level.toUpperCase().padEnd(5);
    
    console.log(
      `${color}[${timestamp}] ${levelStr}${reset} [${logEntry.context}] ${logEntry.message}`
    );

    if (logEntry.metadata) {
      console.log(color + '  Metadata:' + reset, logEntry.metadata);
    }
  }

  /**
   * HTTP リクエストのログ
   */
  logRequest(method: string, url: string, statusCode: number, duration: number): void {
    const metadata = {
      method,
      url,
      statusCode,
      duration_ms: duration
    };

    if (statusCode >= 500) {
      this.error(`HTTP ${method} ${url} - ${statusCode}`, metadata);
    } else if (statusCode >= 400) {
      this.warn(`HTTP ${method} ${url} - ${statusCode}`, metadata);
    } else {
      this.info(`HTTP ${method} ${url} - ${statusCode}`, metadata);
    }
  }

  /**
   * データベースクエリのログ
   */
  logQuery(query: string, duration: number, error?: Error): void {
    const metadata = {
      query: query.substring(0, 200), // 最初の200文字のみ
      duration_ms: duration,
      ...(error && { error })
    };

    if (error) {
      this.error('Database query failed', metadata);
    } else if (duration > 1000) {
      this.warn('Slow database query detected', metadata);
    } else {
      this.debug('Database query executed', metadata);
    }
  }
}

// デフォルトロガーのエクスポート
export const logger = new Logger();
