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
import { MultimodalService } from '@/services/multimodal-service.js';
import fs from 'fs/promises';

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
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
    'button[aria-label*="傳送"]',
    '[role="button"][aria-label*="傳送"]',
    '[aria-label*="傳送訊息"]',
    '[aria-label*="傳送"]',
    'button[type="submit"]',
  ],
  RESPONSE_CONTAINER: [
    '#chat-history [data-test-id="chat-history-container"]',
    '[data-test-id="chat-history-container"]',
    '#chat-history',
    '.conversation-container',
    '[class*="conversation-container"]',
    'div[role="main"]',
    '[role="article"]',
    'div.message-container',
    'div[aria-label*="response"]',
    '[data-message-type="model"], [data-model-response]',
    'div[data-content]',
    'main',
  ],
};

/**
 * 消息發送選項
 */
export interface SendMessageOptions {
  conversationId?: string;
  timeout?: number;
  /** 要在頁面上選中的模型顯示名（如 快捷、思考型、Pro），與當前不同時會先切換再發送） */
  modelDisplayName?: string;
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
  private multimodalService: MultimodalService;

  constructor() {
    logger.debug('GeminiCrawler instance created');
    this.multimodalService = new MultimodalService();
  }

  /**
   * 初始化爬蟲
   * 設置頁面，驗證登錄狀態（假設頁面已經在 Gemini 上）
   *
   * @param page Puppeteer Page 實例
   * @throws 如果初始化失敗
   */
  async initialize(page: Page): Promise<void> {
    try {
      logger.info('Initializing GeminiCrawler');

      this.page = page;

      // 檢查當前 URL
      const currentUrl = page.url();
      logger.debug(`Current page URL: ${currentUrl}`);

      // 如果不在 Gemini，導航到 Gemini
      if (!currentUrl.includes('gemini.google.com')) {
        logger.info('Not on Gemini page, navigating...');

        try {
          await page.goto('https://gemini.google.com/app', {
            waitUntil: 'domcontentloaded',
            timeout: Math.max(TIMEOUTS.PAGE_LOAD_TIMEOUT, 60000),
          });
          logger.debug('Navigation successful');
        } catch (gotoError) {
          // 如果超時，檢查頁面是否至少部分加載
          const newUrl = page.url();
          const pageTitle = await page.title().catch(() => '');

          if (newUrl.includes('gemini.google.com')) {
            logger.warn(`Navigation reached target URL despite timeout: ${newUrl}`);
            logger.debug(`Page title: ${pageTitle}`);
            // 繼續進行，因為我們至少到達了目標頁面
          } else {
            // 如果不在目標 URL，拋出錯誤
            throw gotoError;
          }
        }
      } else {
        logger.info('Already on Gemini page, skipping navigation');
      }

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
   * 嘗試多個選擇器（含中文「傳送」），最後用 XPath 依 aria-label/文字後備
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

    const xpaths = [
      '//button[contains(translate(@aria-label, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "send") or contains(@aria-label, "傳送")]',
      '//*[@role="button"][contains(@aria-label, "傳送") or contains(., "傳送")]',
      '//button[contains(., "傳送")]',
    ];
    for (const xpath of xpaths) {
      try {
        const handle = await this.page.evaluateHandle(
          (x: string) => {
            const r = document.evaluate(x, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
            return r.singleNodeValue;
          },
          xpath
        );
        const el = handle.asElement();
        if (el) {
          logger.debug('Send button located via XPath', { xpath });
          return el as ElementHandle;
        }
        await handle.dispose();
      } catch (error) {
        logger.debug(`XPath send button failed: ${xpath}`);
      }
    }

    logger.warn('Could not locate send button with any selector');
    return null;
  }

  /**
   * 輸入後發送按鈕才會出現，先短暫等待再重試尋找
   */
  private async waitForSendButton(maxWaitMs = 2000): Promise<ElementHandle | null> {
    const interval = 300;
    const initialDelay = 400;
    await new Promise((r) => setTimeout(r, initialDelay));
    for (let elapsed = 0; elapsed < maxWaitMs; elapsed += interval) {
      const btn = await this.locateSendButton();
      if (btn) return btn;
      await new Promise((r) => setTimeout(r, interval));
    }
    return null;
  }

  /**
   * 從當前 Gemini 頁面擷取側邊欄對話列表（供啟動時確認是否正確抓到）
   * 可傳入任意 Page，無需已 initialize。
   */
  static async listConversationsFromPage(page: Page): Promise<{ title: string; id?: string }[]> {
    // 使用字串傳入，避免 tsx/編譯器序列化時注入 __name 等僅在 Node 存在的變數
    const raw = await page.evaluate(`
      (function() {
        var results = [];
        var seen = new Set();
        var uiPattern = /^(new chat|新對話|設定|settings|explore|探索|主選單|關閉選單|正在載入|使用者問候語|請在這裡輸入|開啟上傳|工具|麥克風|傳送|按鈕|輕觸即可|幫助我學習|提升我的一天|撰寫任何內容|製作影片|生成圖片|Google 帳戶|我的內容|mystuff|\\/gems\\/view)/i;
        function isConversationLink(href) {
          return (href && href.indexOf('/app/') !== -1);
        }
        function add(title, id) {
          var t = (title || '').trim();
          if (!t || t.length > 500) return;
          if (uiPattern.test(t)) return;
          if (t.length < 2) return;
          var key = t.slice(0, 100);
          if (seen.has(key)) return;
          seen.add(key);
          results.push({ title: t, id: id || undefined });
        }
        var listItems = document.querySelectorAll('[role="listitem"], [role="list"] [role="option"], nav li, aside li');
        listItems.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var href = link ? (link.getAttribute('href') || '') : '';
          if (!isConversationLink(href)) return;
          var text = (link ? (link.innerText || link.textContent) : (el.innerText || el.textContent) || '').trim();
          if (text) add(text, href);
        });
        var sidebar = document.querySelector('aside, [role="navigation"], nav, [class*="sidebar"], [class*="side-panel"]');
        if (sidebar) {
          var links = sidebar.querySelectorAll('a[href*="/app/"]');
          links.forEach(function(a) {
            var href = a.getAttribute('href') || '';
            var text = (a.innerText || a.textContent || '').trim();
            if (text && !uiPattern.test(text)) add(text, href);
          });
        }
        return results;
      })()
    `);

    return raw as { title: string; id?: string }[];
  }

  /**
   * 從頁面擷取模型選單（點擊「思考型」等選取器，讀取下拉選單內的模型名稱）
   * 回傳 { name, displayName } 陣列，供 API 動態列出模型用。
   */
  static async getModelsFromPage(page: Page): Promise<{ name: string; displayName: string }[]> {
    const openMenu = async (): Promise<boolean> => {
      const selectors = [
        '[data-test-id="bard-mode-menu-button"]',
        '[data-test-id="bard-mode-menu-button"] button',
        '[aria-label="開啟模式挑選器"]',
        '[aria-label="開啟模式挑選器"] button',
        '.pill-ui-logo-container.under-input button',
        '.pill-ui-logo-container.under-input',
      ];
      for (const sel of selectors) {
        try {
          const el = await page.$(sel);
          if (el) {
            await el.click();
            await el.dispose();
            return true;
          }
        } catch {
          // continue
        }
      }
      const clicked = await page.evaluate(`
        (function() {
          var el = document.querySelector('[data-test-id="bard-mode-menu-button"], [aria-label="開啟模式挑選器"]');
          if (el) { (el.querySelector('button') || el).click(); return true; }
          return false;
        })()
      `);
      return !!clicked;
    };

    const extractOptions = async (): Promise<string[]> => {
      const result = await page.evaluate(`
        (function() {
          var options = [];
          var add = function(el) {
            var t = (el.innerText || el.textContent || '').trim();
            if (t && t.length > 0 && t.length < 200) options.push(t);
          };
          var sel = '[role="listbox"] [role="option"], [role="menu"] [role="menuitem"], [role="listbox"] li, [role="menu"] li, .mat-mdc-menu-item, .mat-menu-item, [mat-menu-item], .mat-mdc-menu-content [role="menuitem"], .mat-mdc-menu-content .mat-mdc-menu-item, .cdk-overlay-pane [role="menuitem"], .cdk-overlay-pane .mat-mdc-menu-item, .cdk-overlay-pane button, .cdk-overlay-pane [role="option"]';
          document.querySelectorAll(sel).forEach(add);
          if (options.length === 0) {
            var panes = document.querySelectorAll('.cdk-overlay-pane, .mat-mdc-menu-panel, [class*="menu-panel"]');
            for (var i = 0; i < panes.length; i++) {
              var items = panes[i].querySelectorAll('[role="menuitem"], [role="option"], .mat-mdc-menu-item, button, li, div[class*="menu-item"]');
              for (var j = 0; j < items.length; j++) {
                var t = (items[j].innerText || items[j].textContent || '').trim();
                if (t && t.length < 200 && !/^(keyboard_arrow_down|arrow)$/i.test(t)) options.push(t);
              }
            }
          }
          if (options.length === 0) {
            var anyList = document.querySelectorAll('[role="listbox"], [role="menu"], [class*="menu-content"], [class*="dropdown"]');
            for (var i = 0; i < anyList.length; i++) {
              var items = anyList[i].querySelectorAll('[role="option"], [role="menuitem"], li, button, [data-value]');
              items.forEach(add);
            }
          }
          return options.filter(function(v, i, a) { return a.indexOf(v) === i; });
        })()
      `);
      return (result ?? []) as string[];
    };

    try {
      const opened = await openMenu();
      if (!opened) {
        logger.warn('Could not find model selector button (開啟模式挑選器) on page');
        return [];
      }
      await new Promise((r) => setTimeout(r, 1200));
      const optionTexts = await extractOptions();
      await page.keyboard.press('Escape');
      await new Promise((r) => setTimeout(r, 200));

      const models = optionTexts.map((raw, index) => {
        const lines = raw.split(/\s*\n\s*/).map((s) => s.trim()).filter(Boolean);
        const displayName = lines[0] ?? '';
        const description = lines.slice(1).join(' ').trim() || displayName;
        const name = `models/gemini-${index + 1}`;
        return { name, displayName, description };
      });

      logger.info('Models extracted from page', { count: models.length, displayNames: models.map((m) => m.displayName) });
      return models;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      logger.warn('Failed to get models from page', { error: msg });
      return [];
    }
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
   * 等待對話結束後，撈出「最近一筆」模型回覆
   * 流程：等容器出現 → 監聽直到無新變化（視為結束）→ 從對話紀錄取最後一則模型訊息文字
   */
  private async waitForResponse(): Promise<string> {
    if (!this.page) {
      throw new Error('Page not initialized');
    }

    logger.debug('Waiting for response (observe until stable, then get last message)');

    if (!this.responseContainerSelector) {
      this.responseContainerSelector = await this.findResponseContainerSelector();
    }

    const selector = this.responseContainerSelector || SELECTORS.RESPONSE_CONTAINER[0];

    const waitUntil = Date.now() + 25000;
    let containerSelector: string | null = null;
    while (Date.now() < waitUntil) {
      const found = await this.page.evaluate((sel: string) => !!document.querySelector(sel), selector);
      if (found) {
        containerSelector = selector;
        break;
      }
      await new Promise((r) => setTimeout(r, 400));
    }

    if (!containerSelector) {
      for (const fallback of SELECTORS.RESPONSE_CONTAINER) {
        const found = await this.page.evaluate((sel: string) => !!document.querySelector(sel), fallback);
        if (found) {
          containerSelector = fallback;
          break;
        }
      }
    }

    if (!containerSelector) {
      logger.warn('Response container never appeared within timeout');
      throw new Error('Response container not found');
    }

    try {
      await this.page.exposeFunction('__geminiDebugLog', (msg: string, data?: Record<string, unknown>) => {
        logger.info('[capture] ' + msg, data ?? {});
      });
    } catch (_) {}

    const selectorJson = JSON.stringify(containerSelector);
    const response = await this.page.evaluate(`
(function() {
  var containerSelector = ${selectorJson};
  return new Promise(function(resolve) {
    // 你提供的「整段對話紀錄」容器：#chat-history / [data-test-id="chat-history-container"]
    // 只在這個容器內抓取訊息，避免混入左側對話清單/其他區塊。
    var historyRoot =
      document.querySelector('#chat-history [data-test-id="chat-history-container"]') ||
      document.querySelector('[data-test-id="chat-history-container"]') ||
      document.querySelector('#chat-history') ||
      (document.querySelector('main, [role="main"]') || document.body);

    // 監聽的 container：以 chat-history 容器本體為準（避免 selector 不在其內導致直接回空）
    // 若 containerSelector 在 historyRoot 內找得到，就用它；否則 fallback 到 historyRoot 本身
    var container = (historyRoot && historyRoot.querySelector(containerSelector)) || historyRoot;
    if (!container) { resolve({ text: '', debug: { convModelCount: 0, globalModelCount: 0, source: 'no_history_root', usedIndex: -1 }, finishReason: 'no_history_root' }); return; }
    var startTime = Date.now();
    var minWaitMs = 3000;
    var stableTimer = null;
    var stableDelay = 800;
    var totalTimeout = 90000;
    var hasResolved = false;
    function getLastMessageText() {
      function looksLikeSidebar(t) {
        if (!t || t.length < 10) return false;
        var sidebarWords = ['新的對話', '我的內容', '設定與說明', 'YiyiNina', 'message-actions-hover-boundary', '開啟對話與提供帮助', '問候與服务'];
        for (var i = 0; i < sidebarWords.length; i++) { if (t.indexOf(sidebarWords[i]) !== -1) return true; }
        if ((t.match(/\\b(對話|指南|計畫|對策|比較|連結|設定)\\b/g) || []).length >= 3) return true;
        return false;
      }
      function looksLikeTitleOrLink(t) {
        if (!t || t.length < 5) return true;
        if (t.length < 55 && t.indexOf('\\n') === -1 && (t.split(/\\s+/).length < 12)) return true;
        var titleLike = /^(Troubleshooting|Certificate|Verification|Error|Click here|See more|Read more|Download|Sign in|Get started|API|Documentation)/i;
        if (titleLike.test(t.trim())) return true;
        return false;
      }
      function accept(t) { return t.length > 0 && !looksLikeSidebar(t) && !looksLikeTitleOrLink(t); }
      var debug = { convModelCount: 0, globalModelCount: 0, source: '', usedIndex: -1 };
      // 一輪對話容器：.conversation-container.message-actions-hover-boundary
      // 只在 historyRoot 內找，避免抓到側欄/清單
      var conv =
        (historyRoot && historyRoot.querySelector('.conversation-container.message-actions-hover-boundary')) ||
        (historyRoot && historyRoot.querySelector('.conversation-container')) ||
        null;
      if (conv) {
        var inConv = conv.getElementsByTagName('model-response');
        debug.convModelCount = inConv.length;
        if (inConv.length > 0) {
          for (var i = inConv.length - 1; i >= 0; i--) {
            var t = (inConv[i].textContent || '').trim();
            if (accept(t)) { debug.source = 'conv_accept'; debug.usedIndex = i; return { text: t, debug: debug }; }
          }
          var t0 = (inConv[inConv.length - 1].textContent || '').trim();
          if (t0.length > 0 && !looksLikeSidebar(t0)) { debug.source = 'conv_last'; debug.usedIndex = inConv.length - 1; return { text: t0, debug: debug }; }
          t0 = (inConv[0].textContent || '').trim();
          if (t0.length > 0 && !looksLikeSidebar(t0)) { debug.source = 'conv_first'; debug.usedIndex = 0; return { text: t0, debug: debug }; }
        }
      }
      // fallback：也只在 historyRoot 內掃 model-response
      var modelResponses = (historyRoot && historyRoot.querySelectorAll('model-response')) || [];
      debug.globalModelCount = modelResponses.length || 0;
      if (modelResponses.length > 0) {
        for (var i = modelResponses.length - 1; i >= 0; i--) {
          var t = (modelResponses[i].textContent || '').trim();
          if (accept(t)) { debug.source = 'global_accept'; debug.usedIndex = i; return { text: t, debug: debug }; }
        }
        var t0 = (modelResponses[modelResponses.length - 1].textContent || '').trim();
        if (t0.length > 0 && !looksLikeSidebar(t0)) { debug.source = 'global_last'; debug.usedIndex = modelResponses.length - 1; return { text: t0, debug: debug }; }
        t0 = (modelResponses[0].textContent || '').trim();
        if (t0.length > 0 && !looksLikeSidebar(t0)) { debug.source = 'global_first'; debug.usedIndex = 0; return { text: t0, debug: debug }; }
      }
      var c = container;
      if (!c) return { text: '', debug: debug };
      var inContainer = c.getElementsByTagName('model-response');
      if (inContainer.length > 0) {
        for (var i = inContainer.length - 1; i >= 0; i--) {
          var t = (inContainer[i].textContent || '').trim();
          if (accept(t)) { debug.source = 'container_accept'; debug.usedIndex = i; return { text: t, debug: debug }; }
        }
        var t0 = (inContainer[inContainer.length - 1].textContent || '').trim();
        if (t0.length > 0 && !looksLikeSidebar(t0)) { debug.source = 'container_last'; debug.usedIndex = inContainer.length - 1; return { text: t0, debug: debug }; }
        t0 = (inContainer[0].textContent || '').trim();
        if (t0.length > 0 && !looksLikeSidebar(t0)) { debug.source = 'container_first'; debug.usedIndex = 0; return { text: t0, debug: debug }; }
      }
      var skipRe = /請在這裡輸入|問問 Gemini|快捷|思考型|傳送訊息|麥克風|Gemini 可能會出錯/;
      function isInputLike(t) { return !t || t.length < 15 || skipRe.test(t); }
      var sel = '[role="article"], [data-message-type="model"], [data-model-response], div[class*="model"], div[class*="assistant"], section[role="region"], div[class*="message"], div[class*="bubble"], div[class*="response"], div[class*="content"]';
      var candidates = c.querySelectorAll(sel);
      for (var i = candidates.length - 1; i >= 0; i--) {
        var t = (candidates[i].textContent || '').trim();
        if (t.length > 20 && !isInputLike(t) && !looksLikeSidebar(t)) { debug.source = 'candidates'; return { text: t, debug: debug }; }
      }
      var articles = c.querySelectorAll('[role="article"]');
      if (articles.length > 0) {
        var t = (articles[articles.length - 1].textContent || '').trim();
        if (t.length > 0 && !looksLikeSidebar(t)) { debug.source = 'articles'; return { text: t, debug: debug }; }
      }
      var children = c.children;
      for (var i = children.length - 1; i >= 0; i--) {
        var t = (children[i].textContent || '').trim();
        if (t.length > 20 && !isInputLike(t) && !looksLikeSidebar(t)) { debug.source = 'children'; return { text: t, debug: debug }; }
      }
      var all = c.querySelectorAll('div, section, article, p');
      for (var i = all.length - 1; i >= 0; i--) {
        var el = all[i];
        var t = (el.textContent || '').trim();
        if (t.length > 30 && !isInputLike(t) && !looksLikeSidebar(t) && (el.children.length === 0 || el.textContent.length < 5000)) { debug.source = 'all'; return { text: t, debug: debug }; }
      }
      var full = (c.textContent || '').trim();
      var idx = Math.max(full.lastIndexOf('問問 Gemini'), full.lastIndexOf('請在這裡輸入'), full.lastIndexOf('傳送訊息'));
      if (idx > 50) full = full.slice(0, idx).trim();
      if (full.length > 0 && !looksLikeSidebar(full)) { debug.source = 'full'; return { text: full, debug: debug }; }
      return { text: '', debug: debug };
    }
    var finishReason = 'timeout';
    function finish(reason) {
      if (reason) finishReason = reason;
      if (hasResolved) return;
      if (Date.now() - startTime < minWaitMs) return;
      hasResolved = true;
      if (stableTimer) clearTimeout(stableTimer);
      if (appearedFinishTimer) clearTimeout(appearedFinishTimer);
      if (sendCheckInterval) clearInterval(sendCheckInterval);
      observer.disconnect();
      if (typeof sendButtonObserver !== 'undefined' && sendButtonObserver) sendButtonObserver.disconnect();
      var result = getLastMessageText();
      if (result && typeof result === 'object' && result.debug) result.finishReason = finishReason;
      resolve(result);
    }
    function debugLog(msg, data) {
      try { if (typeof window.__geminiDebugLog === 'function') window.__geminiDebugLog(msg, data); } catch (e) {}
    }
    // 只認 aria-label = 傳送訊息（回覆中同一顆會變成「停止回覆」，不能認 class send-button）
    function getSendButton() {
      return document.querySelector('button[aria-label="傳送訊息"]');
    }
    function isSendButtonVisible() {
      var sendBtn = getSendButton();
      if (!sendBtn) return false;
      var style = window.getComputedStyle(sendBtn);
      var r = sendBtn.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity) > 0 && r.width > 0 && r.height > 0;
    }
    // 回覆完畢 = 曾消失過 且 當下按鈕 aria-label 是「傳送訊息」（不要求 w/h>0，DOM 常先改 label 再 layout）
    var sendButtonHasGoneAway = false;
    var appearedFinishTimer = null; // 獨立計時器，不被 MutationObserver 清除，否則串流 DOM 變動會一直 reset 導致永不結束
    function onSendButtonAppeared() {
      if (sendStabilityScheduled) return;
      if (!sendButtonHasGoneAway) return;
      if (!getSendButton()) return;
      sendStabilityScheduled = true;
      debugLog('send_btn_appeared', { scheduled: true });
      if (appearedFinishTimer) clearTimeout(appearedFinishTimer);
      appearedFinishTimer = setTimeout(function() { appearedFinishTimer = null; finish('send_button'); }, stableDelay);
    }
    var observer = new MutationObserver(function() {
      if (stableTimer) clearTimeout(stableTimer);
      stableTimer = setTimeout(function() {
        if (!getSendButton()) sendButtonHasGoneAway = true;
        else if (sendButtonHasGoneAway && getSendButton()) finish('stable_and_send');
      }, stableDelay);
    });
    observer.observe(container, { childList: true, subtree: true, characterData: true });
    var sendCheckInterval = null;
    var sendStabilityScheduled = false;
    var pollCount = 0;
    // 監聽整頁子節點新增：傳送訊息按鈕被加回 DOM 時，若已曾消失過則視為回覆完畢
    var sendButtonObserver = new MutationObserver(function(mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type !== 'childList' || !m.addedNodes || m.addedNodes.length === 0) continue;
        debugLog('childList_added', { addedNodes: m.addedNodes.length });
        for (var j = 0; j < m.addedNodes.length; j++) {
          var node = m.addedNodes[j];
          if (node.nodeType !== 1) continue;
          var btn = null;
          if (node.tagName === 'BUTTON') {
            if ((node.getAttribute('aria-label') || '') === '傳送訊息' || (node.className || '').indexOf('send-button') !== -1) btn = node;
          }
          if (!btn && node.querySelector) btn = node.querySelector('button[aria-label="傳送訊息"], button.send-button');
          if (btn) { sendButtonHasGoneAway = true; onSendButtonAppeared(); return; }
        }
      }
    });
    try {
      sendButtonObserver.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    // 輪詢：以「當下有沒有 aria-label=傳送訊息」判斷，曾消失過且再出現（label 變回傳送訊息）就結束
    setTimeout(function() {
      sendCheckInterval = setInterval(function() {
        var has傳送 = !!getSendButton();
        if (!has傳送) sendButtonHasGoneAway = true;
        else onSendButtonAppeared();
        pollCount++;
        if (pollCount % 10 === 1) {
          var btn = getSendButton();
          var reason = 'no_btn';
          var ariaLabel = null;
          var hasSendClass = false;
          if (btn) {
            ariaLabel = btn.getAttribute('aria-label');
            hasSendClass = (btn.className || '').indexOf('send-button') !== -1;
            var st = window.getComputedStyle(btn);
            var r = btn.getBoundingClientRect();
            var v = st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity) > 0 && r.width > 0 && r.height > 0;
            reason = v ? 'visible' : 'hidden w=' + Math.round(r.width) + ' h=' + Math.round(r.height);
          }
          debugLog('poll_send_btn', { found: !!btn, ariaLabel: ariaLabel, hasSendClass: hasSendClass, visible: !!btn && isSendButtonVisible(), goneAway: sendButtonHasGoneAway, reason: reason, scheduled: sendStabilityScheduled });
        }
      }, 350);
    }, 500);
    setTimeout(function() { finish('timeout'); }, totalTimeout);
  });
})()
`);

    let responseText: string;
    const res = response as { text?: string; debug?: { convModelCount?: number; globalModelCount?: number; source?: string; usedIndex?: number }; finishReason?: string } | string;
    if (res && typeof res === 'object' && typeof res.text === 'string') {
      responseText = res.text;
      logger.info('[capture] 結束原因 finishReason', { finishReason: res.finishReason || 'unknown' });
      if (res.debug) {
        logger.info('[capture] DOM 除錯', {
          convModelCount: res.debug.convModelCount,
          globalModelCount: res.debug.globalModelCount,
          source: res.debug.source,
          usedIndex: res.debug.usedIndex,
        });
      }
    } else {
      responseText = (response ?? '') as string;
    }
    responseText = this.sanitizeResponseText(responseText);
    const len = responseText.length;
    const prefix = responseText.slice(0, 120).replace(/\n/g, ' ');
    const suffix = len > 120 ? responseText.slice(-80).replace(/\n/g, ' ') : '';
    logger.info('[capture] 撈到「最新一則」模型回覆', {
      length: len,
      prefix: prefix || '(空)',
      suffix: suffix || '(無)',
    });
    if (!responseText || responseText.startsWith('Error:')) {
      logger.warn('[capture] 回覆為空或錯誤', { snippet: responseText.slice(0, 80) });
    }
    return responseText;
  }

  /** 最後一次從頁面擷取的完整對話（每次 sendMessage / sendMultimodalMessage 後更新） */
  private lastFullConversation: Array<{ role: 'user' | 'model'; content: string }> = [];

  /**
   * 從當前頁面擷取完整對話（所有 user / model 訊息，依 DOM 順序）
   * 用於每次回應後寫入 store，之後可透過 API 取得全部對話。
   */
  async getFullConversationFromPage(): Promise<
    Array<{ role: 'user' | 'model'; content: string }>
  > {
    if (!this.page) {
      return [];
    }
    const raw = await this.page.evaluate(`
      (function() {
        var historyRoot =
          document.querySelector('#chat-history [data-test-id="chat-history-container"]') ||
          document.querySelector('[data-test-id="chat-history-container"]') ||
          document.querySelector('#chat-history') ||
          (document.querySelector('main, [role="main"]') || document.body);
        function looksLikeSidebar(t) {
          if (!t || t.length < 10) return false;
          var sidebarWords = ['新的對話', '我的內容', '設定與說明', 'YiyiNina', 'message-actions-hover-boundary', '開啟對話與提供帮助', '問候與服务'];
          for (var i = 0; i < sidebarWords.length; i++) { if (t.indexOf(sidebarWords[i]) !== -1) return true; }
          if ((t.match(/\\b(對話|指南|計畫|對策|比較|連結|設定)\\b/g) || []).length >= 3) return true;
          return false;
        }
        function isInputLike(t) {
          if (!t || t.length < 15) return true;
          return /請在這裡輸入|問問 Gemini|快捷|思考型|傳送訊息|麥克風|Gemini 可能會出錯/.test(t);
        }
        // 多輪對話：每輪一個 .conversation-container，內有 user-query + model-response
        var containers = historyRoot ? historyRoot.querySelectorAll('.conversation-container') : [];
        if (!containers || containers.length === 0) return [];

        var out = [];
        for (var c = 0; c < containers.length; c++) {
          var conv = containers[c];
          // 一輪內順序：user-query 再 model-response
          var userEl = conv.querySelector('user-query');
          var modelEl = conv.querySelector('model-response');
          if (userEl) {
            var q =
              userEl.querySelector('.query-text') ||
              userEl.querySelector('[id^=\"user-query-content-\"] .query-text') ||
              userEl;
            var userText = (q.textContent || '').trim();
            if (userText && userText.length >= 1 && !looksLikeSidebar(userText) && !isInputLike(userText)) {
              out.push({ role: 'user', content: userText });
            }
          }
          if (modelEl) {
            var m =
              modelEl.querySelector('message-content .markdown') ||
              modelEl.querySelector('[id^=\"model-response-message-content\"]') ||
              modelEl;
            var modelText = (m.textContent || '').trim();
            if (modelText && modelText.length >= 1 && !looksLikeSidebar(modelText) && !isInputLike(modelText)) {
              out.push({ role: 'model', content: modelText });
            }
          }
        }
        return out;
      })();
    `);
    const parsed = (raw ?? []) as Array<{ role: string; content: string }>;
    const result: Array<{ role: 'user' | 'model'; content: string }> = [];
    for (const item of parsed) {
      const role = item.role === 'user' ? 'user' : 'model';
      const content = this.sanitizeResponseText(String(item.content ?? '').trim());
      if (content.length > 0) result.push({ role, content });
    }
    logger.info('[capture] 撈到完整對話', { messageCount: result.length });
    result.forEach((m, i) => {
      const snippet = m.content.slice(0, 80).replace(/\n/g, ' ');
      logger.info(`[capture] 對話[${i}] ${m.role} len=${m.content.length}`, { snippet: snippet || '(空)' });
    });
    return result;
  }

  /**
   * 回傳最後一次從頁面擷取的完整對話（sendMessage / sendMultimodalMessage 後會更新）
   */
  getLastFullConversation(): Array<{ role: 'user' | 'model'; content: string }> {
    return [...this.lastFullConversation];
  }

  /**
   * 移除混入的 UI 片段（如模型名稱「快捷」、免責「可能會出錯，請查證」等）
   */
  private sanitizeResponseText(text: string): string {
    if (!text.trim()) return text;
    const uiFragments = [
      /快捷\s*Gemini\s*可能會出錯，請查證\.?/g,
      /Gemini\s*可能會出錯，請查證\.?/g,
      /可能會出錯，請查證\.?/g,
      /^快捷\s*$/gm,
      /^\s*快捷\s*$/gm,
    ];
    let out = text;
    for (const re of uiFragments) {
      out = out.replace(re, '');
    }
    return out.replace(/\n{3,}/g, '\n\n').trim();
  }

  /**
   * 若請求的 model 與頁面目前選中的不同，則開啟模式挑選器並切換到對應選項
   */
  private async ensureModelSelected(displayName: string): Promise<void> {
    if (!this.page || !displayName.trim()) return;

    const current = await this.page.evaluate(`
      (function() {
        var btn = document.querySelector('[data-test-id="bard-mode-menu-button"] .logo-pill-label-container, [data-test-id="bard-mode-menu-button"] [class*="label"], [aria-label="開啟模式挑選器"] .logo-pill-label-container');
        return btn ? (btn.innerText || btn.textContent || '').trim().replace(/\\s*keyboard_arrow_down\\s*/gi,'').trim() : '';
      })()
    `);
    const currentNorm = (current as string).replace(/\s+/g, ' ').trim();
    const wantNorm = displayName.replace(/\s+/g, ' ').trim();
    if (currentNorm === wantNorm) {
      logger.debug('Model already selected', { displayName });
      return;
    }

    const openSelectors = [
      '[data-test-id="bard-mode-menu-button"]',
      '[data-test-id="bard-mode-menu-button"] button',
      '[aria-label="開啟模式挑選器"]',
      '[aria-label="開啟模式挑選器"] button',
    ];
    let opened = false;
    for (const sel of openSelectors) {
      try {
        const el = await this.page.$(sel);
        if (el) {
          await el.click();
          await el.dispose();
          opened = true;
          break;
        }
      } catch {
        // continue
      }
    }
    if (!opened) {
      logger.warn('Could not open mode selector to switch model', { displayName });
      return;
    }

    await new Promise((r) => setTimeout(r, 900));


    const testIdSuffix = displayName.trim() === 'Pro' ? 'pro' : displayName.trim();
    const testIdSelector = `[data-test-id="bard-mode-option-${testIdSuffix}"]`;
    let clicked = false;
    try {
      const optionEl = await this.page.$(testIdSelector);
      if (optionEl) {
        await optionEl.click();
        await optionEl.dispose();
        clicked = true;
        logger.debug('Switched model via data-test-id', { displayName, selector: testIdSelector });
      }
    } catch {
      // fallback to text match
    }

    if (!clicked) {
      const nameJson = JSON.stringify(displayName);
      clicked = await this.page.evaluate(`
        (function() {
          var want = (${nameJson}).trim();
          var sel = '[data-test-id^="bard-mode-option-"], .bard-mode-list-button, [role="menuitemradio"]';
          var all = document.querySelectorAll(sel);
          for (var i = 0; i < all.length; i++) {
            var t = (all[i].innerText || all[i].textContent || '').trim();
            var firstLine = t.split('\\n')[0].trim();
            if (t.indexOf(want) !== -1 || want.indexOf(firstLine) !== -1 || firstLine.indexOf(want) !== -1) {
              all[i].click();
              return true;
            }
          }
          return false;
        })()
      `) as boolean;
    }
    if (!clicked) logger.warn('Could not find mode option to click', { displayName });
    await new Promise((r) => setTimeout(r, 400));
    await this.page.keyboard.press('Escape');
  }

  /**
   * 發送消息
   * 必要時先切換模型，再定位輸入框、輸入文本、點擊發送、等待響應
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
      if (options?.modelDisplayName) {
        await this.ensureModelSelected(options.modelDisplayName);
      }

      logger.info('Sending message', {
        conversationId: options?.conversationId || 'default',
        messageLength: message.length,
      });

      // 1. 輸入消息
      await this.typeMessage(message);

      // 2. 等待發送按鈕出現（輸入後 UI 才會顯示按鈕），再點擊
      const sendButton = await this.waitForSendButton();
      if (!sendButton) {
        throw new Error('Could not locate send button');
      }

      logger.debug('Clicking send button');
      await sendButton.click();

      // 3. 短暫等回應區出現即開始監聽（太晚會漏掉開頭，只抓到結尾）
      await new Promise((r) => setTimeout(r, 800));

      // 4. 等待响應
      const response = await Promise.race([
        this.waitForResponse(),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('Response wait timeout')), timeout)
        ),
      ]);

      // 5. 每次回應後擷取完整對話並存到 lastFullConversation，供 API 寫入 store / 查詢全部對話
      try {
        this.lastFullConversation = await this.getFullConversationFromPage();
        logger.info('[capture] sendMessage 後已更新 lastFullConversation', {
          messageCount: this.lastFullConversation.length,
        });
      } catch (e) {
        logger.warn('[capture] 擷取完整對話失敗', {
          error: e instanceof Error ? e.message : String(e),
        });
      }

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
   * 上傳圖像到頁面
   * 定位上傳輸入框，上傳圖像文件，等待上傳完成
   *
   * @param imagePath 圖像文件路徑
   * @throws 如果上傳失敗
   */
  private async uploadImage(imagePath: string): Promise<void> {
    if (!this.page) {
      throw new Error('Page not initialized');
    }

    const maxRetries = 2;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        logger.debug(`Uploading image (attempt ${attempt}/${maxRetries})`, {
          imagePath,
        });

        await this.multimodalService.uploadToPage(
          this.page,
          imagePath,
          TIMEOUTS.WAIT_FOR_ELEMENT_TIMEOUT
        );

        logger.info('Image uploaded successfully');
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const errorMsg = lastError.message;

        if (attempt < maxRetries) {
          logger.warn(`Upload attempt ${attempt} failed, retrying: ${errorMsg}`);
          // 等待 1 秒後重試
          await new Promise(resolve => setTimeout(resolve, 1000));
        } else {
          logger.error(`Image upload failed after ${maxRetries} attempts`);
        }
      }
    }

    if (lastError) {
      throw lastError;
    }
  }

  /**
   * 發送多模態消息（文本 + 圖像）
   * 驗證圖像 → 處理圖像 → 上傳 → 輸入文本 → 發送 → 等待響應
   *
   * @param text 文本內容
   * @param imagePath 圖像文件路徑或 base64 數據
   * @param options 發送選項
   * @returns 模型的響應文本
   * @throws 如果發送失敗
   */
  async sendMultimodalMessage(
    text: string,
    imagePath: string,
    options?: SendMultimodalMessageOptions
  ): Promise<string> {
    if (!this.isInitialized || !this.page) {
      throw new Error('GeminiCrawler not initialized');
    }

    const timeout = options?.timeout || TIMEOUTS.REQUEST_TIMEOUT;
    let processedImagePath: string | null = null;

    try {
      logger.info('Sending multimodal message', {
        textLength: text.length,
        imagePathLength: imagePath.length,
        conversationId: options?.conversationId || 'default',
      });

      // 1. 檢查 imagePath 是否為 base64 或文件路徑
      let finalImagePath = imagePath;

      if (imagePath.startsWith('data:image/') || imagePath.includes(',')) {
        // Base64 data URL - 提取 MIME 類型和數據
        const matches = imagePath.match(/^data:([^;]+);base64,(.+)$/);
        if (matches) {
          const [, mimeType, base64Data] = matches;
          logger.debug('Processing base64 image data', { mimeType });

          const result = await this.multimodalService.processImage(base64Data, mimeType);
          finalImagePath = result.path;
          processedImagePath = result.path;

          logger.info('Base64 image processed and saved', {
            path: result.path,
            size: result.size,
            wasCompressed: result.wasCompressed,
          });
        }
      } else if (imagePath.includes(';base64')) {
        // 標準 base64 編碼 - 嘗試提取
        const parts = imagePath.split(';base64,');
        if (parts.length === 2) {
          const mimeType = parts[0].replace('data:', '');
          const base64Data = parts[1];

          const result = await this.multimodalService.processImage(base64Data, mimeType);
          finalImagePath = result.path;
          processedImagePath = result.path;
        }
      }

      // 2. 上傳圖像
      await this.uploadImage(finalImagePath);

      // 3. 輸入文本消息
      await this.typeMessage(text);

      // 4. 等待發送按鈕出現後點擊
      const sendButton = await this.waitForSendButton();
      if (!sendButton) {
        throw new Error('Could not locate send button');
      }

      logger.debug('Clicking send button for multimodal message');
      await sendButton.click();

      await new Promise((r) => setTimeout(r, 800));

      // 5. 等待響應
      const response = await Promise.race([
        this.waitForResponse(),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('Response wait timeout')), timeout)
        ),
      ]);

