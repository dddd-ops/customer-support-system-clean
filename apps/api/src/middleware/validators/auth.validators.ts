// ============================================
// 認証関連のバリデーションスキーマ
// ============================================

import { z } from 'zod';

/**
 * ログインリクエストのバリデーションスキーマ
 */
export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  remember_me: z.boolean().optional(),
  device_info: z.object({
    device_type: z.enum(['desktop', 'mobile', 'tablet']).optional(),
    os: z.string().optional(),
    browser: z.string().optional()
  }).optional()
});

/**
 * リフレッシュトークンリクエストのバリデーションスキーマ
 */
export const refreshTokenSchema = z.object({
  refresh_token: z.string().min(1, 'Refresh token is required')
});

/**
 * パスワード変更リクエストのバリデーションスキーマ
 */
export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      'Password must contain at least one lowercase letter, one uppercase letter, and one number'
    ),
  confirm_password: z.string()
}).refine(
  (data) => data.new_password === data.confirm_password,
  {
    message: "Passwords don't match",
    path: ['confirm_password']
  }
);

/**
 * プロフィール更新リクエストのバリデーションスキーマ
 */
export const updateProfileSchema = z.object({
  profile: z.object({
    first_name: z.string().min(1).max(50).optional(),
    last_name: z.string().min(1).max(50).optional(),
    phone: z.string().optional(),
    avatar_url: z.string().url().optional()
  }).optional(),
  preferences: z.object({
    notifications: z.object({
      email: z.boolean().optional(),
      in_app: z.boolean().optional()
    }).optional(),
    theme: z.enum(['light', 'dark', 'auto']).optional(),
    language: z.string().optional()
  }).optional()
});

/**
 * ユーザー登録リクエストのバリデーションスキーマ
 */
export const registerSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      'Password must contain at least one lowercase letter, one uppercase letter, and one number'
    ),
  confirm_password: z.string(),
  first_name: z.string().min(1, 'First name is required').max(50),
  last_name: z.string().min(1, 'Last name is required').max(50),
  company_name: z.string().min(1).max(255).optional(),
  phone: z.string().optional(),
  terms_accepted: z.boolean().refine((val) => val === true, {
    message: 'You must accept the terms and conditions'
  })
}).refine(
  (data) => data.password === data.confirm_password,
  {
    message: "Passwords don't match",
    path: ['confirm_password']
  }
);

/**
 * パスワードリセット要求のバリデーションスキーマ
 */
export const requestPasswordResetSchema = z.object({
  email: z.string().email('Invalid email format')
});

/**
 * パスワードリセット実行のバリデーションスキーマ
 */
export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  new_password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      'Password must contain at least one lowercase letter, one uppercase letter, and one number'
    ),
  confirm_password: z.string()
}).refine(
  (data) => data.new_password === data.confirm_password,
  {
    message: "Passwords don't match",
    path: ['confirm_password']
  }
);

/**
 * メールアドレス確認のバリデーションスキーマ
 */
export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required')
});

/**
 * 2要素認証設定のバリデーションスキーマ
 */
export const setup2FASchema = z.object({
  password: z.string().min(1, 'Password is required for 2FA setup')
});

/**
 * 2要素認証検証のバリデーションスキーマ
 */
export const verify2FASchema = z.object({
  code: z.string()
    .length(6, '2FA code must be exactly 6 digits')
    .regex(/^\d{6}$/, '2FA code must contain only numbers')
});

/**
 * 型定義のエクスポート
 */
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type Setup2FAInput = z.infer<typeof setup2FASchema>;
export type Verify2FAInput = z.infer<typeof verify2FASchema>;

