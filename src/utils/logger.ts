import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { LOGGER_CONFIG } from '@/config/constants.js';

/**
 * Winston 日誌系統實現
 * 支持控制台、文件和錯誤日誌輸出
 * 自動輪轉日誌文件
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 確保日誌目錄存在
 */
function ensureLogDirectory(): void {
  const logDir = path.resolve(__dirname, '../../', LOGGER_CONFIG.LOG_DIR);
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
}

/**
 * 自定義日誌格式
 */
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.printf((info) => {
    const { timestamp, level, message, ...meta } = info;
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message} ${metaStr}`.trim();
  })
);

/**
 * 創建日誌轉運配置
 */
function createTransports(): winston.transport[] {
  ensureLogDirectory();

  const logDir = path.resolve(__dirname, '../../', LOGGER_CONFIG.LOG_DIR);
  const appLogPath = path.join(logDir, LOGGER_CONFIG.APP_LOG_FILE);
  const errorLogPath = path.join(logDir, LOGGER_CONFIG.ERROR_LOG_FILE);

  return [
    // 控制台輸出（彩色）
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        logFormat
      ),
    }),

    // 應用日誌文件
    new winston.transports.File({
      filename: appLogPath,
      format: logFormat,
      maxsize: LOGGER_CONFIG.MAX_SIZE,
      maxFiles: LOGGER_CONFIG.MAX_DAYS,
    }),

    // 錯誤日誌文件（單獨輸出）
    new winston.transports.File({
      filename: errorLogPath,
      level: 'error',
      format: logFormat,
      maxsize: LOGGER_CONFIG.MAX_SIZE,
      maxFiles: LOGGER_CONFIG.MAX_DAYS,
    }),
  ];
}

/**
 * 創建 Winston logger 實例
 */
function createLogger(): winston.Logger {
  return winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: logFormat,
    transports: createTransports(),
    exceptionHandlers: [
      new winston.transports.File({
        filename: path.resolve(
          __dirname,
          '../../',
          LOGGER_CONFIG.LOG_DIR,
          'exceptions.log'
        ),
      }),
    ],
    rejectionHandlers: [
      new winston.transports.File({
        filename: path.resolve(
          __dirname,
          '../../',
          LOGGER_CONFIG.LOG_DIR,
          'rejections.log'
        ),
      }),
    ],
  });
}

// 全局 logger 實例
const logger = createLogger();

/**
 * 帶模塊名稱的日誌輔助函數
 */
class Logger {
  /**
   * 創建帶有模塊名稱的日誌記錄器
   */
  static createLogger(moduleName: string): ModuleLogger {
    return new ModuleLogger(moduleName, logger);
  }

  /**
   * 獲取全局 logger 實例
   */
  static getLogger(): winston.Logger {
    return logger;
  }
}

/**
 * 模塊日誌記錄器
 * 自動在日誌中包含模塊名稱
 */
class ModuleLogger {
  constructor(private moduleName: string, private logger: winston.Logger) {}

  /**
   * 記錄錯誤日誌
   */
  error(message: string, meta?: Record<string, unknown>): void {
    this.logger.error(`[${this.moduleName}] ${message}`, meta);
  }

  /**
   * 記錄警告日誌
   */
  warn(message: string, meta?: Record<string, unknown>): void {
    this.logger.warn(`[${this.moduleName}] ${message}`, meta);
  }

  /**
   * 記錄信息日誌
   */
  info(message: string, meta?: Record<string, unknown>): void {
    this.logger.info(`[${this.moduleName}] ${message}`, meta);
  }

  /**
   * 記錄調試日誌
   */
  debug(message: string, meta?: Record<string, unknown>): void {
    this.logger.debug(`[${this.moduleName}] ${message}`, meta);
  }

  /**
   * 記錄及時日誌
   */
  verbose(message: string, meta?: Record<string, unknown>): void {
    this.logger.debug(`[${this.moduleName}] ${message}`, meta);
  }
}

export { Logger, ModuleLogger };
export default Logger;
