/**
 * Gemini Web Crawler - 主入口文件
 * Phase 5: Express API 服務器實現
 */

import express from 'express';
import { Logger } from '@/utils/logger.js';
import config from '@/config/env.js';
import {
  GEMINI_URL,
  API_PORT,
  LOG_LEVEL,
  TIMEOUTS,
} from '@/config/constants.js';
import BrowserManager from '@/core/browser-manager.js';
import SessionManager from '@/core/session-manager.js';
import { GeminiCrawler } from '@/core/gemini-crawler.js';
import { RequestQueue } from '@/core/request-queue.js';
import { StorageManager } from '@/storage/storage-manager.js';
import { createConversationRoutes } from '@/api/routes/conversations.routes.js';
import { createChatRoutes } from '@/api/routes/chat.routes.js';
import { createModelsRoutes } from '@/api/routes/models.routes.js';
import { createHealthRoutes, setServerStartTime } from '@/api/routes/health.routes.js';
import { createRateLimiter } from '@/api/middlewares/rate-limiter.js';
import { validateContentType, validateJSONBody } from '@/api/middlewares/validator.js';
import { errorHandler, notFoundHandler, asyncHandler } from '@/api/middlewares/error-handler.js';

const logger = Logger.createLogger('main');

/**
 * 應用類
 */
class GeminiAPIApp {
  private app: express.Application;
  private server: any = null;
  private browserManager: BrowserManager;
  private sessionManager: SessionManager | null = null;
  private geminiCrawler: GeminiCrawler | null = null;
  private requestQueue: RequestQueue | null = null;
  private storageManager: StorageManager;

  constructor() {
    this.app = express();
    this.browserManager = BrowserManager.getInstance();
    this.storageManager = new StorageManager();
  }

  /**
   * 初始化應用
   */
  async initialize(): Promise<void> {
    try {
      logger.info('Initializing Gemini Web Crawler API Server');
      logger.info(`Node environment: ${config.nodeEnv}`);
      logger.info(`Log level: ${LOG_LEVEL}`);
      logger.info(`API port: ${API_PORT}`);
      logger.info(`Gemini URL: ${GEMINI_URL}`);

      // 顯示超時配置
      logger.debug('Timeout configuration', {
        requestTimeout: TIMEOUTS.REQUEST_TIMEOUT,
        sessionTimeout: TIMEOUTS.SESSION_TIMEOUT,
        pageLoadTimeout: TIMEOUTS.PAGE_LOAD_TIMEOUT,
      });

      // 初始化存儲
      await this.storageManager.initialize();
      logger.info('Storage initialized');

      // 初始化瀏覽器
      await this.browserManager.initialize();
      logger.info('Browser initialized');

      // 創建爬蟲實例
      this.geminiCrawler = new GeminiCrawler();
      const browser = this.browserManager.getBrowser();
      const page = await browser.newPage();
      await this.geminiCrawler.initialize(page);
      logger.info('Gemini crawler initialized');

      // 創建會話管理器
      this.sessionManager = new SessionManager();
      logger.info('Session manager initialized');

      // 創建請求隊列
      this.requestQueue = new RequestQueue();
      logger.info('Request queue initialized');

      logger.info('Initialization complete');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to initialize application', {
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 配置 Express 應用
   */
  private setupExpress(): void {
    logger.info('Setting up Express application');

    // Body 解析中間件
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // 速率限制
    this.app.use(createRateLimiter());

    // 請求驗證中間件
    this.app.use(validateContentType);

    // JSON 解析錯誤處理
    this.app.use(validateJSONBody);

    // 健康檢查路由（無速率限制）
    const healthRoutes = createHealthRoutes(this.requestQueue || undefined);
    this.app.use(healthRoutes);

    // API 路由 (v1)
    if (this.geminiCrawler && this.storageManager) {
      const conversationStore = this.storageManager.getConversationStore();

      // 聊天路由
      const chatRoutes = createChatRoutes(this.geminiCrawler, conversationStore);
      this.app.use(chatRoutes);

      // 模型路由
      const modelsRoutes = createModelsRoutes();
      this.app.use(modelsRoutes);

      // 對話管理路由
      const conversationRoutes = createConversationRoutes(conversationStore);
      this.app.use(conversationRoutes);
    }

    // 404 處理
    this.app.use(notFoundHandler);

    // 全局錯誤處理（必須在最後）
    this.app.use(errorHandler);

    logger.info('Express application setup complete');
  }

  /**
   * 啟動服務器
   */
  async start(): Promise<void> {
    try {
      // 初始化應用
      await this.initialize();

      // 配置 Express
      this.setupExpress();

      // 設置服務器啟動時間
      setServerStartTime(Date.now());

      // 啟動 HTTP 服務器
      this.server = this.app.listen(API_PORT, () => {
        logger.info(`API Server listening on port ${API_PORT}`);
        logger.info(`Health check: GET http://localhost:${API_PORT}/health`);
        logger.info(`Chat API: POST http://localhost:${API_PORT}/v1/models/{model}:generateContent`);
      });

      // 設置優雅關閉
      this.setupGracefulShutdown();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to start application', {
        error: errorMsg,
      });
      process.exit(1);
    }
  }

