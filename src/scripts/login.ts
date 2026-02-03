/**
 * 登錄腳本 - 使用 Puppeteer
 * 等待用戶手動登入後按 Enter 保存會話
 */

import readline from 'readline';
import { Logger } from '@/utils/logger.js';
import BrowserManager from '@/core/browser-manager.js';
import SessionManager from '@/core/session-manager.js';
import { GEMINI_URL } from '@/config/constants.js';

const logger = Logger.createLogger('login-script');

async function runLogin(): Promise<void> {
  let browserManager: BrowserManager | null = null;

  try {
    logger.info('');
    logger.info('═══════════════════════════════════════');
    logger.info('啟動 Puppeteer 瀏覽器...');
    logger.info('═══════════════════════════════════════');
    logger.info('');

    // 初始化瀏覽器
    browserManager = BrowserManager.getInstance();
    await browserManager.initialize();
    logger.info('✅ 瀏覽器已啟動');

    // 建立新分頁
    const page = await browserManager.createPage();
    logger.info('✅ 新分頁已建立');

    // 導航到 Gemini
    logger.info('正在導航到 Gemini...');
    try {
      await page.goto(GEMINI_URL, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });
      logger.info('✅ 已導航到 Gemini');
    } catch (gotoError) {
      const errorMsg = (gotoError as Error).message;
      logger.warn(`導航時出現警告: ${errorMsg}，但繼續進行`);
    }

    logger.info('');
    logger.info('═══════════════════════════════════════');
    logger.info('請在瀏覽器中手動登入您的 Google 帳號');
    logger.info('登入完成後，按 Enter 鍵保存會話');
    logger.info('按 Ctrl+C 取消');
    logger.info('═══════════════════════════════════════');
    logger.info('');

    // 建立 readline 介面等待用戶輸入
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    // 等待 Enter 鍵
    await new Promise<void>((resolve) => {
      rl.on('line', () => {
        rl.close();
        resolve();
      });
    });

    logger.info('');
    logger.info('正在保存會話...');

    // 提取會話數據
    const sessionManager = new SessionManager();
    const sessionState = await sessionManager.extractSessionData(page, 'user@gmail.com');

    // 保存會話
    await sessionManager.saveSession(
      sessionState.cookies,
      sessionState.localStorage,
      sessionState.userAgent,
      'user@gmail.com'
    );

    logger.info('✅ 會話已保存');
    logger.info('');
    logger.info('正在關閉瀏覽器...');

    // 關閉瀏覽器
    await browserManager.cleanup();
    logger.info('✅ 瀏覽器已關閉');
    logger.info('');
    logger.info('═══════════════════════════════════════');
    logger.info('登錄完成！');
    logger.info('═══════════════════════════════════════');

    process.exit(0);

  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error('錯誤', { error: errorMsg });

    // 嘗試關閉瀏覽器
    if (browserManager) {
      try {
        await browserManager.cleanup();
      } catch (closeError) {
        logger.warn('無法正確關閉瀏覽器');
      }
    }

    process.exit(1);
  }
}

// 執行
runLogin().catch((error) => {
  const msg = error instanceof Error ? error.message : String(error);
  logger.error('失敗', { error: msg });
  process.exit(1);
});
