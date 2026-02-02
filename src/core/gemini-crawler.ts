/**
 * Gemini Web Crawler
 * 核心爬蟲實現，負責：
 * - 頁面導航和初始化
 * - UI 元素定位和交互
 * - 消息發送和流式響應捕獲
 */

import { Page, ElementHandle } from 'puppeteer';
import { Logger } from '@/utils/logger.js';
import { TIMEOUTS } from '@/config/constants.js';
import { v4 as uuidv4 } from 'uuid';

const logger = Logger.createLogger('GeminiCrawler');

/**
 * UI 選擇器備選方案
 */
const SELECTORS = {
  INPUT_FIELD: [
    'div[contenteditable="true"]',
    'textarea[id*="prompt"]',
    '[role="textbox"]',
    'input[type="text"]',
  ],
  SEND_BUTTON: [
    'button[aria-label*="Send"], button[aria-label*="send"]',
    'button:contains("Send")',
    '[role="button"][aria-label*="send"]',
    'button[type="submit"]',
  ],
  RESPONSE_CONTAINER: [
    'div[role="main"]',
    '[role="article"]',
    'div.message-container',
    'div[aria-label*="response"]',
  ],
};

/**
 * 消息發送選項
 */
export interface SendMessageOptions {
  conversationId?: string;
  timeout?: number;
}

/**
 * 多模態消息選項
 */
export interface SendMultimodalMessageOptions extends SendMessageOptions {
  imageFormat?: 'png' | 'jpeg';
}

/**
 * GeminiCrawler - 主爬蟲類
 * 負責與 Gemini Web 界面交互
 */
export class GeminiCrawler {
  private page: Page | null = null;
  private isInitialized: boolean = false;
  private responseContainerSelector: string | null = null;

  constructor() {
    logger.debug('GeminiCrawler instance created');
  }

