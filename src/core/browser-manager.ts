/**
 * 瀏覽器管理器
 * 管理 Puppeteer 瀏覽器實例的生命週期
 * 實現單例模式和反檢測策略
 */

import puppeteer, { Browser, Page } from 'puppeteer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Logger } from '@/utils/logger.js';
import { TIMEOUTS, BROWSER_CONFIG } from '@/config/constants.js';
import config from '@/config/env.js';

const logger = Logger.createLogger('BrowserManager');
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 用戶代理字符串池
 * 用於隨機化 User-Agent 以避免檢測
 */
const USER_AGENT_POOL = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15',
];

/**
 * BrowserManager - 瀏覽器實例管理器
 * 單例模式實現
 */
class BrowserManager {
  private static instance: BrowserManager;
  private browser: Browser | null = null;
  private userDataDir: string;

  /**
   * 私有構造函數
   * 防止直接實例化，確保單例
   * userDataDir：持久化 profile，登入後下次啟動可保留狀態（參考 Marian Caikovski）
   * https://marian-caikovski.medium.com/automatically-sign-in-with-google-using-puppeteer-cc2cc656da1c
   */
  private constructor() {
    const dataDir = config.dataDir;
    this.userDataDir = path.resolve(dataDir, 'browser-profile');
  }

  /**
   * 獲取 BrowserManager 單例實例
   */
  static getInstance(): BrowserManager {
    if (!BrowserManager.instance) {
      BrowserManager.instance = new BrowserManager();
    }
    return BrowserManager.instance;
  }

