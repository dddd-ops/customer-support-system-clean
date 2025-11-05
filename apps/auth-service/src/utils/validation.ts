// ============================================
// バリデーションユーティリティ
// ============================================

/**
 * バリデーションエラー
 */
export class ValidationError extends Error {
  public field: string;
  public value: any;

  constructor(message: string, field: string, value: any) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    this.value = value;
  }
}

/**
 * バリデーション結果
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

/**
 * バリデーションユーティリティ
 */
export class Validator {
  
  /**
   * メールアドレスの検証
   */
  static isEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * パスワードの強度検証
   * - 最低8文字
   * - 大文字・小文字・数字を含む
   * - 特殊文字を含む（オプション）
   */
  static isStrongPassword(password: string, requireSpecialChar: boolean = true): boolean {
    if (password.length < 8) return false;
    
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
    
    if (requireSpecialChar) {
      return hasUpperCase && hasLowerCase && hasNumber && hasSpecialChar;
    }
    
    return hasUpperCase && hasLowerCase && hasNumber;
  }

  /**
   * URLの検証
   */
  static isURL(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * UUIDの検証
   */
  static isUUID(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  /**
   * 電話番号の検証（日本の形式）
   */
  static isPhoneNumber(phone: string): boolean {
    // ハイフンあり・なし両方に対応
    const phoneRegex = /^(0\d{1,4}-\d{1,4}-\d{4}|0\d{9,10})$/;
    return phoneRegex.test(phone);
  }

  /**
   * 郵便番号の検証（日本の形式）
   */
  static isPostalCode(postalCode: string): boolean {
    const postalRegex = /^\d{3}-?\d{4}$/;
    return postalRegex.test(postalCode);
  }

  /**
   * 整数の検証（範囲指定可能）
   */
  static isInteger(value: any, min?: number, max?: number): boolean {
    const num = Number(value);
    
    if (!Number.isInteger(num)) return false;
    if (min !== undefined && num < min) return false;
    if (max !== undefined && num > max) return false;
    
    return true;
  }

  /**
   * 文字列長の検証
   */
  static isLength(str: string, min: number, max?: number): boolean {
    const length = str.length;
    
    if (length < min) return false;
    if (max !== undefined && length > max) return false;
    
    return true;
  }

  /**
   * 列挙型の検証
   */
  static isEnum<T>(value: any, enumValues: T[]): value is T {
    return enumValues.includes(value);
  }

  /**
   * 日付の検証
   */
  static isDate(date: any): boolean {
    if (date instanceof Date) {
      return !isNaN(date.getTime());
    }
    
    if (typeof date === 'string' || typeof date === 'number') {
      const parsed = new Date(date);
      return !isNaN(parsed.getTime());
    }
    
    return false;
  }

  /**
   * 配列の検証
   */
  static isArray(value: any, minLength?: number, maxLength?: number): boolean {
    if (!Array.isArray(value)) return false;
    
    if (minLength !== undefined && value.length < minLength) return false;
    if (maxLength !== undefined && value.length > maxLength) return false;
    
    return true;
  }

  /**
   * JSONの検証
   */
  static isJSON(str: string): boolean {
    try {
      JSON.parse(str);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * IPアドレスの検証（IPv4）
   */
  static isIPv4(ip: string): boolean {
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipv4Regex.test(ip)) return false;
    
    const parts = ip.split('.');
    return parts.every(part => {
      const num = parseInt(part, 10);
      return num >= 0 && num <= 255;
    });
  }

  /**
   * XSS対策：危険な文字列パターンの検出
   */
  static hasDangerousContent(str: string): boolean {
    const dangerousPatterns = [
      /<script[^>]*>.*?<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi, // onclick, onload など
      /<iframe/gi,
      /<object/gi,
      /<embed/gi
    ];
    
    return dangerousPatterns.some(pattern => pattern.test(str));
  }

  /**
   * SQLインジェクション対策：危険な文字列パターンの検出
   */
  static hasSQLInjectionPattern(str: string): boolean {
    const sqlPatterns = [
      /(\bOR\b|\bAND\b).*?=.*?/gi,
      /'\s*OR\s*'1'\s*=\s*'1/gi,
      /--/g,
      /;.*?(DROP|DELETE|INSERT|UPDATE|CREATE|ALTER|EXEC)/gi
    ];
    
    return sqlPatterns.some(pattern => pattern.test(str));
  }

  /**
   * HTMLエスケープ
   */
  static escapeHTML(str: string): string {
    const htmlEscapes: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;'
    };
    
    return str.replace(/[&<>"'/]/g, char => htmlEscapes[char]);
  }

  /**
   * サニタイズ：危険な文字を除去
   */
  static sanitize(str: string): string {
    // HTMLタグを除去
    let sanitized = str.replace(/<[^>]*>/g, '');
    
    // 制御文字を除去
    sanitized = sanitized.replace(/[\x00-\x1F\x7F]/g, '');
    
    return sanitized.trim();
  }

  /**
   * 複数のバリデーションルールを適用
   */
  static validate(
    value: any,
    rules: {
      field: string;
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
  ): ValidationResult {
    const errors: ValidationError[] = [];
    const { field, required, type, email, password, minLength, maxLength, min, max } = rules;

    // 必須チェック
    if (required && (value === undefined || value === null || value === '')) {
      errors.push(new ValidationError(`${field} is required`, field, value));
      return { valid: false, errors };
    }

    // 値が存在しない場合はここで終了
    if (value === undefined || value === null || value === '') {
      return { valid: true, errors: [] };
    }

    // 型チェック
    if (type) {
      const actualType = Array.isArray(value) ? 'array' : typeof value;
      if (actualType !== type) {
        errors.push(
          new ValidationError(
            `${field} must be of type ${type}`,
            field,
            value
          )
        );
      }
    }

    // メールアドレスチェック
    if (email && !this.isEmail(value)) {
      errors.push(
        new ValidationError(`${field} must be a valid email address`, field, value)
      );
    }

    // パスワード強度チェック
    if (password && !this.isStrongPassword(value)) {
      errors.push(
        new ValidationError(
          `${field} must be at least 8 characters and contain uppercase, lowercase, number, and special character`,
          field,
          value
        )
      );
    }

    // 文字列長チェック
    if (typeof value === 'string') {
      if (minLength !== undefined && value.length < minLength) {
        errors.push(
          new ValidationError(
            `${field} must be at least ${minLength} characters`,
            field,
            value
          )
        );
      }
      if (maxLength !== undefined && value.length > maxLength) {
        errors.push(
          new ValidationError(
            `${field} must be at most ${maxLength} characters`,
            field,
            value
          )
        );
      }
    }

    // 数値範囲チェック
    if (typeof value === 'number') {
      if (min !== undefined && value < min) {
        errors.push(
          new ValidationError(`${field} must be at least ${min}`, field, value)
        );
      }
      if (max !== undefined && value > max) {
        errors.push(
          new ValidationError(`${field} must be at most ${max}`, field, value)
        );
      }
    }

    // 列挙型チェック
    if (rules.enum && !rules.enum.includes(value)) {
      errors.push(
        new ValidationError(
          `${field} must be one of: ${rules.enum.join(', ')}`,
          field,
          value
        )
      );
    }

    // カスタムバリデーション
    if (rules.custom && !rules.custom(value)) {
      errors.push(
        new ValidationError(
          rules.customMessage || `${field} failed custom validation`,
          field,
          value
        )
      );
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

export default Validator;
