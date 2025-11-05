// ============================================
// 暗号化ユーティリティ
// ============================================

import crypto from 'crypto';
import bcrypt from 'bcrypt';

/**
 * AES-256-GCM による暗号化・復号化
 */
export class EncryptionService {
  private algorithm = 'aes-256-gcm';
  private keyLength = 32; // 256 bits
  private ivLength = 16;  // 128 bits
  private saltLength = 64;
  private tagLength = 16;
  private encryptionKey: Buffer;

  constructor() {
    // 環境変数から暗号化キーを取得
    const key = process.env.ENCRYPTION_KEY;
    
    if (!key) {
      throw new Error('ENCRYPTION_KEY environment variable is required');
    }

    // キーを適切な長さに変換
    this.encryptionKey = crypto
      .createHash('sha256')
      .update(key)
      .digest();
  }

  /**
   * データを暗号化
   * @param plainText 平文
   * @returns 暗号化されたデータ（Base64形式）
   */
  encrypt(plainText: string): string {
    try {
      // 初期化ベクトル（IV）を生成
      const iv = crypto.randomBytes(this.ivLength);

      // 暗号化器を作成
      const cipher = crypto.createCipheriv(
        this.algorithm,
        this.encryptionKey,
        iv
      );

      // データを暗号化
      let encrypted = cipher.update(plainText, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      // 認証タグを取得
      const authTag = cipher.getAuthTag();

      // IV + 認証タグ + 暗号化データを結合してBase64エンコード
      const result = Buffer.concat([
        iv,
        authTag,
        Buffer.from(encrypted, 'hex')
      ]);

      return result.toString('base64');

    } catch (error) {
      throw new Error(`Encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * データを復号化
   * @param encryptedData 暗号化されたデータ（Base64形式）
   * @returns 平文
   */
  decrypt(encryptedData: string): string {
    try {
      // Base64デコード
      const buffer = Buffer.from(encryptedData, 'base64');

      // IV、認証タグ、暗号化データを分離
      const iv = buffer.subarray(0, this.ivLength);
      const authTag = buffer.subarray(this.ivLength, this.ivLength + this.tagLength);
      const encrypted = buffer.subarray(this.ivLength + this.tagLength);

      // 復号化器を作成
      const decipher = crypto.createDecipheriv(
        this.algorithm,
        this.encryptionKey,
        iv
      );

      // 認証タグを設定
      decipher.setAuthTag(authTag);

      // データを復号化
      let decrypted = decipher.update(encrypted.toString('hex'), 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;

    } catch (error) {
      throw new Error(`Decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * パスワードをハッシュ化
   * @param password 平文パスワード
   * @returns ハッシュ化されたパスワード
   */
  async hashPassword(password: string): Promise<string> {
    const saltRounds = 12; // bcryptのコスト係数
    return bcrypt.hash(password, saltRounds);
  }

  /**
   * パスワードを検証
   * @param password 平文パスワード
   * @param hash ハッシュ化されたパスワード
   * @returns 検証結果
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * ランダムトークンを生成
   * @param length トークンの長さ（バイト数）
   * @returns ランダムトークン（16進数文字列）
   */
  generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * セキュアなランダム文字列を生成
   * @param length 文字列の長さ
   * @returns ランダム文字列（Base64 URL-safe）
   */
  generateSecureString(length: number = 32): string {
    return crypto
      .randomBytes(Math.ceil((length * 3) / 4))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '')
      .substring(0, length);
  }

  /**
   * データのハッシュを生成（SHA-256）
   * @param data データ
   * @returns ハッシュ値（16進数文字列）
   */
  hash(data: string): string {
    return crypto
      .createHash('sha256')
      .update(data)
      .digest('hex');
  }

  /**
   * HMAC署名を生成
   * @param data データ
   * @param secret シークレットキー
   * @returns HMAC署名（16進数文字列）
   */
  createHMAC(data: string, secret: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(data)
      .digest('hex');
  }

  /**
   * HMAC署名を検証
   * @param data データ
   * @param signature 署名
   * @param secret シークレットキー
   * @returns 検証結果
   */
  verifyHMAC(data: string, signature: string, secret: string): boolean {
    const expectedSignature = this.createHMAC(data, secret);
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  /**
   * メールアドレスをマスキング
   * 例: john.doe@example.com → j***@example.com
   */
  maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return '***@***';
    
    const maskedLocal = local.length > 1 
      ? local[0] + '*'.repeat(Math.min(local.length - 1, 3))
      : '*';
    
    return `${maskedLocal}@${domain}`;
  }

  /**
   * 電話番号をマスキング
   * 例: 09012345678 → 090****5678
   */
  maskPhoneNumber(phone: string): string {
    if (phone.length <= 4) return '****';
    
    const start = phone.substring(0, 3);
    const end = phone.substring(phone.length - 4);
    
    return `${start}****${end}`;
  }

  /**
   * クレジットカード番号をマスキング
   * 例: 4111111111111111 → 4111 **** **** 1111
   */
  maskCreditCard(cardNumber: string): string {
    const cleaned = cardNumber.replace(/\s/g, '');
    if (cleaned.length < 8) return '****';
    
    const first = cleaned.substring(0, 4);
    const last = cleaned.substring(cleaned.length - 4);
    
    return `${first} **** **** ${last}`;
  }
}

// シングルトンインスタンス
let encryptionServiceInstance: EncryptionService | null = null;

/**
 * EncryptionService のシングルトンインスタンスを取得
 */
export function getEncryptionService(): EncryptionService {
  if (!encryptionServiceInstance) {
    encryptionServiceInstance = new EncryptionService();
  }
  return encryptionServiceInstance;
}

// デフォルトエクスポート
export default getEncryptionService;
