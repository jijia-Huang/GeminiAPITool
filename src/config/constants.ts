import config from './env.js';

/**
 * 全局常量定義
 */

// Gemini 應用 URL
export const GEMINI_URL = 'https://gemini.google.com/app';

// API 服務器端口
export const API_PORT = config.port;

// 日誌級別
export const LOG_LEVEL = config.logLevel;

// 超時常量（毫秒）
export const TIMEOUTS = {
  /** 單個 HTTP 請求超時時間 */
  REQUEST_TIMEOUT: config.requestTimeout,

  /** 瀏覽器會話超時時間 */
  SESSION_TIMEOUT: 1800000, // 30 分鐘

  /** Puppeteer 頁面加載超時 */
  PAGE_LOAD_TIMEOUT: config.browserTimeout,

  /** 等待元素出現的超時 */
  WAIT_FOR_ELEMENT_TIMEOUT: 10000,

  /** 等待導航完成的超時 */
  WAIT_FOR_NAVIGATION_TIMEOUT: config.browserTimeout,

  /** 連接建立超時 */
  CONNECTION_TIMEOUT: 15000,
} as const;

// 隊列配置
export const QUEUE_CONFIG = {
  /** 最大隊列大小 */
  MAX_SIZE: config.maxQueueSize,

  /** 隊列處理間隔（毫秒） */
  PROCESS_INTERVAL: 100,

  /** 隊列重試次數 */
  MAX_RETRIES: 3,

  /** 重試延遲（毫秒） */
  RETRY_DELAY: 1000,
} as const;

// Puppeteer 瀏覽器配置
export const BROWSER_CONFIG = {
  /** 是否使用無頭模式 */
  headless: config.headless,

  /** 禁用沙箱模式（某些環境需要） */
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--single-process',
  ],

  /** 自定義瀏覽器路徑 */
  executablePath: config.puppeteerExecutablePath || undefined,
} as const;

// UI 選擇器相關常量
export const SELECTORS = {
  // 輸入框選擇器（多個備選方案）
  INPUT_FIELD: [
    'div[contenteditable="true"]',
    'textarea[id*="prompt"]',
    '[role="textbox"]',
    'input[type="text"]',
  ],

  // 發送按鈕選擇器
  SEND_BUTTON: [
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
    'button:contains("Send")',
    '[role="button"][aria-label*="send"]',
  ],

  // 響應容器選擇器
  RESPONSE_CONTAINER: [
    'div[role="main"]',
    '[role="article"]',
    'div.message-container',
    'div[aria-label*="response"]',
  ],

  // 登錄相關選擇器
  LOGIN_EMAIL_INPUT: 'input[type="email"]',
  LOGIN_PASSWORD_INPUT: 'input[type="password"]',
  LOGIN_SUBMIT_BUTTON: 'button:contains("Next"), button:contains("Sign in")',

  // 消息相關選擇器
  MESSAGE: '[role="article"]',
  USER_MESSAGE: '[role="article"][data-author="user"]',
  MODEL_MESSAGE: '[role="article"][data-author="model"]',
} as const;

// 日誌配置
export const LOGGER_CONFIG = {
  /** 日誌輸出目錄 */
  LOG_DIR: config.logDir,

  /** 應用日誌文件名 */
  APP_LOG_FILE: 'app.log',

  /** 錯誤日誌文件名 */
  ERROR_LOG_FILE: 'error.log',

  /** 日誌輪轉 - 按日期 */
  MAX_DAYS: 14,

  /** 日誌輪轉 - 按大小（字節） */
  MAX_SIZE: 104857600, // 100 MB

  /** 日誌格式 */
  LOG_FORMAT: '[%timestamp%] [%level%] [%module%] %message%',
} as const;

// API 速率限制
export const RATE_LIMIT_CONFIG = {
  /** 時間窗口（毫秒） */
  WINDOW_MS: config.rateLimitWindowMs,

  /** 時間窗口內允許的最大請求數 */
  MAX_REQUESTS: config.rateLimitMaxRequests,

  /** 是否跳過成功的請求 */
  SKIP_SUCCESSFUL_REQUESTS: false,

  /** 是否跳過失敗的請求 */
  SKIP_FAILED_REQUESTS: false,
} as const;

// 存儲配置
export const STORAGE_CONFIG = {
  /** 數據存儲目錄 */
  DATA_DIR: config.dataDir,

  /** 對話記錄存儲目錄 */
  CONVERSATIONS_DIR: `${config.dataDir}/conversations`,

  /** 會話狀態存儲目錄 */
  SESSIONS_DIR: `${config.dataDir}/sessions`,

  /** 數據文件格式 */
  FILE_FORMAT: 'json',
} as const;

// 調試配置
export const DEBUG_CONFIG = {
  /** 全局調試模式 */
  ENABLED: config.debug,

  /** 是否記錄所有 API 請求/響應 */
  LOG_API_PAYLOADS: config.debug,

  /** 是否保存瀏覽器截圖 */
  SAVE_SCREENSHOTS: config.debug,

  /** 是否保存 HTML 快照 */
  SAVE_HTML_SNAPSHOTS: config.debug,
} as const;

export default {
  GEMINI_URL,
  API_PORT,
  LOG_LEVEL,
  TIMEOUTS,
  QUEUE_CONFIG,
  BROWSER_CONFIG,
  SELECTORS,
  LOGGER_CONFIG,
  RATE_LIMIT_CONFIG,
  STORAGE_CONFIG,
  DEBUG_CONFIG,
};
