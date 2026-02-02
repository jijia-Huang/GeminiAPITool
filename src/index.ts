/**
 * Gemini Web Crawler - 主入口文件
 * Phase 2: 核心基礎設施
 */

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

const logger = Logger.createLogger('main');

/**
 * 應用初始化
 */
async function initialize(): Promise<void> {
  logger.info('Initializing Gemini Web Crawler');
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

  logger.info('Initialization complete');
}

/**
 * 應用啟動
 */
async function start(): Promise<void> {
  try {
    await initialize();
    logger.info('Application started successfully');
  } catch (error) {
    logger.error('Failed to start application', {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
  }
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

// 優雅關閉
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  process.exit(0);
});

// 啟動應用
start();

// 導出核心模塊供外部使用
export { initialize, start };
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
