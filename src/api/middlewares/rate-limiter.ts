/**
 * 速率限制中間件
 * 限制 API 請求速率
 */

import rateLimit from 'express-rate-limit';
import { Logger } from '@/utils/logger.js';
import { RATE_LIMIT_CONFIG } from '@/config/constants.js';

const logger = Logger.createLogger('RateLimiter');

/**
 * 創建速率限制中間件
 */
export function createRateLimiter() {
  logger.info('Creating rate limiter', {
    windowMs: RATE_LIMIT_CONFIG.WINDOW_MS,
    maxRequests: RATE_LIMIT_CONFIG.MAX_REQUESTS,
  });

  return rateLimit({
    windowMs: RATE_LIMIT_CONFIG.WINDOW_MS, // 15 分鐘
    max: RATE_LIMIT_CONFIG.MAX_REQUESTS, // 100 個請求
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true, // 在 `RateLimit-*` 頭中返回速率限制信息
    legacyHeaders: false, // 禁用 `X-RateLimit-*` 頭
    skip: (req) => {
      // 健康檢查請求不計入速率限制
      if (req.path === '/health') {
        return true;
      }
      return false;
    },
    handler: (req, res) => {
      logger.warn('Rate limit exceeded', {
        ip: req.ip,
        path: req.path,
      });

      res.status(429).json({
        code: 429,
        message: 'Too many requests, please try again later.',
        status: 'error',
        retryAfter: (req as any).rateLimit?.resetTime
          ? new Date((req as any).rateLimit.resetTime)
          : undefined,
      });
    },
  });
}

export default createRateLimiter;
