import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { Logger } from '../utils/logger';

// AWS Cognito JWT検証サービス
export class CognitoJwtService {
  private verifier: any;
  private logger: Logger;

  constructor() {
    this.logger = new Logger('CognitoJwtService');
    this.initializeVerifier();
  }

  private initializeVerifier() {
    try {
      // AWS Cognito JWT検証器を初期化
      this.verifier = CognitoJwtVerifier.create({
        userPoolId: process.env.AWS_COGNITO_USER_POOL_ID || 'ap-northeast-1_N1tJXbg2w',
        tokenUse: 'access', // access tokenを検証
        clientId: process.env.AWS_COGNITO_CLIENT_ID || '6h59k4u23covrtm9bvf2ga4j3i',
      });

      this.logger.info('Cognito JWT verifier initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize Cognito JWT verifier:', error);
      throw error;
    }
  }

  /**
   * JWTトークンを検証し、ユーザー情報を返す
   */
  async verifyToken(token: string): Promise<any> {
    try {
      // Bearerトークンから実際のトークンを抽出
      const cleanToken = token.replace(/^Bearer\s+/i, '');
      
      // JWTトークンを検証
      const payload = await this.verifier.verify(cleanToken);
      
      this.logger.info('JWT token verified successfully', {
        sub: payload.sub,
        username: payload.username,
        token_use: payload.token_use,
      });

      return {
        sub: payload.sub,
        username: payload.username,
        email: payload.email,
        given_name: payload.given_name,
        family_name: payload.family_name,
        token_use: payload.token_use,
        client_id: payload.client_id,
        scope: payload.scope,
        auth_time: payload.auth_time,
        exp: payload.exp,
        iat: payload.iat,
        iss: payload.iss,
        jti: payload.jti,
        origin_jti: payload.origin_jti,
      };
    } catch (error) {
      this.logger.error('JWT token verification failed:', {
        error: error.message,
        token: token.substring(0, 20) + '...', // セキュリティのためトークンの一部のみログ
      });
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * トークンが有効かどうかをチェック
   */
  async isTokenValid(token: string): Promise<boolean> {
    try {
      await this.verifyToken(token);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * トークンからユーザーIDを取得
   */
  async getUserId(token: string): Promise<string> {
    const payload = await this.verifyToken(token);
    return payload.sub;
  }

  /**
   * トークンからユーザー名を取得
   */
  async getUsername(token: string): Promise<string> {
    const payload = await this.verifyToken(token);
    return payload.username;
  }

  /**
   * トークンからメールアドレスを取得
   */
  async getEmail(token: string): Promise<string> {
    const payload = await this.verifyToken(token);
    return payload.email;
  }

  /**
   * トークンからユーザー情報を取得
   */
  async getUserInfo(token: string): Promise<{
    id: string;
    username: string;
    email: string;
    given_name?: string;
    family_name?: string;
    full_name?: string;
  }> {
    const payload = await this.verifyToken(token);
    
    return {
      id: payload.sub,
      username: payload.username,
      email: payload.email,
      given_name: payload.given_name,
      family_name: payload.family_name,
      full_name: payload.given_name && payload.family_name 
        ? `${payload.given_name} ${payload.family_name}` 
        : payload.username,
    };
  }
}

// シングルトンインスタンス
export const cognitoJwtService = new CognitoJwtService();

