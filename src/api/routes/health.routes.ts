/**
 * 健康檢查 API 路由
 * 提供系統狀態和各組件健康狀況
 */

import express, { Router, Request, Response } from 'express';
import { Logger } from '@/utils/logger.js';
import BrowserManager from '@/core/browser-manager.js';
import { RequestQueue } from '@/core/request-queue.js';
import { HealthCheckResponseSchema } from '@/api/schemas/chat-schemas.js';

const logger = Logger.createLogger('HealthRoutes');

/**
 * 跟蹤服務器啟動時間
 */
let serverStartTime = Date.now();

/**
 * 最後驗證會話的時間
 */
let lastSessionVerification = new Date().toISOString();

/**
 * 選擇器驗證問題
 */
let selectorIssues: string[] = [];

/**
 * 創建健康檢查路由
 */
export function createHealthRoutes(
  requestQueue?: RequestQueue
): Router {
  const router = express.Router();

  /**
   * GET /health
   * 系統健康檢查端點
   */
  router.get('/health', async (req: Request, res: Response) => {
    try {
      logger.debug('Health check requested');

      const browserManager = BrowserManager.getInstance();
      const now = Date.now();
      const uptime = now - serverStartTime;

      // 檢查瀏覽器狀態
      const browserReady = browserManager.isInitialized();

      // 檢查隊列狀態
      let queuePending = 0;
      let queueMaxSize = 100;

      if (requestQueue) {
        queuePending = requestQueue.getQueueSize();
        queueMaxSize = requestQueue.getMaxSize();
      }

      // 決定整體狀態
      let overallStatus: 'ok' | 'degraded' | 'error' = 'ok';

      if (!browserReady) {
        overallStatus = 'degraded';
      }

      if (queuePending > queueMaxSize * 0.8) {
        overallStatus = 'degraded';
      }

      // 構建健康檢查響應
      const healthResponse = {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        components: {
          browser: {
            ready: browserReady,
            uptime_ms: uptime,
          },
          session: {
            valid: browserReady,
            last_verified: lastSessionVerification,
          },
          selectors: {
            valid: selectorIssues.length === 0,
            issues: selectorIssues,
          },
          queue: {
            pending: queuePending,
            max_size: queueMaxSize,
          },
        },
      };

      // 驗證響應格式
      const validated = HealthCheckResponseSchema.parse(healthResponse);

      logger.info('Health check completed', {
        status: overallStatus,
        browserReady,
        queuePending,
      });

      // 根據狀態設置 HTTP 狀態碼
      const statusCode = overallStatus === 'degraded' ? 503 : 200;
      res.status(statusCode).json(validated);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Health check failed', { error: errorMsg });

      res.status(503).json({
        status: 'error',
        timestamp: new Date().toISOString(),
        components: {
          browser: {
            ready: false,
          },
          session: {
            valid: false,
          },
          selectors: {
            valid: false,
            issues: ['Health check failed'],
          },
          queue: {
            pending: 0,
            max_size: 100,
          },
        },
        error: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
      });
    }
  });

  /**
   * POST /health/browser/ready
   * 設置瀏覽器就緒狀態（內部端點）
   */
  router.post('/health/browser/ready', (req: Request, res: Response) => {
    try {
      const { ready } = req.body;

      if (typeof ready !== 'boolean') {
        res.status(400).json({
          code: 400,
          message: 'ready must be a boolean',
          status: 'error',
        });
        return;
      }

      logger.info('Browser status updated', { ready });

      res.json({
        code: 200,
        message: 'Browser status updated',
        status: 'success',
        data: { ready },
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to update browser status', { error: errorMsg });

      res.status(500).json({
        code: 500,
        message: 'Failed to update browser status',
        status: 'error',
      });
    }
  });

  /**
   * POST /health/session/verify
   * 驗證會話狀態（內部端點）
   */
  router.post('/health/session/verify', (req: Request, res: Response) => {
    try {
      lastSessionVerification = new Date().toISOString();

      logger.info('Session verified', {
        timestamp: lastSessionVerification,
      });

      res.json({
        code: 200,
        message: 'Session verified',
        status: 'success',
        data: {
          verified: true,
          timestamp: lastSessionVerification,
        },
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to verify session', { error: errorMsg });

      res.status(500).json({
        code: 500,
        message: 'Failed to verify session',
        status: 'error',
      });
    }
  });

  /**
   * POST /health/selectors/issues
   * 報告選擇器問題（內部端點）
   */
  router.post('/health/selectors/issues', (req: Request, res: Response) => {
    try {
      const { issues } = req.body;

      if (!Array.isArray(issues)) {
        res.status(400).json({
          code: 400,
          message: 'issues must be an array',
          status: 'error',
        });
        return;
      }

      selectorIssues = issues;

      logger.warn('Selector issues reported', {
        issueCount: issues.length,
        issues,
      });

      res.json({
        code: 200,
        message: 'Selector issues recorded',
        status: 'success',
        data: {
          issueCount: issues.length,
        },
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to record selector issues', { error: errorMsg });

      res.status(500).json({
        code: 500,
        message: 'Failed to record selector issues',
        status: 'error',
      });
    }
  });

  return router;
}

/**
 * 更新服務器啟動時間
 */
export function setServerStartTime(time: number): void {
  serverStartTime = time;
}

export default createHealthRoutes;
