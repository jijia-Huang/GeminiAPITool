/**
 * 存儲管理器
 * 統一初始化和管理所有存儲層
 */

import path from 'path';
import { Logger } from '@/utils/logger.js';
import { FileStorage } from './file-storage.js';
import { ConversationStore } from './conversation-store.js';
import { SessionStore } from './session-store.js';
import { STORAGE_CONFIG } from '@/config/constants.js';

const logger = Logger.createLogger('StorageManager');

/**
 * 存儲管理器類 - 統一管理所有存儲系統
 */
export class StorageManager {
  private fileStorage: FileStorage;
  private conversationStore: ConversationStore;
  private sessionStore: SessionStore;
  private initialized: boolean = false;

  constructor() {
    this.fileStorage = new FileStorage();
    this.conversationStore = new ConversationStore(
      this.fileStorage,
      STORAGE_CONFIG.CONVERSATIONS_DIR
    );
    this.sessionStore = new SessionStore(
      this.fileStorage,
      path.join(STORAGE_CONFIG.SESSIONS_DIR, 'google-session.json')
    );
  }

  /**
   * 初始化所有存儲系統
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      logger.debug('StorageManager already initialized');
      return;
    }

    try {
      logger.info('Initializing StorageManager');

      // 初始化主數據目錄
      await this.fileStorage.ensureDirectory(STORAGE_CONFIG.DATA_DIR);
      logger.debug('Data directory ensured', {
        dir: STORAGE_CONFIG.DATA_DIR,
      });

      // 初始化對話存儲
      await this.conversationStore.initialize();
      logger.debug('ConversationStore initialized');

      // 初始化會話存儲
      await this.sessionStore.initialize();
      logger.debug('SessionStore initialized');

      this.initialized = true;
      logger.info('StorageManager initialized successfully');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to initialize StorageManager', {
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 獲取文件存儲實例
   */
  getFileStorage(): FileStorage {
    return this.fileStorage;
  }

  /**
   * 獲取對話存儲實例
   */
  getConversationStore(): ConversationStore {
    return this.conversationStore;
  }

  /**
   * 獲取會話存儲實例
   */
  getSessionStore(): SessionStore {
    return this.sessionStore;
  }

  /**
   * 檢查是否已初始化
   */
  isInitialized(): boolean {
    return this.initialized;
  }
}

// 導出單例
export const storageManager = new StorageManager();

export default StorageManager;
