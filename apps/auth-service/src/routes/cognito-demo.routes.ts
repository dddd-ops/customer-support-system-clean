import { Router } from 'express';
import { cognitoAuthMiddleware, optionalCognitoAuthMiddleware, requireAdminMiddleware } from '../middleware/cognito-auth.middleware';
import { Logger } from '../utils/logger';

const router = Router();
const logger = new Logger('CognitoDemoRoutes');

/**
 * 認証不要のエンドポイント
 */
router.get('/public', (req, res) => {
  logger.info('Public endpoint accessed', {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  res.json({
    message: 'This is a public endpoint',
    timestamp: new Date().toISOString(),
    data: {
      status: 'public',
      description: 'Anyone can access this endpoint',
    },
  });
});

/**
 * オプショナル認証のエンドポイント
 * 認証されている場合はユーザー情報を返す
 */
router.get('/optional', optionalCognitoAuthMiddleware, (req, res) => {
  const user = req.user;

  logger.info('Optional auth endpoint accessed', {
    userId: user?.id,
    username: user?.username,
    ip: req.ip,
  });

  if (user) {
    res.json({
      message: 'Welcome back!',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
      },
      timestamp: new Date().toISOString(),
    });
  } else {
    res.json({
      message: 'Welcome! Please sign in for personalized experience',
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * 認証必須のエンドポイント
 */
router.get('/protected', cognitoAuthMiddleware, (req, res) => {
  const user = req.user!;

  logger.info('Protected endpoint accessed', {
    userId: user.id,
    username: user.username,
    ip: req.ip,
  });

  res.json({
    message: 'This is a protected endpoint',
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
    },
    timestamp: new Date().toISOString(),
    data: {
      status: 'protected',
      description: 'Only authenticated users can access this endpoint',
    },
  });
});

/**
 * 管理者専用のエンドポイント
 */
router.get('/admin', cognitoAuthMiddleware, requireAdminMiddleware, (req, res) => {
  const user = req.user!;

  logger.info('Admin endpoint accessed', {
    userId: user.id,
    username: user.username,
    ip: req.ip,
  });

  res.json({
    message: 'This is an admin-only endpoint',
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
    },
    timestamp: new Date().toISOString(),
    data: {
      status: 'admin',
      description: 'Only admin users can access this endpoint',
      admin_features: [
        'User management',
        'System configuration',
        'Analytics dashboard',
        'Security settings',
      ],
    },
  });
});

/**
 * ユーザー情報を取得するエンドポイント
 */
router.get('/profile', cognitoAuthMiddleware, (req, res) => {
  const user = req.user!;

  logger.info('User profile accessed', {
    userId: user.id,
    username: user.username,
    ip: req.ip,
  });

  res.json({
    message: 'User profile retrieved successfully',
    profile: {
      id: user.id,
      username: user.username,
      email: user.email,
      given_name: user.given_name,
      family_name: user.family_name,
      full_name: user.full_name,
    },
    timestamp: new Date().toISOString(),
  });
});

/**
 * ユーザー固有のデータを取得するエンドポイント
 */
router.get('/my-data', cognitoAuthMiddleware, (req, res) => {
  const user = req.user!;

  logger.info('User data accessed', {
    userId: user.id,
    username: user.username,
    ip: req.ip,
  });

  // 実際の実装では、データベースからユーザー固有のデータを取得
  const mockData = {
    tickets: [
      { id: 1, title: 'Sample Ticket 1', status: 'open' },
      { id: 2, title: 'Sample Ticket 2', status: 'closed' },
    ],
    preferences: {
      theme: 'light',
      notifications: true,
      language: 'ja',
    },
    statistics: {
      total_tickets: 2,
      resolved_tickets: 1,
      satisfaction_score: 4.5,
    },
  };

  res.json({
    message: 'User data retrieved successfully',
    user_id: user.id,
    data: mockData,
    timestamp: new Date().toISOString(),
  });
});

/**
 * ユーザー固有のデータを作成するエンドポイント
 */
router.post('/my-data', cognitoAuthMiddleware, (req, res) => {
  const user = req.user!;

  logger.info('User data created', {
    userId: user.id,
    username: user.username,
    dataType: typeof req.body,
    ip: req.ip,
  });

  // 実際の実装では、データベースにユーザー固有のデータを保存
  res.json({
    message: 'User data created successfully',
    user_id: user.id,
    created_data: req.body,
    timestamp: new Date().toISOString(),
  });
});

/**
 * 特定のユーザーのデータを取得するエンドポイント（管理者専用）
 */
router.get('/user/:userId/data', cognitoAuthMiddleware, requireAdminMiddleware, (req, res) => {
  const user = req.user!;
  const targetUserId = req.params.userId;

  logger.info('Admin accessed user data', {
    adminId: user.id,
    adminUsername: user.username,
    targetUserId: targetUserId,
    ip: req.ip,
  });

  // 実際の実装では、データベースから指定されたユーザーのデータを取得
  const mockUserData = {
    user_id: targetUserId,
    tickets: [
      { id: 1, title: 'User Ticket 1', status: 'open' },
      { id: 2, title: 'User Ticket 2', status: 'in_progress' },
    ],
    last_login: new Date().toISOString(),
    account_status: 'active',
  };

  res.json({
    message: 'User data retrieved by admin',
    admin_user: {
      id: user.id,
      username: user.username,
    },
    target_user_data: mockUserData,
    timestamp: new Date().toISOString(),
  });
});

export default router;

