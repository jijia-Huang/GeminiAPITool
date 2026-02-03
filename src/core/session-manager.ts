/**
 * 會話管理器
 * 處理 Google 登錄和會話狀態的加載、保存、驗證
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Page, Cookie } from 'puppeteer';
import { Logger } from '@/utils/logger.js';
import { TIMEOUTS, STORAGE_CONFIG, GEMINI_URL } from '@/config/constants.js';

const logger = Logger.createLogger('SessionManager');
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 會話狀態接口
 * 存儲 cookies、localStorage 和相關元數據
 */
export interface SessionState {
  cookies: Cookie[];
  localStorage: Record<string, string>;
  timestamp: string;
  userAgent?: string;
  email?: string;
}

/**
 * SessionManager - 會話管理器
 * 負責會話的加載、保存、驗證和恢復
 */
class SessionManager {
  private sessionFilePath: string;
  private sessionsTTL: number; // 會話有效期（毫秒），默認 30 天

  constructor(ttlDays: number = 30) {
    const sessionsDir = path.resolve(
      STORAGE_CONFIG.SESSIONS_DIR
    );

    // 確保 sessions 目錄存在
    if (!fs.existsSync(sessionsDir)) {
      fs.mkdirSync(sessionsDir, { recursive: true });
      logger.info(`Created sessions directory: ${sessionsDir}`);
    }

    this.sessionFilePath = path.join(sessionsDir, 'google-session.json');
    this.sessionsTTL = ttlDays * 24 * 60 * 60 * 1000;

    logger.debug('SessionManager initialized', {
      sessionFilePath: this.sessionFilePath,
      ttlDays,
    });
  }

