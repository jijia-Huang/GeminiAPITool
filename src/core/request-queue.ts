/**
 * 請求隊列實現
 * 支持：
 * - 串行請求處理
 * - 隊列大小限制
 * - 單個請求超時控制
 * - 錯誤恢復和重試
 * - 進度追蹤
 */

import { Logger } from '@/utils/logger.js';
import { retryWithBackoff, isRetryableError } from '@/utils/retry.js';
import { v4 as uuidv4 } from 'uuid';

const logger = Logger.createLogger('RequestQueue');

/**
 * 隊列請求的狀態
 */
export enum RequestStatus {
  Pending = 'pending',
  Processing = 'processing',
  Completed = 'completed',
  Failed = 'failed',
}

/**
 * 單個隊列請求
 */
export interface QueueRequest {
  id: string;
  message: string;
  conversationId?: string;
  images?: string[]; // base64 或文件路徑
  timestamp: number;
  retries: number;
  status: RequestStatus;
  response?: string;
  error?: string;
}

/**
 * 隊列配置選項
 */
export interface QueueOptions {
  maxSize?: number;
  maxRetries?: number;
  requestTimeout?: number;
  initialRetryDelay?: number;
  maxRetryDelay?: number;
}

/**
 * 隊列狀態信息
 */
export interface QueueStatus {
  pending: number;
  processing: boolean;
  totalProcessed: number;
  totalFailed: number;
}

/**
 * 請求處理回調函數
 */
export type RequestProcessor = (request: QueueRequest) => Promise<string>;

/**
 * RequestQueue - 請求隊列實現
 * 支持串行請求處理、重試、超時控制
 */
export class RequestQueue {
  private queue: QueueRequest[] = [];
  private processing: boolean = false;
  private maxSize: number;
  private maxRetries: number;
  private requestTimeout: number;
  private initialRetryDelay: number;
  private maxRetryDelay: number;
  private processor: RequestProcessor | null = null;
  private totalProcessed: number = 0;
  private totalFailed: number = 0;

  constructor(options?: QueueOptions) {
    this.maxSize = options?.maxSize ?? 100;
    this.maxRetries = options?.maxRetries ?? 3;
    this.requestTimeout = options?.requestTimeout ?? 60000; // 60 秒
    this.initialRetryDelay = options?.initialRetryDelay ?? 100;
    this.maxRetryDelay = options?.maxRetryDelay ?? 10000;

    logger.info('RequestQueue initialized', {
      maxSize: this.maxSize,
      maxRetries: this.maxRetries,
      requestTimeout: this.requestTimeout,
    });
  }

  /**
   * 設置請求處理器
   * 處理器負責實際執行請求
   *
   * @param processor 請求處理函數
   */
  setProcessor(processor: RequestProcessor): void {
    logger.debug('Setting request processor');
    this.processor = processor;
  }

  /**
   * 將請求加入隊列
   * 返回請求 ID 供後續查詢使用
   *
   * @param request 要加入的請求
   * @returns 請求 ID
   * @throws 如果隊列已滿
   */
  async enqueue(
    request: Omit<QueueRequest, 'id' | 'timestamp' | 'retries' | 'status'>
  ): Promise<string> {
    // 檢查隊列是否已滿
    if (this.queue.length >= this.maxSize) {
      const errorMsg = `Queue is full (max size: ${this.maxSize})`;
      logger.warn(errorMsg, {
        queueSize: this.queue.length,
      });
      throw new Error(errorMsg);
    }

    // 創建完整的隊列請求對象
    const queueRequest: QueueRequest = {
      id: uuidv4(),
      message: request.message,
      conversationId: request.conversationId,
      images: request.images,
      timestamp: Date.now(),
      retries: 0,
      status: RequestStatus.Pending,
    };

    logger.debug('Request enqueued', {
      requestId: queueRequest.id,
      queueSize: this.queue.length + 1,
      messageLength: request.message.length,
    });

    this.queue.push(queueRequest);

    // 啟動隊列處理
    if (!this.processing) {
      this.processQueue().catch((error) => {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error(`Queue processing failed: ${errorMsg}`);
      });
    }

    return queueRequest.id;
  }

  /**
   * 處理隊列中的所有請求
   * 串行處理，同時只有一個請求在處理
   */
  private async processQueue(): Promise<void> {
    if (this.processing || !this.processor) {
      return;
    }

    this.processing = true;
    logger.debug('Queue processing started');

    try {
      while (this.queue.length > 0) {
        // 找到第一個待處理的請求
        const request = this.queue.find(r => r.status === RequestStatus.Pending);
        if (!request) {
          break;
        }

        await this.processRequest(request);
      }

      logger.debug('Queue processing completed', {
        totalProcessed: this.totalProcessed,
        totalFailed: this.totalFailed,
      });
    } finally {
      this.processing = false;
    }
  }

