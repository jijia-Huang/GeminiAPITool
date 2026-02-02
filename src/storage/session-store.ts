/**
 * 會話存儲層
 * 負責 Google 會話狀態的持久化存儲和管理
 */

import path from 'path';
import { Logger } from '@/utils/logger.js';
import { FileStorage } from './file-storage.js';
import { SessionState } from '@/types/storage.types.js';
import { STORAGE_CONFIG } from '@/config/constants.js';

const logger = Logger.createLogger('SessionStore');

/**
 * 會話存儲類
 * 管理 Google 登錄會話的持久化
 */
export class SessionStore {
  private fileStorage: FileStorage;
  private sessionFile: string;
  private sessionsTTL: number; // 會話有效期（毫秒），默認 30 天

  constructor(
    fileStorage: FileStorage,
    sessionFile: string = path.join(
      STORAGE_CONFIG.SESSIONS_DIR,
      'google-session.json'
    ),
    ttlDays: number = 30
  ) {
    this.fileStorage = fileStorage;
    this.sessionFile = sessionFile;
    this.sessionsTTL = ttlDays * 24 * 60 * 60 * 1000;

    logger.debug('SessionStore initialized', {
      sessionFile,
      ttlDays,
    });
  }

  /**
   * 初始化存儲目錄
   */
  async initialize(): Promise<void> {
    try {
      const dirPath = path.dirname(this.sessionFile);
      await this.fileStorage.ensureDirectory(dirPath);
      logger.info('SessionStore initialized', { dir: dirPath });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to initialize SessionStore', {
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 加載已保存的會話
   * @returns 會話狀態或 null（如果不存在或已過期）
   */
  async loadSession(): Promise<SessionState | null> {
    try {
      // 檢查文件是否存在
      const exists = await this.fileStorage.fileExists(this.sessionFile);
      if (!exists) {
        logger.debug('Session file not found', { path: this.sessionFile });
        return null;
      }

      // 讀取會話文件
      const sessionState = await this.fileStorage.readJSON<SessionState>(
        this.sessionFile
      );

      // 驗證會話是否過期
      if (await this.isSessionExpired(sessionState)) {
        logger.warn('Session has expired', {
          userId: sessionState.userId,
          createdAt: new Date(sessionState.createdAt).toISOString(),
        });
        return null;
      }

      logger.info('Session loaded successfully', {
        userId: sessionState.userId,
        status: sessionState.status,
        age: Math.round(
          (Date.now() - sessionState.lastActivityAt) / 1000 / 60
        ), // 分鐘
      });

      return sessionState;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to load session', {
        path: this.sessionFile,
        error: errorMsg,
      });
      // 返回 null 而不是拋出錯誤，允許創建新會話
      return null;
    }
  }

  /**
   * 保存會話狀態
   * @param state 會話狀態
   */
  async saveSession(state: SessionState): Promise<void> {
    try {
      logger.debug('Saving session', {
        id: state.id,
        userId: state.userId,
        status: state.status,
      });

      // 確保目錄存在
      const dirPath = path.dirname(this.sessionFile);
      await this.fileStorage.ensureDirectory(dirPath);

      // 保存會話
      await this.fileStorage.writeJSON(this.sessionFile, state);

      logger.info('Session saved successfully', {
        id: state.id,
        userId: state.userId,
        path: this.sessionFile,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to save session', {
        path: this.sessionFile,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 檢查會話是否已過期
   * @param state 會話狀態
   * @returns 是否已過期
   */
  async isSessionExpired(state: SessionState): Promise<boolean> {
    const now = Date.now();
    const sessionAge = now - state.createdAt;

    if (sessionAge > this.sessionsTTL) {
      logger.debug('Session expired by TTL', {
        age: sessionAge,
        ttl: this.sessionsTTL,
      });
      return true;
    }

    return false;
  }

  /**
   * 清除已保存的會話
   */
  async clearSession(): Promise<void> {
    try {
      logger.debug('Clearing session', { path: this.sessionFile });

      const exists = await this.fileStorage.fileExists(this.sessionFile);
      if (exists) {
        await this.fileStorage.deleteFile(this.sessionFile);
        logger.info('Session cleared successfully', { path: this.sessionFile });
      } else {
        logger.debug('Session file does not exist', { path: this.sessionFile });
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to clear session', {
        path: this.sessionFile,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 更新會話活動時間戳
   * @param state 會話狀態
   */
  async updateActivity(state: SessionState): Promise<void> {
    try {
      state.lastActivityAt = Date.now();
      state.updatedAt = Date.now();
      await this.saveSession(state);

      logger.debug('Session activity updated', { id: state.id });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to update session activity', {
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 獲取會話文件路徑
   */
  getSessionFilePath(): string {
    return this.sessionFile;
  }
}

export default SessionStore;
