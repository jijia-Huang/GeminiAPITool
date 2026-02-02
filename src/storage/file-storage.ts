/**
 * 文件存儲抽象層
 * 提供跨平台的文件讀寫、目錄管理和文件鎖定機制
 */

import fs from 'fs/promises';
import path from 'path';
import { Logger } from '@/utils/logger.js';

const logger = Logger.createLogger('FileStorage');

/**
 * 文件存儲類 - 提供文件讀寫、目錄管理和並發控制
 */
export class FileStorage {
  // 使用 Map 存儲每個文件路徑的鎖定 Promise
  private lockManager: Map<string, Promise<void>> = new Map();

  /**
   * 讀取 JSON 文件
   * @param filePath 文件路徑
   * @returns 解析後的 JSON 對象
   * @throws 如果文件不存在或解析失敗
   */
  async readJSON<T>(filePath: string): Promise<T> {
    return this.withLock(filePath, async () => {
      try {
        const absolutePath = path.resolve(filePath);
        logger.debug('Reading JSON file', { path: absolutePath });

        const content = await fs.readFile(absolutePath, 'utf-8');
        const data = JSON.parse(content) as T;

        logger.debug('JSON file read successfully', { path: absolutePath });
        return data;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error('Failed to read JSON file', {
          path: filePath,
          error: errorMsg,
        });
        throw error;
      }
    });
  }

  /**
   * 寫入 JSON 文件
   * @param filePath 文件路徑
   * @param data 要寫入的數據
   * @param pretty 是否格式化輸出
   */
  async writeJSON<T>(
    filePath: string,
    data: T,
    pretty: boolean = true
  ): Promise<void> {
    return this.withLock(filePath, async () => {
      try {
        const absolutePath = path.resolve(filePath);
        logger.debug('Writing JSON file', { path: absolutePath });

        // 確保目錄存在
        const dirPath = path.dirname(absolutePath);
        await this.ensureDirectory(dirPath);

        // 序列化數據
        const content = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);

        // 寫入臨時文件，然後原子性地重命名
        const tempPath = `${absolutePath}.tmp`;
        await fs.writeFile(tempPath, content, 'utf-8');
        await fs.rename(tempPath, absolutePath);

        logger.debug('JSON file written successfully', { path: absolutePath });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error('Failed to write JSON file', {
          path: filePath,
          error: errorMsg,
        });
        throw error;
      }
    });
  }

  /**
   * 檢查文件是否存在
   * @param filePath 文件路徑
   * @returns 文件是否存在
   */
  async fileExists(filePath: string): Promise<boolean> {
    try {
      const absolutePath = path.resolve(filePath);
      await fs.access(absolutePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 刪除文件
   * @param filePath 文件路徑
   * @throws 如果刪除失敗
   */
  async deleteFile(filePath: string): Promise<void> {
    return this.withLock(filePath, async () => {
      try {
        const absolutePath = path.resolve(filePath);
        logger.debug('Deleting file', { path: absolutePath });

        if (await this.fileExists(absolutePath)) {
          await fs.unlink(absolutePath);
          logger.debug('File deleted successfully', { path: absolutePath });
        } else {
          logger.warn('File does not exist', { path: absolutePath });
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error('Failed to delete file', {
          path: filePath,
          error: errorMsg,
        });
        throw error;
      }
    });
  }

  /**
   * 確保目錄存在（遞迴創建）
   * @param dirPath 目錄路徑
   */
  async ensureDirectory(dirPath: string): Promise<void> {
    try {
      const absolutePath = path.resolve(dirPath);
      await fs.mkdir(absolutePath, { recursive: true });
      logger.debug('Directory ensured', { path: absolutePath });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to ensure directory', {
        path: dirPath,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 列出目錄中的文件
   * @param dirPath 目錄路徑
   * @param filter 可選的文件名篩選（如 '*.json'）
   * @returns 文件列表
   */
  async listFiles(dirPath: string, filter?: string): Promise<string[]> {
    try {
      const absolutePath = path.resolve(dirPath);
      logger.debug('Listing files in directory', { path: absolutePath, filter });

      // 檢查目錄是否存在
      if (!(await this.fileExists(absolutePath))) {
        logger.warn('Directory does not exist', { path: absolutePath });
        return [];
      }

      let files = await fs.readdir(absolutePath);

      // 應用篩選器
      if (filter) {
        const regex = this.globToRegex(filter);
        files = files.filter((file) => regex.test(file));
      }

      logger.debug('Files listed', { path: absolutePath, count: files.length });
      return files;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to list files', {
        path: dirPath,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 遞迴刪除目錄
   * @param dirPath 目錄路徑
   */
  async deleteDirectory(dirPath: string): Promise<void> {
    try {
      const absolutePath = path.resolve(dirPath);
      logger.debug('Deleting directory recursively', { path: absolutePath });

      if (await this.fileExists(absolutePath)) {
        await fs.rm(absolutePath, { recursive: true, force: true });
        logger.debug('Directory deleted successfully', { path: absolutePath });
      } else {
        logger.warn('Directory does not exist', { path: absolutePath });
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to delete directory', {
        path: dirPath,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 使用文件鎖執行操作（防止並發訪問）
   * @param filePath 文件路徑
   * @param fn 要執行的函數
   * @returns 函數的返回值
   */
  private async withLock<T>(
    filePath: string,
    fn: () => Promise<T>
  ): Promise<T> {
    const absolutePath = path.resolve(filePath);

    // 等待上一個操作完成
    const previousLock = this.lockManager.get(absolutePath);
    if (previousLock) {
      await previousLock;
    }

    // 創建當前操作的 Promise
    let resolveLock: () => void;
    const currentLock = new Promise<void>((resolve) => {
      resolveLock = resolve;
    });

    this.lockManager.set(absolutePath, currentLock);

    try {
      return await fn();
    } finally {
      resolveLock!();
      this.lockManager.delete(absolutePath);
    }
  }

  /**
   * 將 glob 模式轉換為正則表達式
   * @param glob glob 模式
   * @returns 正則表達式
   */
  private globToRegex(glob: string): RegExp {
    const pattern = glob
      .replace(/\./g, '\\.')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${pattern}$`);
  }
}

// 導出單例
export const fileStorage = new FileStorage();

export default FileStorage;