  /**
   * 設置優雅關閉
   */
  private setupGracefulShutdown(): void {
    const shutdown = async (signal: string) => {
      logger.info(`${signal} signal received: closing HTTP server`);

      // 關閉 HTTP 服務器
      if (this.server) {
        this.server.close(async () => {
          logger.info('HTTP server closed');

          // 清理資源
          try {
            if (this.geminiCrawler) {
              await this.geminiCrawler.cleanup();
              logger.info('Gemini crawler cleaned up');
            }

            if (this.browserManager) {
              await this.browserManager.cleanup();
              logger.info('Browser cleaned up');
            }

            logger.info('Application shutdown complete');
            process.exit(0);
          } catch (cleanupError) {
            const errorMsg = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
            logger.error('Error during shutdown cleanup', { error: errorMsg });
            process.exit(1);
          }
        });

        // 設定關閉超時
        setTimeout(() => {
          logger.error('Forced shutdown after 30 seconds');
          process.exit(1);
        }, 30000);
      } else {
        process.exit(0);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  }

  /**
   * 獲取 Express 應用
   */
  getApp(): express.Application {
    return this.app;
  }
}

/**
 * 全局應用實例
 */
let appInstance: GeminiAPIApp | null = null;

/**
 * 獲取應用實例
 */
function getAppInstance(): GeminiAPIApp {
  if (!appInstance) {
    appInstance = new GeminiAPIApp();
  }
  return appInstance;
}

/**
 * 啟動應用
 */
async function start(): Promise<void> {
  const app = getAppInstance();
  await app.start();
}

// 處理未捕獲的異常
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
  });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});

// 如果直接運行此文件，啟動應用
if (process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js')) {
  start();
}

// 導出核心模塊供外部使用
export { start, getAppInstance, GeminiAPIApp };
export { default as BrowserManager } from '@/core/browser-manager.js';
export { default as SessionManager } from '@/core/session-manager.js';
export type { SessionState } from '@/core/session-manager.js';
export { GeminiCrawler } from '@/core/gemini-crawler.js';
export type { SendMessageOptions, SendMultimodalMessageOptions } from '@/core/gemini-crawler.js';
export { RequestQueue, RequestStatus } from '@/core/request-queue.js';
export type { QueueRequest, QueueStatus } from '@/core/request-queue.js';
export { retryWithBackoff, retryWithTimeout, isRetryableError } from '@/utils/retry.js';
export { RetryableError, NonRetryableError } from '@/utils/retry.js';
export { MultimodalService } from '@/services/multimodal-service.js';
export type { ProcessImageResult } from '@/services/multimodal-service.js';

// 導出存儲模塊
export { FileStorage, fileStorage } from '@/storage/file-storage.js';
export { ConversationStore } from '@/storage/conversation-store.js';
export { SessionStore } from '@/storage/session-store.js';
export { StorageManager, storageManager } from '@/storage/storage-manager.js';

// 導出 API 路由工廠
export { createConversationRoutes } from '@/api/routes/conversations.routes.js';
export { createChatRoutes } from '@/api/routes/chat.routes.js';
export { createModelsRoutes } from '@/api/routes/models.routes.js';
export { createHealthRoutes } from '@/api/routes/health.routes.js';