  /**
   * 初始化爬蟲
   * 設置頁面，導航到 Gemini，驗證登錄狀態
   *
   * @param page Puppeteer Page 實例
   * @throws 如果初始化失敗
   */
  async initialize(page: Page): Promise<void> {
    try {
      logger.info('Initializing GeminiCrawler');

      this.page = page;

      // 導航到 Gemini
      logger.debug('Navigating to Gemini');
      await page.goto('https://gemini.google.com/app', {
        waitUntil: 'networkidle2',
        timeout: TIMEOUTS.PAGE_LOAD_TIMEOUT,
      });

      // 等待頁面完全加載
      logger.debug('Waiting for page to load');
      await this.waitForPageLoad();

      // 驗證登錄狀態
      const isLoggedIn = await this.verifyLoginStatus();
      if (!isLoggedIn) {
        throw new Error('User is not logged in to Gemini');
      }

      // 快取響應容器選擇器
      this.responseContainerSelector = await this.findResponseContainerSelector();
      if (!this.responseContainerSelector) {
        logger.warn('Could not locate response container on first attempt');
      }

      this.isInitialized = true;
      logger.info('GeminiCrawler initialized successfully');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to initialize GeminiCrawler: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 等待頁面完全加載
   * 檢查關鍵 UI 元素是否出現
   */
  private async waitForPageLoad(): Promise<void> {
    const timeout = TIMEOUTS.PAGE_LOAD_TIMEOUT;
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      try {
        // 嘗試找到輸入框
        const inputField = await this.locateInputField();
        if (inputField) {
          logger.debug('Input field found, page loaded');
          return;
        }
      } catch {
        // 繼續等待
      }

      await new Promise(resolve => setTimeout(resolve, 500));
    }

    logger.warn('Page load timeout, but continuing anyway');
  }

  /**
   * 驗證登錄狀態
   * 檢查是否已登錄到 Google 帳戶
   */
  private async verifyLoginStatus(): Promise<boolean> {
    if (!this.page) return false;

    try {
      const isLoggedIn = await this.page.evaluate(() => {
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

      logger.info('Login status verified', { isLoggedIn });
      return isLoggedIn;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.warn(`Failed to verify login status: ${errorMsg}`);
      return false;
    }
  }

  /**
   * 定位輸入框
   * 嘗試多個選擇器直到找到有效的元素
   */
  private async locateInputField(): Promise<ElementHandle | null> {
    if (!this.page) return null;

    for (const selector of SELECTORS.INPUT_FIELD) {
      try {
        const element = await this.page.$(selector);
        if (element) {
          logger.debug('Input field located', { selector });
          return element;
        }
      } catch (error) {
        logger.debug(`Failed to locate input field with selector: ${selector}`);
      }
    }

    logger.warn('Could not locate input field with any selector');
    return null;
  }

  /**
   * 定位發送按鈕
   * 嘗試多個選擇器直到找到有效的元素
   */
  private async locateSendButton(): Promise<ElementHandle | null> {
    if (!this.page) return null;

    for (const selector of SELECTORS.SEND_BUTTON) {
      try {
        const element = await this.page.$(selector);
        if (element) {
          logger.debug('Send button located', { selector });
          return element;
        }
      } catch (error) {
        logger.debug(`Failed to locate send button with selector: ${selector}`);
      }
    }

    logger.warn('Could not locate send button with any selector');
    return null;
  }

  /**
   * 定位響應容器選擇器
   * 用於流式響應監聽
   */
  private async findResponseContainerSelector(): Promise<string | null> {
    if (!this.page) return null;

    for (const selector of SELECTORS.RESPONSE_CONTAINER) {
      try {
        const element = await this.page.$(selector);
        if (element) {
          logger.debug('Response container located', { selector });
          return selector;
        }
      } catch (error) {
        logger.debug(`Failed to locate response container with selector: ${selector}`);
      }
    }

    logger.warn('Could not locate response container with any selector');
    return null;
  }

  /**
   * 模擬人類打字速度輸入消息
   * 每個字符之間有 50-100ms 的隨機延遲
   *
   * @param text 要輸入的文本
   */
  private async typeMessage(text: string): Promise<void> {
    if (!this.page) {
      throw new Error('Page not initialized');
    }

    const inputField = await this.locateInputField();
    if (!inputField) {
      throw new Error('Could not locate input field');
    }

    logger.debug('Focusing input field');
    await inputField.focus();

    // 清空輸入框（如果有內容）
    await this.page.evaluate(() => {
      const elements = document.querySelectorAll(
        'div[contenteditable="true"], textarea, input[type="text"]'
      );
      Array.from(elements).forEach((el) => {
        if (el instanceof HTMLElement) {
          el.innerText = '';
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            el.value = '';
          }
        }
      });
    });

    logger.debug('Typing message', { length: text.length });

    // 逐字符輸入
    for (const char of text) {
      // 隨機延遲 50-100ms
      const delay = Math.random() * 50 + 50;
      await new Promise(resolve => setTimeout(resolve, delay));

      // 輸入字符
      await this.page.keyboard.type(char);
    }

    logger.debug('Message typed successfully');
  }

  /**
   * 等待響應並捕獲流式內容
   * 使用 MutationObserver 檢測 DOM 變化
   * 當 500ms 內沒有新變化時認為響應完成
   *
   * @returns 完整的響應文本
   */
  private async waitForResponse(): Promise<string> {
    if (!this.page) {
      throw new Error('Page not initialized');
    }

    logger.debug('Waiting for response');

    // 如果還沒有快取響應容器選擇器，嘗試找到它
    if (!this.responseContainerSelector) {
      this.responseContainerSelector = await this.findResponseContainerSelector();
    }

    const selector = this.responseContainerSelector || SELECTORS.RESPONSE_CONTAINER[0];

    const response = await this.page.evaluate(
      (containerSelector: string) => {
        return new Promise<string>((resolve) => {
          const container = document.querySelector(containerSelector);
          if (!container) {
            resolve('Error: Response container not found');
            return;
          }

          let stableTimer: NodeJS.Timeout | null = null;
          const stableDelay = 500; // 500ms 穩定性檢測
          const totalTimeout = 60000; // 60 秒總超時

          const observer = new MutationObserver(() => {
            // 重置穩定計時器
            if (stableTimer) clearTimeout(stableTimer);

            stableTimer = setTimeout(() => {
              observer.disconnect();
              const responseText = container.textContent || '';
              resolve(responseText);
            }, stableDelay);
          });

          // 開始觀察 DOM 變化
          observer.observe(container, {
            childList: true,
            subtree: true,
            characterData: true,
          });

          // 設定總超時以防止無限等待
          setTimeout(() => {
            observer.disconnect();
            if (stableTimer) clearTimeout(stableTimer);
            const responseText = container.textContent || '';
            resolve(responseText);
          }, totalTimeout);
        });
      },
      selector
    );

    logger.debug('Response captured', { length: response.length });
    return response;
  }

  /**
   * 發送消息
   * 定位輸入框、輸入文本、點擊發送、等待響應
   *
   * @param message 要發送的消息
   * @param options 發送選項
   * @returns 模型的響應文本
   */
  async sendMessage(message: string, options?: SendMessageOptions): Promise<string> {
    if (!this.isInitialized || !this.page) {
      throw new Error('GeminiCrawler not initialized');
    }

    const timeout = options?.timeout || TIMEOUTS.REQUEST_TIMEOUT;

    try {
      logger.info('Sending message', {
        conversationId: options?.conversationId || 'default',
        messageLength: message.length,
      });

      // 1. 輸入消息
      await this.typeMessage(message);

      // 2. 點擊發送按鈕
      const sendButton = await this.locateSendButton();
      if (!sendButton) {
        throw new Error('Could not locate send button');
      }

      logger.debug('Clicking send button');
      await sendButton.click();

      // 3. 等待响應
      const response = await Promise.race([
        this.waitForResponse(),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('Response wait timeout')), timeout)
        ),
      ]);

      logger.info('Message sent and response received', {
        responseLength: response.length,
        conversationId: options?.conversationId || 'default',
      });

      return response;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to send message: ${errorMsg}`, {
        conversationId: options?.conversationId || 'default',
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 發送多模態消息（文本 + 圖像）
   * 注：當前實現為基礎版本，支持圖像路徑上傳
   *
   * @param text 文本內容
   * @param imagePath 圖像文件路徑
   * @param options 發送選項
   * @returns 模型的響應文本
   */
  async sendMultimodalMessage(
    text: string,
    imagePath: string,
    options?: SendMultimodalMessageOptions
  ): Promise<string> {
    if (!this.isInitialized || !this.page) {
      throw new Error('GeminiCrawler not initialized');
    }

    try {
      logger.info('Sending multimodal message', {
        textLength: text.length,
        imagePath,
        conversationId: options?.conversationId || 'default',
      });

      // 這是一個佔位符實現
      // 完整的實現需要：
      // 1. 找到上傳按鈕
      // 2. 上傳圖像文件
      // 3. 輸入文本
      // 4. 發送消息

      // 目前只發送文本作為後備方案
      logger.warn('Multimodal support is placeholder, sending as text only');
      const response = await this.sendMessage(text, options);

      return response;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to send multimodal message: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 清理資源
   * 關閉頁面連接
   */
  async cleanup(): Promise<void> {
    try {
      if (this.page) {
        logger.info('Cleaning up GeminiCrawler');
        this.page = null;
        this.isInitialized = false;
        logger.debug('GeminiCrawler cleaned up');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.warn(`Error during cleanup: ${errorMsg}`);
    }
  }

  /**
   * 檢查爬蟲是否已初始化
   */
  isReady(): boolean {
    return this.isInitialized && this.page !== null;
  }

  /**
   * 獲取當前頁面
   */
  getPage(): Page | null {
    return this.page;
  }
}

export default GeminiCrawler;