  /**
   * 初始化瀏覽器
   * 讀取環境變量決定 headful/headless 模式
   * 應用反檢測策略
   */
  async initialize(): Promise<void> {
    if (this.browser) {
      logger.warn('Browser already initialized, skipping initialization');
      return;
    }

    try {
      logger.info('Initializing browser with Puppeteer');

      // 決定 headless 模式
      const headless = process.env.HEADFUL !== 'true';
      logger.info(`Browser mode: ${headless ? 'headless' : 'headful'}`);

      // 確保用戶數據目錄存在
      if (!fs.existsSync(this.userDataDir)) {
        fs.mkdirSync(this.userDataDir, { recursive: true });
        logger.info(`Created user data directory: ${this.userDataDir}`);
      }

      // 構建 Puppeteer 啟動選項
      const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
        headless,
        userDataDir: this.userDataDir,
        timeout: TIMEOUTS.CONNECTION_TIMEOUT,
        args: [
          ...(BROWSER_CONFIG.args || []),
          // 反檢測選項
          '--disable-blink-features=AutomationControlled',
          // 附加反檢測參數
          '--disable-web-resources',
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-extensions',
          '--disable-sync',
          '--disable-translate',
          '--disable-background-networking',
          '--disable-component-update',
          '--disable-sync-types',
          '--disable-default-apps',
          '--disable-preconnect',
          '--disable-client-side-phishing-detection',
        ],
      };

      // 如果設置了自定義可執行路徑
      if (BROWSER_CONFIG.executablePath) {
        launchOptions.executablePath = BROWSER_CONFIG.executablePath;
      }

      logger.debug('Launching browser with options', {
        headless,
        userDataDir: this.userDataDir,
        timeout: launchOptions.timeout,
      });

      // 啟動瀏覽器
      this.browser = await puppeteer.launch(launchOptions);

      // 記錄瀏覽器版本信息
      const browserVersion = await this.browser.version();
      logger.info(`Browser launched successfully`, {
        version: browserVersion,
        userDataDir: this.userDataDir,
      });

      // 驗證反檢測策略
      await this.verifyAntiDetectionStrategies();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to initialize browser: ${errorMsg}`, {
        error: errorMsg,
        userDataDir: this.userDataDir,
      });
      throw error;
    }
  }

  /**
   * 獲取已初始化的瀏覽器實例
   */
  getBrowser(): Browser {
    if (!this.browser) {
      throw new Error(
        'Browser not initialized. Call initialize() first.'
      );
    }
    return this.browser;
  }

  /**
   * 創建新的頁面並應用反檢測策略
   */
  async createPage(): Promise<Page> {
    const browser = this.getBrowser();
    const page = await browser.newPage();

    // 應用反檢測策略
    await this.applyAntiDetectionStrategies(page);

    return page;
  }

  /**
   * 應用反檢測策略到頁面
   */
  private async applyAntiDetectionStrategies(page: Page): Promise<void> {
    try {
      // 注入所有反檢測腳本
      await page.evaluateOnNewDocument(() => {
        // 1. 隱藏 webdriver 特性
        Object.defineProperty(navigator, 'webdriver', {
          get: () => false,
        });

        // 2. 添加 chrome 對象
        (window as any).chrome = {
          runtime: {},
          loadTimes: function() {},
          csi: function() {},
        };

        // 3. 隱藏 Puppeteer 特定的屬性
        Object.defineProperty(navigator, 'permissions', {
          get: () => ({
            query: () => Promise.resolve({ state: Notification.permission })
          }),
        });

        // 4. 偽造 plugins
        Object.defineProperty(navigator, 'plugins', {
          get: () => [1, 2, 3, 4, 5],
        });

        // 5. 偽造 languages
        Object.defineProperty(navigator, 'languages', {
          get: () => ['en-US', 'en'],
        });

        // 6. 隱藏 headless 特性
        Object.defineProperty(navigator, 'maxTouchPoints', {
          get: () => 10,
        });

        // 7. 移除 headless 模式特徵
        const originalQuery = window.matchMedia;
        window.matchMedia = function(query: string) {
          if (query === '(display-mode: browser)') {
            return Object.create(originalQuery.call(window, query), {
              matches: { value: true },
            });
          }
          return originalQuery.call(window, query);
        } as any;
      });

      // 設置 User-Agent
      const randomUA = USER_AGENT_POOL[
        Math.floor(Math.random() * USER_AGENT_POOL.length)
      ];
      await page.setUserAgent(randomUA);

      // 設置額外的瀏覽器頭
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="131", "Google Chrome";v="131"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Upgrade-Insecure-Requests': '1',
      });

      // 注入隨機延遲（1-4 秒）
      const randomDelay = Math.random() * 3000 + 1000;
      await new Promise(resolve => setTimeout(resolve, randomDelay));

      logger.debug('Applied anti-detection strategies to page', {
        userAgent: randomUA,
        delayMs: Math.round(randomDelay),
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.warn(`Failed to apply anti-detection strategy: ${errorMsg}`);
    }
  }

  /**
   * 驗證反檢測策略
   * 創建測試頁面並檢驗各項策略是否生效
   */
  private async verifyAntiDetectionStrategies(): Promise<void> {
    try {
      logger.info('Verifying anti-detection strategies');

      const browser = this.getBrowser();
      const testPage = await browser.newPage();

      // 導航到 about:blank 以驗證
      await testPage.goto('about:blank', { waitUntil: 'networkidle0' });

      // 驗證各項策略
      const webdriverCheck = await testPage.evaluate(() => {
        return navigator.webdriver === false;
      });

      const chromeCheck = await testPage.evaluate(() => {
        return (window as any).chrome !== undefined &&
          (window as any).chrome.runtime !== undefined;
      });

      const userAgentCheck = await testPage.evaluate(() => {
        return navigator.userAgent.length > 0;
      });

      // 記錄驗證結果
      const allPassed = webdriverCheck && chromeCheck && userAgentCheck;

      logger.info('Anti-detection strategies verification complete', {
        webdriver_hidden: webdriverCheck,
        chrome_object_present: chromeCheck,
        user_agent_present: userAgentCheck,
        all_passed: allPassed,
      });

      if (!allPassed) {
        logger.warn('Some anti-detection strategies failed verification', {
          webdriver_hidden: webdriverCheck,
          chrome_object_present: chromeCheck,
          user_agent_present: userAgentCheck,
        });
      }

      await testPage.close();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.warn(`Failed to verify anti-detection strategies: ${errorMsg}`);
    }
  }

  /**
   * 優雅關閉瀏覽器
   */
  async cleanup(): Promise<void> {
    if (!this.browser) {
      logger.debug('Browser already closed or not initialized');
      return;
    }

    try {
      logger.info('Closing browser');
      await this.browser.close();
      this.browser = null;
      logger.info('Browser closed successfully');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to close browser: ${errorMsg}`);
      this.browser = null;
    }
  }

  /**
   * 獲取用戶數據目錄
   */
  getUserDataDir(): string {
    return this.userDataDir;
  }

  /**
   * 檢查瀏覽器是否已初始化
   */
  isInitialized(): boolean {
    return this.browser !== null;
  }
}

export default BrowserManager;