  /**
   * 加載已保存的會話
   * 驗證會話時戳（默認有效期 30 天）
   *
   * @returns 會話狀態或 null（如果不存在或已過期）
   */
  async loadSession(): Promise<SessionState | null> {
    try {
      // 檢查文件是否存在
      if (!fs.existsSync(this.sessionFilePath)) {
        logger.debug('Session file not found', {
          path: this.sessionFilePath,
        });
        return null;
      }

      // 讀取文件
      const fileContent = fs.readFileSync(this.sessionFilePath, 'utf-8');
      const sessionState: SessionState = JSON.parse(fileContent);

      // 驗證時戳
      const sessionTimestamp = new Date(sessionState.timestamp).getTime();
      const now = Date.now();
      const sessionAge = now - sessionTimestamp;

      if (sessionAge > this.sessionsTTL) {
        logger.warn('Session has expired', {
          age: sessionAge,
          ttl: this.sessionsTTL,
          email: sessionState.email,
        });
        return null;
      }

      logger.info('Session loaded successfully', {
        email: sessionState.email || 'unknown',
        age: Math.round(sessionAge / 1000 / 60), // 轉換為分鐘
        cookiesCount: sessionState.cookies.length,
      });

      return sessionState;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to load session: ${errorMsg}`, {
        path: this.sessionFilePath,
        error: errorMsg,
      });
      return null;
    }
  }

  /**
   * 保存會話狀態
   * 保存 cookies、localStorage 和時戳
   *
   * @param cookies - Puppeteer Cookie 陣列
   * @param storage - localStorage 數據
   * @param userAgent - 可選的 User-Agent
   * @param email - 可選的用戶郵箱
   */
  async saveSession(
    cookies: Cookie[],
    storage: Record<string, string>,
    userAgent?: string,
    email?: string
  ): Promise<void> {
    try {
      const sessionState: SessionState = {
        cookies,
        localStorage: storage,
        timestamp: new Date().toISOString(),
        userAgent,
        email,
      };

      // 確保目錄存在
      const dirPath = path.dirname(this.sessionFilePath);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }

      // 寫入文件
      fs.writeFileSync(
        this.sessionFilePath,
        JSON.stringify(sessionState, null, 2),
        'utf-8'
      );

      logger.info('Session saved successfully', {
        path: this.sessionFilePath,
        email: email || 'unknown',
        cookiesCount: cookies.length,
        storageKeys: Object.keys(storage).length,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to save session: ${errorMsg}`, {
        path: this.sessionFilePath,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 驗證會話是否有效
   * 導航到 Gemini 檢查是否已登錄
   *
   * @param page - Puppeteer Page 對象
   * @returns 是否已登錄
   */
  async validateSession(page: Page): Promise<boolean> {
    try {
      logger.info('Validating session by navigating to Gemini');

      // 導航到 Gemini（使用寬鬆的等待條件，並處理 frame detached）
      try {
        await page.goto(GEMINI_URL, {
          waitUntil: 'domcontentloaded',  // 更寬鬆的等待
          timeout: TIMEOUTS.PAGE_LOAD_TIMEOUT,
        });
      } catch (gotoError) {
        const errorMsg = (gotoError as Error).message;
        if (errorMsg.includes('detached') || errorMsg.includes('Frame')) {
          logger.warn('Frame detached during navigation, but checking current URL...');
          // 繼續檢查當前頁面，可能已經在正確位置
        } else {
          throw gotoError;
        }
      }

      // 檢查是否已登錄
      // 寶尋找登錄表單或用戶菜單
      const isLoggedIn = await page.evaluate(() => {
        // 檢查多個可能的登錄標誌
        const userMenuSelectors = [
          '[aria-label*="Account"]',
          '[aria-label*="Profile"]',
          'button[aria-label*="menu"]',
          'div[data-user-email]',
          'img[alt*="user"]',
        ];

        for (const selector of userMenuSelectors) {
          const element = document.querySelector(selector);
          if (element) {
            return true;
          }
        }

        // 檢查是否有登錄表單存在
        const loginForm = document.querySelector('form[id*="login"]');
        if (loginForm) {
          return false;
        }

        // 檢查 URL 是否包含 /app
        return window.location.pathname.includes('/app');
      });

      logger.info('Session validation complete', {
        isLoggedIn,
        url: page.url(),
      });

      return isLoggedIn;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.warn(`Failed to validate session: ${errorMsg}`, {
        error: errorMsg,
      });
      return false;
    }
  }

  /**
   * 恢復 Cookies 到頁面
   * 參考：Webshare（Set cookies → Navigate）、Marian Caikovski（持久化 userDataDir 保留登入）
   * https://www.webshare.io/academy-article/puppeteer-login
   * https://marian-caikovski.medium.com/automatically-sign-in-with-google-using-puppeteer-cc2cc656da1c
   * 流程：Set cookies（BrowserContext）→ Navigate to target → 補 localStorage → 重載
   *
   * @param page - Puppeteer Page 對象
   * @param sessionState - 會話狀態
   */
  async recoverCookies(
    page: Page,
    sessionState: SessionState
  ): Promise<void> {
    try {
      logger.debug('Recovering session cookies and storage', {
        cookiesCount: sessionState.cookies.length,
        storageKeys: Object.keys(sessionState.localStorage).length,
      });

      const navOpts = {
        waitUntil: 'domcontentloaded' as const,
        timeout: TIMEOUTS.PAGE_LOAD_TIMEOUT,
      };

      // 1. 先設定 cookies 再導向（與文章一致：Set cookies for the page session → Navigate to a page where login is required）
      // 使用 BrowserContext 在導向前設定 cookie，使第一次請求 Gemini 就帶上登入 cookie
      if (sessionState.cookies.length > 0) {
        const context = page.browser().defaultBrowserContext();
        await context.setCookie(...sessionState.cookies);
        logger.debug(`Set ${sessionState.cookies.length} cookies in browser context (before navigation)`);
      }

      // 2. 導向 Gemini，請求會帶上剛設的 cookie
      await page.goto(GEMINI_URL, navOpts);

      // 3. 在當前頁（gemini.google.com）補 localStorage
      if (Object.keys(sessionState.localStorage).length > 0) {
        await page.evaluate((storage: Record<string, string>) => {
          try {
            for (const [key, value] of Object.entries(storage)) {
              localStorage.setItem(key, value);
            }
          } catch (error) {
            console.error('Failed to restore localStorage:', error);
          }
        }, sessionState.localStorage);
        logger.debug(`Injected ${Object.keys(sessionState.localStorage).length} localStorage items`);
      }

      // 4. 重載讓 cookie + localStorage 一併生效
      await page.reload(navOpts);

      logger.info('Session cookies and storage recovered successfully');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to recover cookies: ${errorMsg}`, {
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 從頁面中提取當前會話數據
   *
   * @param page - Puppeteer Page 對象
   * @param email - 可選的用戶郵箱
   * @returns 會話狀態
   */
  async extractSessionData(
    page: Page,
    email?: string
  ): Promise<SessionState> {
    try {
      logger.debug('Attempting to extract session data...');

      let cookies: Cookie[] = [];
      let localStorage: Record<string, string> = {};
      let userAgent = 'unknown';

      // 嘗試獲取 cookies（帶錯誤恢復）
      try {
        cookies = await page.cookies();
        logger.debug(`Extracted ${cookies.length} cookies`);
      } catch (cookieError) {
        const errorMsg = (cookieError as Error).message;
        if (errorMsg.includes('Session closed') || errorMsg.includes('closed')) {
          logger.warn('Page session closed, cookies may be unavailable');
          // 嘗試從瀏覽器上下文獲取 cookies
          try {
            const context = page.browser().defaultBrowserContext();
            cookies = await context.cookies();
            logger.debug(`Retrieved ${cookies.length} cookies from browser context`);
          } catch (contextError) {
            logger.warn(`Could not retrieve cookies from context: ${(contextError as Error).message}`);
            // 繼續進行，cookies 可能為空
          }
        } else {
          throw cookieError;
        }
      }

      // 嘗試獲取 localStorage（帶錯誤恢復）
      try {
        localStorage = await page.evaluate(() => {
          const items: Record<string, string> = {};
          try {
            for (let i = 0; i < window.localStorage.length; i++) {
              const key = window.localStorage.key(i);
              if (key) {
                items[key] = window.localStorage.getItem(key) || '';
              }
            }
          } catch (storageError) {
            console.warn('Failed to access localStorage:', storageError);
          }
          return items;
        });
        logger.debug(`Extracted ${Object.keys(localStorage).length} localStorage items`);
      } catch (storageError) {
        const errorMsg = (storageError as Error).message;
        logger.warn(`Could not extract localStorage: ${errorMsg}`);
        // 繼續進行，localStorage 可能為空
      }

      // 嘗試獲取 User-Agent（帶錯誤恢復）
      try {
        userAgent = await page.evaluate(() => {
          return navigator.userAgent;
        });
      } catch (uaError) {
        logger.warn(`Could not retrieve User-Agent: ${(uaError as Error).message}`);
        // 使用默認值繼續進行
      }

      const sessionState: SessionState = {
        cookies,
        localStorage,
        timestamp: new Date().toISOString(),
        userAgent,
        email,
      };

      logger.info('Session data extracted successfully', {
        cookiesCount: cookies.length,
        storageKeysCount: Object.keys(localStorage).length,
      });

      return sessionState;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to extract session data: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 清除已保存的會話
   */
  async clearSession(): Promise<void> {
    try {
      if (fs.existsSync(this.sessionFilePath)) {
        fs.unlinkSync(this.sessionFilePath);
        logger.info('Session file deleted');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to clear session: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 獲取會話文件路徑
   */
  getSessionFilePath(): string {
    return this.sessionFilePath;
  }
}

export default SessionManager;
