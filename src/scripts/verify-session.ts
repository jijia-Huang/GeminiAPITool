/**
 * 驗證會話的有效性
 * 使用保存的 cookies 訪問 Gemini，檢查是否已登入
 *
 * 參考 Marian Caikovski：使用持久化 userDataDir，先試 profile 再從檔案恢復
 * https://marian-caikovski.medium.com/automatically-sign-in-with-google-using-puppeteer-cc2cc656da1c
 */

import readline from 'readline';
import { Page } from 'puppeteer';
import { Logger } from '@/utils/logger.js';
import BrowserManager from '@/core/browser-manager.js';
import SessionManager from '@/core/session-manager.js';
import { GEMINI_URL, TIMEOUTS } from '@/config/constants.js';

const logger = Logger.createLogger('verify-session');

const UI_READY_TIMEOUT_MS = 20000;
const INPUT_OR_MENU_SELECTOR =
  '[role="textbox"], [contenteditable="true"], textarea, [aria-label*="Account"], [aria-label*="Profile"]';
const NAV_OPTS = {
  waitUntil: 'domcontentloaded' as const,
  timeout: TIMEOUTS.PAGE_LOAD_TIMEOUT,
};

async function waitForUI(page: Page): Promise<void> {
  logger.info(`等待頁面 UI 載入（最多 ${UI_READY_TIMEOUT_MS / 1000} 秒）...`);
  try {
    await page.waitForSelector(INPUT_OR_MENU_SELECTOR, { timeout: UI_READY_TIMEOUT_MS });
    logger.info('✅ 頁面 UI 已載入');
  } catch {
    logger.warn('等待 UI 逾時，仍會進行登入狀態檢查');
  }
}

async function checkLoginStatus(page: Page) {
  return page.evaluate(() => {
    const checks = {
      isInAppRoute: window.location.pathname.includes('/app'),
      hasUserMenu: !!document.querySelector('[aria-label*="Account"], [aria-label*="Profile"], button[aria-label*="menu"]'),
      hasLoginForm: !!document.querySelector('form[id*="login"]'),
      pageTitle: document.title,
      hasInputField: !!document.querySelector('[role="textbox"], [contenteditable="true"], textarea'),
      currentUrl: window.location.href,
      pageText: document.body.innerText.substring(0, 500),
    };
    return checks;
  });
}

function isLoggedInFromChecks(checks: Awaited<ReturnType<typeof checkLoginStatus>>): boolean {
  return (
    checks.isInAppRoute ||
    (checks.hasUserMenu && !checks.hasLoginForm) ||
    (checks.hasInputField && !checks.hasLoginForm)
  );
}

function logLoginStatus(loginStatus: Awaited<ReturnType<typeof checkLoginStatus>>): void {
  logger.info('登入狀態檢查結果：');
  logger.info(`- 在 /app 路由：${loginStatus.isInAppRoute ? '✅ 是' : '❌ 否'}`);
  logger.info(`- 有用戶菜單：${loginStatus.hasUserMenu ? '✅ 是' : '❌ 否'}`);
  logger.info(`- 有登入表單：${loginStatus.hasLoginForm ? '❌ 是（未登入）' : '✅ 否'}`);
  logger.info(`- 有輸入框：${loginStatus.hasInputField ? '✅ 是' : '❌ 否'}`);
  logger.info(`- 當前 URL：${loginStatus.currentUrl}`);
  logger.info(`- 頁面標題：${loginStatus.pageTitle}`);
  logger.info('');
}

async function verifySession(): Promise<void> {
  let browserManager: BrowserManager | null = null;

  try {
    logger.info('');
    logger.info('═══════════════════════════════════════');
    logger.info('開始驗證已保存的會話...');
    logger.info('═══════════════════════════════════════');
    logger.info('');

    // 初始化瀏覽器（使用持久化 userDataDir，登入狀態會保留在 profile）
    browserManager = BrowserManager.getInstance();
    await browserManager.initialize();
    logger.info('✅ 瀏覽器已啟動（使用持久化 profile）');

    const page = await browserManager.createPage();
    logger.info('✅ 新分頁已建立');

    const sessionManager = new SessionManager();

    // 步驟 1：先試「持久化 profile」（參考 Marian Caikovski：userDataDir 會保留登入狀態）
    logger.info('');
    logger.info('步驟 1：嘗試使用瀏覽器 profile 的登入狀態...');
    try {
      await page.goto(GEMINI_URL, NAV_OPTS);
      await waitForUI(page);
      const profileStatus = await checkLoginStatus(page);
      if (isLoggedInFromChecks(profileStatus)) {
        logger.info('✅ 使用 profile 已登入（無需載入會話檔）');
        logLoginStatus(profileStatus);
        await finishVerify(true, browserManager);
        return;
      }
      logger.info('Profile 未登入，嘗試從會話檔恢復...');
    } catch (e) {
      logger.warn('Profile 導向失敗，嘗試從會話檔恢復...', { error: (e as Error).message });
    }

    // 步驟 2：從會話檔恢復
    const savedSession = await sessionManager.loadSession();
    if (!savedSession) {
      logger.error('未找到已保存的會話！請先執行 npm run start:login');
      process.exit(1);
    }

    logger.info('✅ 已載入會話檔', {
      cookiesCount: savedSession.cookies.length,
      storageKeysCount: Object.keys(savedSession.localStorage).length,
      email: savedSession.email,
    });

    logger.info('正在從會話檔恢復並導向 Gemini...');
    await sessionManager.recoverCookies(page, savedSession);
    logger.info('✅ 會話已恢復');

    await waitForUI(page);
    const loginStatus = await checkLoginStatus(page);
    logLoginStatus(loginStatus);

    const isLoggedIn = isLoggedInFromChecks(loginStatus);

    logger.info('═══════════════════════════════════════');
    if (isLoggedIn) {
      logger.info('✅ 會話驗證成功！您已登入。');
      logger.info('這個會話可以用於 API 請求。');
    } else {
      logger.warn('⚠️ 會話驗證失敗！無法確認登入狀態。');
      logger.warn('可能的原因：1. Cookies 已過期 2. Google 檢測到異常 3. 需要重新驗證');
    }
    logger.info('═══════════════════════════════════════');
    logger.info('');

    await finishVerify(isLoggedIn, browserManager);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error('驗證失敗', { error: errorMsg });
    if (browserManager) {
      try {
        await browserManager.cleanup();
      } catch {
        logger.warn('無法正確關閉瀏覽器');
      }
    }
    process.exit(1);
  }
}

async function finishVerify(
  isLoggedIn: boolean,
  browserManager: BrowserManager
): Promise<void> {
  logger.info('按 Enter 鍵關閉瀏覽器...');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  await new Promise<void>((resolve) => {
    rl.on('line', () => {
      rl.close();
      resolve();
    });
  });
  logger.info('');
  logger.info('正在關閉瀏覽器...');
  await browserManager.cleanup();
  logger.info('✅ 瀏覽器已關閉');
  process.exit(isLoggedIn ? 0 : 1);
}

// 執行
verifySession().catch((error) => {
  const msg = error instanceof Error ? error.message : String(error);
  logger.error('失敗', { error: msg });
  process.exit(1);
});