  /**
   * 處理單個請求
   * 包括重試邏輯和超時控制
   *
   * @param request 要處理的請求
   */
  private async processRequest(request: QueueRequest): Promise<void> {
    if (!this.processor) {
      throw new Error('Processor not set');
    }

    logger.info('Processing request', {
      requestId: request.id,
      conversationId: request.conversationId || 'default',
      messageLength: request.message.length,
    });

    request.status = RequestStatus.Processing;

    try {
      // 使用重試機制和超時控制
      const response = await Promise.race([
        retryWithBackoff(
          async () => {
            request.retries++;
            return await this.processor!(request);
          },
          this.maxRetries,
          this.initialRetryDelay,
          this.maxRetryDelay
        ),
        new Promise<string>((_, reject) =>
          setTimeout(
            () => reject(new Error('Request timeout')),
            this.requestTimeout
          )
        ),
      ]);

      request.response = response;
      request.status = RequestStatus.Completed;
      this.totalProcessed++;

      logger.info('Request completed successfully', {
        requestId: request.id,
        retries: request.retries - 1,
        responseLength: response.length,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);

      logger.error('Request failed', {
        requestId: request.id,
        retries: request.retries,
        error: errorMsg,
        isRetryable: isRetryableError(error),
      });

      request.error = errorMsg;
      request.status = RequestStatus.Failed;
      this.totalFailed++;
    }
  }

  /**
   * 獲取隊列中的請求（按狀態篩選）
   *
   * @param status 要篩選的狀態（可選）
   * @returns 匹配的請求列表
   */
  getRequests(status?: RequestStatus): QueueRequest[] {
    if (!status) {
      return [...this.queue];
    }
    return this.queue.filter(r => r.status === status);
  }

  /**
   * 按 ID 獲取請求
   *
   * @param id 請求 ID
   * @returns 請求對象或 undefined
   */
  getRequest(id: string): QueueRequest | undefined {
    return this.queue.find(r => r.id === id);
  }

  /**
   * 獲取隊列大小
   *
   * @returns 隊列中的請求數
   */
  getQueueSize(): number {
    return this.queue.length;
  }

  /**
   * 獲取隊列最大大小
   *
   * @returns 隊列的最大容量
   */
  getMaxSize(): number {
    return this.maxSize;
  }

  /**
   * 獲取隊列狀態
   *
   * @returns 包含隊列統計信息的對象
   */
  getQueueStatus(): QueueStatus {
    const pending = this.queue.filter(r => r.status === RequestStatus.Pending).length;

    return {
      pending,
      processing: this.processing,
      totalProcessed: this.totalProcessed,
      totalFailed: this.totalFailed,
    };
  }

  /**
   * 清空隊列
   * 清除所有待處理和已完成的請求
   */
  clear(): void {
    logger.info('Clearing queue', {
      size: this.queue.length,
    });
    this.queue = [];
  }

  /**
   * 清除已完成的請求
   * 只保留待處理和失敗的請求
   */
  clearCompleted(): void {
    const beforeSize = this.queue.length;
    this.queue = this.queue.filter(
      r => r.status === RequestStatus.Pending || r.status === RequestStatus.Failed
    );
    const removed = beforeSize - this.queue.length;

    logger.debug('Completed requests cleared', {
      removed,
      remaining: this.queue.length,
    });
  }

  /**
   * 清除失敗的請求
   */
  clearFailed(): void {
    const beforeSize = this.queue.length;
    this.queue = this.queue.filter(r => r.status !== RequestStatus.Failed);
    const removed = beforeSize - this.queue.length;

    logger.debug('Failed requests cleared', {
      removed,
      remaining: this.queue.length,
    });
  }

  /**
   * 獲取隊列中是否有待處理的請求
   */
  hasPendingRequests(): boolean {
    return this.queue.some(r => r.status === RequestStatus.Pending);
  }

  /**
   * 獲取隊列是否在處理中
   */
  isProcessing(): boolean {
    return this.processing;
  }

  /**
   * 等待隊列處理完成
   * 返回 Promise，當隊列為空且沒有正在處理的請求時解析
   */
  async waitForCompletion(): Promise<void> {
    return new Promise((resolve) => {
      const checkCompletion = () => {
        if (this.queue.length === 0 && !this.processing) {
          resolve();
        } else {
          setTimeout(checkCompletion, 100);
        }
      };
      checkCompletion();
    });
  }

  /**
   * 獲取失敗的請求列表
   */
  getFailedRequests(): QueueRequest[] {
    return this.queue.filter(r => r.status === RequestStatus.Failed);
  }

  /**
   * 獲取已完成的請求列表
   */
  getCompletedRequests(): QueueRequest[] {
    return this.queue.filter(r => r.status === RequestStatus.Completed);
  }

  /**
   * 統計信息
   */
  getStatistics(): {
    totalEnqueued: number;
    totalProcessed: number;
    totalFailed: number;
    successRate: number;
    pending: number;
  } {
    const totalEnqueued = this.totalProcessed + this.totalFailed + this.queue.length;
    const successRate =
      totalEnqueued > 0 ? (this.totalProcessed / (this.totalProcessed + this.totalFailed)) * 100 : 0;

    return {
      totalEnqueued,
      totalProcessed: this.totalProcessed,
      totalFailed: this.totalFailed,
      successRate: Math.round(successRate * 100) / 100,
      pending: this.queue.filter(r => r.status === RequestStatus.Pending).length,
    };
  }
}

export default RequestQueue;
