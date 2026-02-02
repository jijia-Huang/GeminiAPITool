/**
 * Gemini Web Crawler - 主入口文件
 * Phase 1: 項目初始化
 */

import { Logger } from '@/utils/logger.js';
import config from '@/config/env.js';
import {
  GEMINI_URL,
  API_PORT,
  LOG_LEVEL,
  TIMEOUTS,
} from '@/config/constants.js';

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

export { initialize, start };
