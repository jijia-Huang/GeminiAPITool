import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * 初始化環境變量並進行驗證
 * 從 .env.local 文件加載環境配置
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../../.env.local');

// 加載環境變量
dotenv.config({ path: envPath });

/**
 * 必需的環境變量清單
 */
const REQUIRED_ENV_VARS = [
  'PORT',
  'NODE_ENV',
  'LOG_LEVEL',
];

/**
 * 驗證必需環境變量是否存在
 */
function validateRequiredEnvVars(): void {
  const missing = REQUIRED_ENV_VARS.filter(
    (varName) => !process.env[varName]
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
      `Please check .env.local file or set them as system environment variables.`
    );
  }
}

/**
 * 獲取字符串類型的環境變量
 */
function getEnvString(key: string, defaultValue?: string): string {
  const value = process.env[key];
  if (!value && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is not set`);
  }
  return value || defaultValue || '';
}

/**
 * 獲取數字類型的環境變量
 */
function getEnvNumber(key: string, defaultValue?: number): number {
  const value = process.env[key];
  if (value === undefined && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is not set`);
  }
  if (value === undefined) {
    return defaultValue!;
  }
  const num = Number(value);
  if (isNaN(num)) {
    throw new Error(`Environment variable ${key} must be a number, got: ${value}`);
  }
  return num;
}

/**
 * 獲取布爾類型的環境變量
 */
function getEnvBoolean(key: string, defaultValue?: boolean): boolean {
  const value = process.env[key];
  if (value === undefined && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is not set`);
  }
  if (value === undefined) {
    return defaultValue!;
  }
  return value === 'true' || value === '1' || value === 'yes';
}

// 驗證必需變量
validateRequiredEnvVars();

/**
 * 配置對象 - 導出給其他模塊使用
 */
export const config = {
  // 服務器配置
  port: getEnvNumber('PORT', 3000),
  nodeEnv: getEnvString('NODE_ENV', 'development'),

  // 瀏覽器配置
  headless: getEnvBoolean('HEADLESS', true),
  browserTimeout: getEnvNumber('BROWSER_TIMEOUT', 30000),
  puppeteerExecutablePath: getEnvString('PUPPETEER_EXECUTABLE_PATH', ''),

  // 請求隊列配置
  maxQueueSize: getEnvNumber('MAX_QUEUE_SIZE', 100),
  requestTimeout: getEnvNumber('REQUEST_TIMEOUT', 60000),

  // 日誌配置
  logLevel: getEnvString('LOG_LEVEL', 'info') as 'error' | 'warn' | 'info' | 'debug',
  logDir: getEnvString('LOG_DIR', './logs'),

  // 數據存儲
  dataDir: getEnvString('DATA_DIR', './data'),

  // API 速率限制
  rateLimitWindowMs: getEnvNumber('RATE_LIMIT_WINDOW_MS', 900000),
  rateLimitMaxRequests: getEnvNumber('RATE_LIMIT_MAX_REQUESTS', 100),

  // 調試模式
  debug: getEnvBoolean('DEBUG', false),

  // Gemini 配置
  geminiUrl: getEnvString('GEMINI_URL', 'https://gemini.google.com/app'),
} as const;

export default config;
