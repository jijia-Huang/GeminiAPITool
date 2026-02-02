/**
 * 重試機制實現
 * 支持指數退避策略和可重試錯誤分類
 */

import { Logger } from '@/utils/logger.js';

const logger = Logger.createLogger('RetryUtils');

/**
 * 可重試的錯誤類型
 */
export type RetryableErrorType = 'timeout' | 'network' | 'session_expired';

/**
 * 不可重試的錯誤類型
 */
export type NonRetryableErrorType = 'auth_failed' | 'invalid_input' | 'rate_limited';

/**
 * 自定義重試錯誤類
 */
export class RetryableError extends Error {
  constructor(
    message: string,
    public readonly errorType: RetryableErrorType
  ) {
    super(message);
    this.name = 'RetryableError';
  }
}

/**
 * 非重試錯誤類
 */
export class NonRetryableError extends Error {
  constructor(
    message: string,
    public readonly errorType: NonRetryableErrorType
  ) {
    super(message);
    this.name = 'NonRetryableError';
  }
}

/**
 * 判斷錯誤是否可重試
 * @param error 要檢查的錯誤
 * @returns 錯誤是否可重試
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof RetryableError) {
    return true;
  }

  if (error instanceof NonRetryableError) {
    return false;
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // 檢查超時相關錯誤
    if (message.includes('timeout') || message.includes('timed out')) {
      return true;
    }

    // 檢查網絡相關錯誤
    if (
      message.includes('econnrefused') ||
      message.includes('econnreset') ||
      message.includes('ehostunreach') ||
      message.includes('network') ||
      message.includes('socket')
    ) {
      return true;
    }

    // 檢查會話過期相關錯誤
    if (message.includes('session') && message.includes('expired')) {
      return true;
    }

    // 檢查不可重試的錯誤
    if (message.includes('authentication') || message.includes('auth failed')) {
      return false;
    }

    if (message.includes('invalid') && message.includes('input')) {
      return false;
    }

    if (message.includes('rate limit') || message.includes('too many requests')) {
      return false;
    }
  }

  // 默認認為不可重試
  return false;
}

/**
 * 指數退避重試函數
 * 實現指數退避策略，每次重試時延遲翻倍
 *
 * @param fn 要執行的異步函數
 * @param maxRetries 最大重試次數（默認 3）
 * @param initialDelay 初始延遲（毫秒，默認 100）
 * @param maxDelay 最大延遲（毫秒，默認 10000）
 * @returns 函數執行結果
 * @throws 如果所有重試都失敗或遇到非重試錯誤
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 100,
  maxDelay: number = 10000
): Promise<T> {
  let lastError: unknown;
  let delay = initialDelay;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      logger.debug(`Attempt ${attempt + 1}/${maxRetries + 1}`, {
        delay: attempt > 0 ? delay : 0,
      });

      const result = await fn();
      return result;
    } catch (error) {
      lastError = error;

      // 如果錯誤不可重試，直接拋出
      if (!isRetryableError(error)) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.debug(`Non-retryable error encountered: ${errorMsg}`);
        throw error;
      }

      // 如果已達到最大重試次數，拋出錯誤
      if (attempt >= maxRetries) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.warn(`Max retries exceeded (${maxRetries}). Error: ${errorMsg}`);
        throw error;
      }

      // 等待後重試
      logger.debug(`Retryable error, waiting ${delay}ms before retry`, {
        attempt: attempt + 1,
        maxRetries,
        error: error instanceof Error ? error.message : String(error),
      });

      await new Promise(resolve => setTimeout(resolve, delay));

      // 計算下次延遲時間（指數退避，但不超過 maxDelay）
      delay = Math.min(delay * 2, maxDelay);
    }
  }

  // 不應該到達這裡，但以防萬一
  const errorMsg = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`Failed after ${maxRetries} retries: ${errorMsg}`);
}

/**
 * 帶超時的重試函數
 * 在指定時間內嘗試執行函數
 *
 * @param fn 要執行的異步函數
 * @param timeoutMs 超時時間（毫秒）
 * @param maxRetries 最大重試次數
 * @param initialDelay 初始延遲
 * @returns 函數執行結果
 * @throws 如果超時或所有重試都失敗
 */
export async function retryWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  maxRetries: number = 3,
  initialDelay: number = 100
): Promise<T> {
  return Promise.race([
    retryWithBackoff(fn, maxRetries, initialDelay),
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error(`Operation timed out after ${timeoutMs}ms`)),
        timeoutMs
      )
    ),
  ]);
}

export default {
  retryWithBackoff,
  retryWithTimeout,
  isRetryableError,
  RetryableError,
  NonRetryableError,
};
