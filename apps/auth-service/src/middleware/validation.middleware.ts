// ============================================
// バリデーションミドルウェア
// ============================================

import { Request, Response, NextFunction } from 'express';
import { Validator, ValidationError } from '../utils/validation';
import { AppError } from './error.middleware';

/**
 * バリデーションルール型
 */
export interface ValidationRule {
  field: string;
  location: 'body' | 'query' | 'params';
  required?: boolean;
  type?: 'string' | 'number' | 'boolean' | 'array' | 'object';
  email?: boolean;
  password?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  enum?: any[];
  custom?: (value: any) => boolean;
  customMessage?: string;
}

/**
 * バリデーションミドルウェア
 */
export class ValidationMiddleware {
  
  /**
   * 汎用バリデーションミドルウェア
   */
  static validate(rules: ValidationRule[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const errors: ValidationError[] = [];

      for (const rule of rules) {
        // リクエストから値を取得
        const data = this.getRequestData(req, rule.location);
        const value = data[rule.field];

        // バリデーション実行
        const result = Validator.validate(value, rule);

        if (!result.valid) {
          errors.push(...result.errors);
        }
      }

      // エラーがあれば400エラーを返す
      if (errors.length > 0) {
        throw new AppError(
          'Validation failed',
          400,
          'VALIDATION_ERROR',
          errors.map(e => ({
            field: e.field,
            message: e.message
          }))
        );
      }

      next();
    };
  }

  /**
   * リクエストからデータを取得
   */
  private static getRequestData(
    req: Request,
    location: 'body' | 'query' | 'params'
  ): any {
    switch (location) {
      case 'body':
        return req.body || {};
      case 'query':
        return req.query || {};
      case 'params':
        return req.params || {};
      default:
        return {};
    }
  }

  /**
   * ログインバリデーション
   */
  static validateLogin() {
    return this.validate([
      {
        field: 'email',
        location: 'body',
        required: true,
        email: true
      },
      {
        field: 'password',
        location: 'body',
        required: true,
        minLength: 1
      }
    ]);
  }

  /**
   * ユーザー登録バリデーション
   */
  static validateRegister() {
    return this.validate([
      {
        field: 'email',
        location: 'body',
        required: true,
        email: true
      },
      {
        field: 'password',
        location: 'body',
        required: true,
        password: true
      },
      {
        field: 'name',
        location: 'body',
        required: true,
        type: 'string',
        minLength: 2,
        maxLength: 100
      }
    ]);
  }

  /**
   * チケット作成バリデーション
   */
  static validateCreateTicket() {
    return this.validate([
      {
        field: 'title',
        location: 'body',
        required: true,
        type: 'string',
        minLength: 5,
        maxLength: 500
      },
      {
        field: 'content',
        location: 'body',
        required: true,
        type: 'string',
        minLength: 10,
        maxLength: 5000
      },
      {
        field: 'priority',
        location: 'body',
        enum: ['low', 'medium', 'high', 'urgent']
      },
      {
        field: 'category_id',
        location: 'body',
        type: 'number',
        min: 1
      }
    ]);
  }

  /**
   * チケット更新バリデーション
   */
  static validateUpdateTicket() {
    return this.validate([
      {
        field: 'title',
        location: 'body',
        type: 'string',
        minLength: 5,
        maxLength: 500
      },
      {
        field: 'content',
        location: 'body',
        type: 'string',
        minLength: 10,
        maxLength: 5000
      },
      {
        field: 'status',
        location: 'body',
        enum: ['open', 'in_progress', 'waiting_customer', 'resolved', 'closed']
      },
      {
        field: 'priority',
        location: 'body',
        enum: ['low', 'medium', 'high', 'urgent']
      }
    ]);
  }

  /**
   * チケット返信バリデーション
   */
  static validateTicketResponse() {
    return this.validate([
      {
        field: 'content',
        location: 'body',
        required: true,
        type: 'string',
        minLength: 1,
        maxLength: 5000
      },
      {
        field: 'is_internal',
        location: 'body',
        type: 'boolean'
      }
    ]);
  }

  /**
   * IDパラメータバリデーション
   */
  static validateIdParam() {
    return this.validate([
      {
        field: 'id',
        location: 'params',
        required: true,
        type: 'number',
        min: 1,
        custom: (value) => Validator.isInteger(value),
        customMessage: 'ID must be a positive integer'
      }
    ]);
  }

  /**
   * ページネーションバリデーション
   */
  static validatePagination() {
    return this.validate([
      {
        field: 'page',
        location: 'query',
        type: 'number',
        min: 1
      },
      {
        field: 'limit',
        location: 'query',
        type: 'number',
        min: 1,
        max: 100
      }
    ]);
  }

  /**
   * XSS攻撃チェック
   */
  static checkXSS() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const checkValue = (value: any): boolean => {
        if (typeof value === 'string') {
          if (Validator.hasDangerousContent(value)) {
            return false;
          }
        } else if (typeof value === 'object' && value !== null) {
          for (const key in value) {
            if (!checkValue(value[key])) {
              return false;
            }
          }
        }
        return true;
      };

      // body, query, paramsをチェック
      if (!checkValue(req.body) || !checkValue(req.query) || !checkValue(req.params)) {
        throw new AppError(
          'Dangerous content detected',
          400,
          'XSS_DETECTED'
        );
      }

      next();
    };
  }

  /**
   * SQLインジェクション攻撃チェック
   */
  static checkSQLInjection() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const checkValue = (value: any): boolean => {
        if (typeof value === 'string') {
          if (Validator.hasSQLInjectionPattern(value)) {
            return false;
          }
        } else if (typeof value === 'object' && value !== null) {
          for (const key in value) {
            if (!checkValue(value[key])) {
              return false;
            }
          }
        }
        return true;
      };

      // body, query, paramsをチェック
      if (!checkValue(req.body) || !checkValue(req.query) || !checkValue(req.params)) {
        throw new AppError(
          'SQL injection pattern detected',
          400,
          'SQL_INJECTION_DETECTED'
        );
      }

      next();
    };
  }

  /**
   * サニタイズミドルウェア
   */
  static sanitize() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const sanitizeValue = (value: any): any => {
        if (typeof value === 'string') {
          return Validator.sanitize(value);
        } else if (Array.isArray(value)) {
          return value.map(sanitizeValue);
        } else if (typeof value === 'object' && value !== null) {
          const sanitized: any = {};
          for (const key in value) {
            sanitized[key] = sanitizeValue(value[key]);
          }
          return sanitized;
        }
        return value;
      };

      // body, query, paramsをサニタイズ
      if (req.body) req.body = sanitizeValue(req.body);
      if (req.query) req.query = sanitizeValue(req.query);
      if (req.params) req.params = sanitizeValue(req.params);

      next();
    };
  }
}

// デフォルトエクスポート
export default ValidationMiddleware;