      // 6. 擷取完整對話供 API 寫入 store
      try {
        this.lastFullConversation = await this.getFullConversationFromPage();
      } catch (e) {
        logger.warn('Failed to fetch full conversation from page', {
          error: e instanceof Error ? e.message : String(e),
        });
      }

      logger.info('Multimodal message sent and response received', {
        responseLength: response.length,
        conversationId: options?.conversationId || 'default',
      });

      return response;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to send multimodal message: ${errorMsg}`, {
        conversationId: options?.conversationId || 'default',
        error: errorMsg,
      });
      throw error;
    } finally {
      // 清理臨時文件
      if (processedImagePath) {
        try {
          await this.multimodalService.cleanup(processedImagePath);
        } catch (cleanupError) {
          const errorMsg =
            cleanupError instanceof Error
              ? cleanupError.message
              : String(cleanupError);
          logger.warn(`Failed to cleanup temp image: ${errorMsg}`);
        }
      }
    }
  }

  /**
   * 上傳圖像並發送多模態消息
   * 便利方法：直接上傳本地圖像文件並與文本一起發送
   *
   * @param text 文本內容
   * @param imageFilePath 本地圖像文件完整路徑
   * @param options 發送選項
   * @returns 模型的響應文本
   * @throws 如果發送失敗
   */
  async sendMultimodalMessageWithFile(
    text: string,
    imageFilePath: string,
    options?: SendMultimodalMessageOptions
  ): Promise<string> {
    if (!this.isInitialized || !this.page) {
      throw new Error('GeminiCrawler not initialized');
    }

    try {
      logger.info('Sending multimodal message with file', {
        textLength: text.length,
        imageFilePath,
        conversationId: options?.conversationId || 'default',
      });

      // 驗證文件存在
      try {
        await fs.access(imageFilePath);
      } catch {
        throw new Error(`Image file not found: ${imageFilePath}`);
      }

      // 直接使用文件路徑發送（不需要處理 base64）
      return await this.sendMultimodalMessage(text, imageFilePath, options);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to send multimodal message with file: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 清理資源
   * 關閉頁面連接，清理臨時文件
   */
  async cleanup(): Promise<void> {
    try {
      if (this.page) {
        logger.info('Cleaning up GeminiCrawler');

        // 清理臨時目錄
        try {
          await this.multimodalService.cleanupTempDirectory();
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          logger.warn(`Failed to cleanup temp directory: ${errorMsg}`);
        }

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
   * 獲取多模態服務實例
   * 用於直接訪問多模態功能（如圖像驗證、壓縮等）
   */
  getMultimodalService(): MultimodalService {
    return this.multimodalService;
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
