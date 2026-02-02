/**
 * 多模態服務
 * 負責圖像處理、驗證、壓縮和臨時文件管理
 *
 * 功能：
 * - 圖像驗證（MIME 類型、文件大小）
 * - 圖像壓縮（>4MB 自動壓縮）
 * - 臨時文件管理（寫入/讀取/清理）
 * - Puppeteer 頁面文件上傳
 */

import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';
import { Page, ElementHandle } from 'puppeteer';
import { Logger } from '@/utils/logger.js';
import { fileURLToPath } from 'url';

const logger = Logger.createLogger('MultimodalService');

/**
 * 支持的圖像 MIME 類型
 */
const SUPPORTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

/**
 * 圖像大小限制（4MB）
 */
const MAX_IMAGE_SIZE = 4 * 1024 * 1024; // 4MB

/**
 * 壓縮質量配置
 */
const COMPRESSION_QUALITY = 80;

/**
 * 图像处理结果接口
 */
export interface ProcessImageResult {
  path: string;
  size: number;
  mimeType: string;
  wasCompressed: boolean;
}

/**
 * MultimodalService - 多模態處理服務
 * 提供圖像驗證、壓縮、上傳等功能
 */
export class MultimodalService {
  private tempDir: string;

  constructor() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    this.tempDir = path.resolve(__dirname, '../../data/temp');
    logger.debug('MultimodalService initialized', { tempDir: this.tempDir });
  }

  /**
   * 初始化臨時目錄
   * 確保 data/temp 目錄存在
   *
   * @throws 如果無法創建目錄
   */
  async initializeTempDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.tempDir, { recursive: true });
      logger.debug('Temp directory initialized', { path: this.tempDir });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to initialize temp directory: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 驗證圖像
   * 檢查 MIME 類型和 base64 編碼的有效性
   *
   * @param base64 base64 編碼的圖像數據
   * @param mimeType 圖像 MIME 類型
   * @returns 驗證結果
   * @throws 如果驗證失敗
   */
  async validateImage(base64: string, mimeType: string): Promise<boolean> {
    try {
      logger.debug('Validating image', { mimeType });

      // 驗證 MIME 類型
      if (!SUPPORTED_MIME_TYPES.includes(mimeType)) {
        throw new Error(
          `Unsupported MIME type: ${mimeType}. Supported types: ${SUPPORTED_MIME_TYPES.join(', ')}`
        );
      }

      // 驗證 base64 編碼
      if (!base64 || typeof base64 !== 'string') {
        throw new Error('Invalid base64 data');
      }

      // 嘗試解碼 base64 以驗證其有效性
      try {
        Buffer.from(base64, 'base64');
      } catch {
        throw new Error('Invalid base64 encoding');
      }

      logger.debug('Image validation passed');
      return true;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Image validation failed: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 壓縮圖像
   * 如果緩衝區大小 > 4MB，使用 Sharp 進行無損壓縮
   * 使用 JPEG 格式和 80% 質量平衡大小和質量
   *
   * @param buffer 圖像數據緩衝區
   * @returns 壓縮後的緩衝區
   * @throws 如果壓縮失敗
   */
  async compressImage(buffer: Buffer): Promise<Buffer> {
    try {
      const originalSize = buffer.length;
      logger.debug('Compressing image', { originalSize });

      // 如果大小 <= 4MB，不需要壓縮
      if (originalSize <= MAX_IMAGE_SIZE) {
        logger.debug('Image size within limit, no compression needed');
        return buffer;
      }

      logger.debug('Image exceeds size limit, compressing', {
        originalSize,
        limit: MAX_IMAGE_SIZE,
      });

      // 使用 Sharp 進行壓縮
      const compressed = await sharp(buffer)
        .resize(2000, 2000, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({ quality: COMPRESSION_QUALITY })
        .toBuffer();

      const compressedSize = compressed.length;
      logger.info('Image compressed successfully', {
        originalSize,
        compressedSize,
        ratio: ((1 - compressedSize / originalSize) * 100).toFixed(2) + '%',
      });

      // 如果仍然超過 4MB，再次壓縮（降低質量）
      if (compressedSize > MAX_IMAGE_SIZE) {
        logger.warn('Compressed image still exceeds limit, reducing quality');
        const finalCompressed = await sharp(buffer)
          .resize(1500, 1500, {
            fit: 'inside',
            withoutEnlargement: true,
          })
          .jpeg({ quality: 70 })
          .toBuffer();

        logger.info('Final compression completed', {
          finalSize: finalCompressed.length,
        });
        return finalCompressed;
      }

      return compressed;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Image compression failed: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 處理圖像
   * 驗證 → 解碼 base64 → 壓縮 → 寫入臨時文件
   *
   * @param base64 base64 編碼的圖像數據
   * @param mimeType 圖像 MIME 類型
   * @returns 圖像處理結果（文件路徑、大小、MIME 類型）
   * @throws 如果處理失敗
   */
  async processImage(
    base64: string,
    mimeType: string
  ): Promise<ProcessImageResult> {
    try {
      logger.info('Processing image', { mimeType });

      // 初始化臨時目錄
      await this.initializeTempDirectory();

      // 1. 驗證圖像
      await this.validateImage(base64, mimeType);

      // 2. 解碼 base64
      const buffer = Buffer.from(base64, 'base64');
      logger.debug('Base64 decoded', { size: buffer.length });

      // 3. 壓縮圖像
      const compressedBuffer = await this.compressImage(buffer);
      const wasCompressed = compressedBuffer.length < buffer.length;

      // 4. 生成臨時文件名
      const timestamp = Date.now();
      const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1];
      const filename = `image_${timestamp}.${extension}`;
      const filePath = path.join(this.tempDir, filename);

      // 5. 寫入臨時文件
      await fs.writeFile(filePath, compressedBuffer);
      logger.info('Image saved to temp directory', {
        path: filePath,
        size: compressedBuffer.length,
        wasCompressed,
      });

      return {
        path: filePath,
        size: compressedBuffer.length,
        mimeType,
        wasCompressed,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Image processing failed: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 上傳圖像到頁面
   * 使用 Puppeteer 的 uploadFile 方法上傳文件
   * 支持多個上傳輸入框選擇器
   *
   * @param page Puppeteer Page 實例
   * @param imagePath 圖像文件路徑
   * @param timeout 等待超時時間（毫秒）
   * @throws 如果上傳失敗
   */
  async uploadToPage(
    page: Page,
    imagePath: string,
    timeout: number = 10000
  ): Promise<void> {
    try {
      logger.info('Uploading image to page', { imagePath });

      // 確保文件存在
      try {
        await fs.access(imagePath);
      } catch {
        throw new Error(`Image file not found: ${imagePath}`);
      }

      // 備選上傳輸入框選擇器
      const uploadSelectors = [
        'input[type="file"]',
        'input[accept*="image"]',
        '[role="button"][aria-label*="image"]',
        '[role="button"][aria-label*="upload"]',
        '[role="button"][aria-label*="Image"]',
      ];

      let uploadInput = null;

      // 嘗試找到上傳輸入框
      for (const selector of uploadSelectors) {
        try {
          uploadInput = await page.$(selector);
          if (uploadInput) {
            logger.debug('Upload input found', { selector });
            break;
          }
        } catch {
          logger.debug(`Failed to locate upload input with selector: ${selector}`);
        }
      }

      if (!uploadInput) {
        throw new Error('Upload input element not found');
      }

      // 上傳文件
      logger.debug('Uploading file', { path: imagePath });
      await (uploadInput as ElementHandle<HTMLInputElement>).uploadFile(imagePath);

      // 等待圖像上傳完成
      // 監聽圖像預覽或縮略圖出現
      try {
        await page.waitForSelector('img[alt*="upload"], img[alt*="image"], img[src*="blob"]', {
          timeout,
        });
        logger.info('Image uploaded successfully');
      } catch {
        logger.warn('Could not detect upload completion, but continuing anyway');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to upload image to page: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 清理臨時文件
   * 刪除指定的臨時圖像文件
   *
   * @param imagePath 圖像文件路徑
   * @throws 如果刪除失敗
   */
  async cleanup(imagePath: string): Promise<void> {
    try {
      logger.info('Cleaning up temp file', { path: imagePath });

      // 檢查文件是否在臨時目錄中
      const resolvedPath = path.resolve(imagePath);
      const resolvedTempDir = path.resolve(this.tempDir);

      if (!resolvedPath.startsWith(resolvedTempDir)) {
        logger.warn('File not in temp directory, skipping cleanup', {
          path: resolvedPath,
        });
        return;
      }

      // 檢查文件是否存在
      try {
        await fs.access(imagePath);
      } catch {
        logger.warn('File already deleted or not found', { path: imagePath });
        return;
      }

      // 刪除文件
      await fs.unlink(imagePath);
      logger.debug('Temp file deleted', { path: imagePath });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.warn(`Failed to cleanup temp file: ${errorMsg}`);
      // 不拋出錯誤，因為清理是可選的操作
    }
  }

  /**
   * 批量清理臨時文件
   * 刪除多個臨時圖像文件
   *
   * @param imagePaths 圖像文件路徑數組
   */
  async cleanupMultiple(imagePaths: string[]): Promise<void> {
    logger.info('Cleaning up multiple temp files', { count: imagePaths.length });

    const results = await Promise.allSettled(
      imagePaths.map(path => this.cleanup(path))
    );

    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed > 0) {
      logger.warn(`Failed to clean up ${failed} files`);
    }
  }

  /**
   * 清空整個臨時目錄
   * 刪除所有臨時圖像文件
   *
   * @throws 如果清理失敗
   */
  async cleanupTempDirectory(): Promise<void> {
    try {
      logger.info('Cleaning up entire temp directory', { path: this.tempDir });

      try {
        await fs.access(this.tempDir);
      } catch {
        logger.debug('Temp directory does not exist');
        return;
      }

      const files = await fs.readdir(this.tempDir);
      logger.debug('Found files in temp directory', { count: files.length });

      for (const file of files) {
        const filePath = path.join(this.tempDir, file);
        try {
          await fs.unlink(filePath);
          logger.debug('Deleted temp file', { file });
        } catch (error) {
          logger.warn(`Failed to delete temp file: ${file}`);
        }
      }

      logger.info('Temp directory cleanup completed');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to clean up temp directory: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * 獲取臨時目錄路徑
   */
  getTempDirectory(): string {
    return this.tempDir;
  }
}

export default MultimodalService;
