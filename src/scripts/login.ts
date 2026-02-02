/**
 * 登錄腳本
 * 首次 headful 登錄流程
 * 可通過 npm run start:login 執行
 */

import { Logger } from '@/utils/logger.js';
import BrowserManager from '@/core/browser-manager.js';
import SessionManager from '@/core/session-manager.js';
import { GEMINI_URL, TIMEOUTS } from '@/config/constants.js';

const logger = Logger.createLogger('login-script');

/**
 * 登錄脚本主函數
 */
async function runLogin(): Promise<void> {
  let browserManager: BrowserManager | null = null;
  let sessionManager: SessionManager | null = null;

  try {
    logger.info('Starting Gemini login flow');
    logger.info('Setting headful mode for user interaction');

    // 設置 headful 模式
    process.env.HEADFUL = 'true';

    // 初始化 BrowserManager
    browserManager = BrowserManager.getInstance();
    await browserManager.initialize();

    // 初始化 SessionManager
    sessionManager = new SessionManager(30); // 30 天有效期

    // 創建頁面
    logger.info('Creating browser page');
    const page = await browserManager.createPage();

    try {
      // 檢查是否已有有效的會話
      const existingSession = await sessionManager.loadSession();
      if (existingSession) {
        logger.info('Found existing session, attempting to recover');
        try {
          await sessionManager.recoverCookies(page, existingSession);
          logger.info('Attempting to validate recovered session');

          const isValid = await sessionManager.validateSession(page);
          if (isValid) {
            logger.info('Session is still valid, skipping login');
            return;
          } else {
            logger.warn('Existing session is invalid, proceeding with fresh login');
          }
        } catch (error) {
          logger.warn('Failed to recover session, proceeding with fresh login');
        }
      }

      // 導航到 Gemini
      logger.info(`Navigating to ${GEMINI_URL}`);
      await page.goto(GEMINI_URL, {
        waitUntil: 'networkidle2',
        timeout: TIMEOUTS.PAGE_LOAD_TIMEOUT,
      });

      logger.info('Please complete the login in the browser window');
      logger.info(`Page URL: ${page.url()}`);

      // 等待登錄完成
      // 超時設置為 30 分鐘
      const loginTimeout = 30 * 60 * 1000;
      const pollInterval = 2000; // 每 2 秒檢查一次
      const startTime = Date.now();

      let loggedIn = false;
      let lastLog = 0;

      while (!loggedIn && (Date.now() - startTime) < loginTimeout) {
        // 定期输出状态
        if (Date.now() - lastLog > 10000) {
          const elapsedMinutes = Math.round((Date.now() - startTime) / 1000 / 60);
          logger.info(`Waiting for login... (${elapsedMinutes} minutes elapsed)`);
          lastLog = Date.now();
        }

        // 檢查是否已登錄
        loggedIn = await page.evaluate(() => {
          // 檢查多個登錄完成的標誌
          const indicators = [
            // 檢查 Gemini 界面的特定元素
            document.querySelector('[role="main"][aria-label*="Gemini"]'),
            document.querySelector('div[role="main"]'),
            document.querySelector('[aria-label*="compose"]'),
            // 檢查 URL
            window.location.pathname.includes('/app') &&
              !window.location.pathname.includes('login'),
          ];

          return indicators.some(indicator =>
            typeof indicator === 'string'
              ? indicator !== ''
              : indicator !== null
          );
        });

        if (!loggedIn) {
          await new Promise(resolve => setTimeout(resolve, pollInterval));
        }
      }

      if (!loggedIn) {
        const timeoutMinutes = Math.round(loginTimeout / 1000 / 60);
        throw new Error(
          `Login timeout after ${timeoutMinutes} minutes. Please try again.`
        );
      }

      logger.info('Login detected! Extracting and saving session');

      // 等待一些頁面元素加載完全
      await new Promise(resolve => setTimeout(resolve, 2000));

      // 提取會話數據
      const sessionData = await sessionManager.extractSessionData(page);

      // 保存會話
      await sessionManager.saveSession(
        sessionData.cookies,
        sessionData.localStorage,
        sessionData.userAgent,
        'user@gmail.com' // 預留位置，實際用戶郵箱可從頁面提取
      );

      logger.info('Session saved successfully');
      logger.info('Login flow completed');
      logger.info(`Session saved to: ${sessionManager.getSessionFilePath()}`);

    } finally {
      // 關閉頁面
      try {
        await page.close();
      } catch (error) {
        logger.warn('Failed to close page gracefully');
      }
    }

  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error(`Login script failed: ${errorMsg}`, {
      error: errorMsg,
    });
    process.exit(1);
  } finally {
    // 關閉瀏覽器
    if (browserManager) {
      try {
        await browserManager.cleanup();
      } catch (error) {
        logger.warn('Failed to cleanup browser');
      }
    }
  }
}

// 執行登錄腳本
runLogin().catch((error) => {
  logger.error('Unhandled error in login script', {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
