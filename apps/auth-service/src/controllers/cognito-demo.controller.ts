import { Controller, Get, Post, UseGuards, Body, Param } from '@nestjs/common';
import { CognitoAuthGuard, OptionalCognitoAuthGuard, AdminGuard } from '../guards/cognito-auth.guard';
import { CurrentUser, CurrentUserId, CurrentUsername, CurrentUserEmail } from '../decorators/auth.decorator';
import { Logger } from '../utils/logger';

// ユーザー情報の型定義
interface UserInfo {
  id: string;
  username: string;
  email: string;
  given_name?: string;
  family_name?: string;
  full_name?: string;
}

@Controller('cognito-demo')
export class CognitoDemoController {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('CognitoDemoController');
  }

  /**
   * 認証不要のエンドポイント
   */
  @Get('public')
  getPublicInfo() {
    this.logger.info('Public endpoint accessed');
    return {
      message: 'This is a public endpoint',
      timestamp: new Date().toISOString(),
      data: {
        status: 'public',
        description: 'Anyone can access this endpoint',
      },
    };
  }

  /**
   * オプショナル認証のエンドポイント
   * 認証されている場合はユーザー情報を返す
   */
  @Get('optional')
  @UseGuards(OptionalCognitoAuthGuard)
  getOptionalInfo(@CurrentUser() user?: UserInfo) {
    this.logger.info('Optional auth endpoint accessed', {
      userId: user?.id,
      username: user?.username,
    });

    if (user) {
      return {
        message: 'Welcome back!',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          full_name: user.full_name,
        },
        timestamp: new Date().toISOString(),
      };
    } else {
      return {
        message: 'Welcome! Please sign in for personalized experience',
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * 認証必須のエンドポイント
   */
  @Get('protected')
  @UseGuards(CognitoAuthGuard)
  getProtectedInfo(@CurrentUser() user: UserInfo) {
    this.logger.info('Protected endpoint accessed', {
      userId: user.id,
      username: user.username,
    });

    return {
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
    };
  }

  /**
   * 管理者専用のエンドポイント
   */
  @Get('admin')
  @UseGuards(CognitoAuthGuard, AdminGuard)
  getAdminInfo(@CurrentUser() user: UserInfo) {
    this.logger.info('Admin endpoint accessed', {
      userId: user.id,
      username: user.username,
    });

    return {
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
    };
  }

  /**
   * ユーザー情報を取得するエンドポイント
   */
  @Get('profile')
  @UseGuards(CognitoAuthGuard)
  getUserProfile(
    @CurrentUser() user: UserInfo,
    @CurrentUserId() userId: string,
    @CurrentUsername() username: string,
    @CurrentUserEmail() email: string,
  ) {
    this.logger.info('User profile accessed', {
      userId: user.id,
      username: user.username,
    });

    return {
      message: 'User profile retrieved successfully',
      profile: {
        id: userId,
        username: username,
        email: email,
        given_name: user.given_name,
        family_name: user.family_name,
        full_name: user.full_name,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * ユーザー固有のデータを取得するエンドポイント
   */
  @Get('my-data')
  @UseGuards(CognitoAuthGuard)
  getMyData(@CurrentUser() user: UserInfo) {
    this.logger.info('User data accessed', {
      userId: user.id,
      username: user.username,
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

    return {
      message: 'User data retrieved successfully',
      user_id: user.id,
      data: mockData,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * ユーザー固有のデータを作成するエンドポイント
   */
  @Post('my-data')
  @UseGuards(CognitoAuthGuard)
  createMyData(
    @CurrentUser() user: UserInfo,
    @Body() data: any,
  ) {
    this.logger.info('User data created', {
      userId: user.id,
      username: user.username,
      dataType: typeof data,
    });

    // 実際の実装では、データベースにユーザー固有のデータを保存
    return {
      message: 'User data created successfully',
      user_id: user.id,
      created_data: data,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * 特定のユーザーのデータを取得するエンドポイント（管理者専用）
   */
  @Get('user/:userId/data')
  @UseGuards(CognitoAuthGuard, AdminGuard)
  getUserData(
    @CurrentUser() user: UserInfo,
    @Param('userId') targetUserId: string,
  ) {
    this.logger.info('Admin accessed user data', {
      adminId: user.id,
      adminUsername: user.username,
      targetUserId: targetUserId,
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

    return {
      message: 'User data retrieved by admin',
      admin_user: {
        id: user.id,
        username: user.username,
      },
      target_user_data: mockUserData,
      timestamp: new Date().toISOString(),
    };
  }
}

