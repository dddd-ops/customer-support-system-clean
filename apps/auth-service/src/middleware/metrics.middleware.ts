// ============================================
// メトリクス記録ミドルウェア
// ============================================

import { Request, Response, NextFunction } from 'express';
import { metricsService } from '../services/metrics.service';

export const metricsMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const startedAt = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - startedAt;
    metricsService.recordRequest(res.statusCode, duration);
  });
  next();
};






