/**
 * 存儲層集成測試
 * 驗證 Phase 6 實現的所有存儲功能
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs/promises';
import { FileStorage } from './file-storage.js';
import { ConversationStore } from './conversation-store.js';
import { SessionStore } from './session-store.js';
import { StorageManager } from './storage-manager.js';
import { STORAGE_CONFIG } from '@/config/constants.js';

// 測試臨時目錄
const TEST_DIR = './test-storage-temp';

describe('Phase 6: Storage Layer', () => {
  let fileStorage: FileStorage;
  let conversationStore: ConversationStore;
  let sessionStore: SessionStore;

  beforeAll(async () => {
    // 創建測試目錄
    await fs.mkdir(TEST_DIR, { recursive: true });

    // 初始化存儲實例
    fileStorage = new FileStorage();
    conversationStore = new ConversationStore(
      fileStorage,
      path.join(TEST_DIR, 'conversations')
    );
    sessionStore = new SessionStore(
      fileStorage,
      path.join(TEST_DIR, 'sessions', 'google-session.json')
    );

    // 初始化
    await conversationStore.initialize();
    await sessionStore.initialize();
  });

  afterAll(async () => {
    // 清理測試目錄
    try {
      await fs.rm(TEST_DIR, { recursive: true, force: true });
    } catch {
      // 忽略錯誤
    }
  });

  describe('FileStorage', () => {
    it('should write and read JSON files', async () => {
      const testFile = path.join(TEST_DIR, 'test.json');
      const testData = { name: 'test', value: 123 };

      // 寫入
      await fileStorage.writeJSON(testFile, testData);

      // 讀取
      const data = await fileStorage.readJSON<typeof testData>(testFile);

      expect(data).toEqual(testData);
    });

    it('should check if file exists', async () => {
      const testFile = path.join(TEST_DIR, 'exists-test.json');
      const nonExistentFile = path.join(TEST_DIR, 'non-existent.json');

      // 不存在的文件
      expect(await fileStorage.fileExists(nonExistentFile)).toBe(false);

      // 寫入文件
      await fileStorage.writeJSON(testFile, { test: true });

      // 存在的文件
      expect(await fileStorage.fileExists(testFile)).toBe(true);
    });

    it('should create and manage directories', async () => {
      const testDir = path.join(TEST_DIR, 'subdir', 'nested');

      // 創建目錄
      await fileStorage.ensureDirectory(testDir);

      // 驗證目錄存在
      expect(await fileStorage.fileExists(testDir)).toBe(true);

      // 刪除目錄
      await fileStorage.deleteDirectory(path.join(TEST_DIR, 'subdir'));

      // 驗證目錄已刪除
      expect(await fileStorage.fileExists(path.join(TEST_DIR, 'subdir'))).toBe(
        false
      );
    });

    it('should list files with filter', async () => {
      const testDir = path.join(TEST_DIR, 'list-test');
      await fileStorage.ensureDirectory(testDir);

      // 創建測試文件
      await fileStorage.writeJSON(path.join(testDir, 'file1.json'), {});
      await fileStorage.writeJSON(path.join(testDir, 'file2.json'), {});

      // 列出所有 JSON 文件
      const files = await fileStorage.listFiles(testDir, '*.json');

      expect(files.length).toBe(2);
      expect(files).toContain('file1.json');
      expect(files).toContain('file2.json');
    });
  });

  describe('ConversationStore', () => {
    it('should create a new conversation', async () => {
      const conversation = await conversationStore.create(
        'Test Conversation',
        'Test description'
      );

      expect(conversation.id).toBeDefined();
      expect(conversation.title).toBe('Test Conversation');
      expect(conversation.messages).toEqual([]);
      expect(conversation.createdAt).toBeDefined();
    });

    it('should save and retrieve conversations', async () => {
      const originalConv = await conversationStore.create('Save Test');

      // 檢索對話
      const retrieved = await conversationStore.get(originalConv.id);

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(originalConv.id);
      expect(retrieved?.title).toBe('Save Test');
    });

    it('should list conversations with pagination', async () => {
      // 創建多個對話
      const conv1 = await conversationStore.create('Conversation 1');
      const conv2 = await conversationStore.create('Conversation 2');
      const conv3 = await conversationStore.create('Conversation 3');

      // 列出所有對話
      const result = await conversationStore.list();

      expect(result.total).toBeGreaterThanOrEqual(3);
      expect(result.items.length).toBeGreaterThanOrEqual(3);
    });

    it('should search conversations', async () => {
      const conv = await conversationStore.create('Searchable Conversation');
      await conversationStore.addMessage(conv.id, {
        id: '1',
        role: 'user',
        content: 'Hello world',
        timestamp: Date.now(),
      });

      const results = await conversationStore.search('Searchable');

      expect(results.length).toBeGreaterThan(0);
      expect(results.some((c) => c.id === conv.id)).toBe(true);
    });

    it('should update conversation title', async () => {
      const conv = await conversationStore.create('Original Title');

      // 更新標題
      await conversationStore.updateTitle(conv.id, 'Updated Title');

      // 驗證更新
      const updated = await conversationStore.get(conv.id);
      expect(updated?.title).toBe('Updated Title');
    });

    it('should add messages to conversation', async () => {
      const conv = await conversationStore.create('Message Test');

      // 添加消息
      await conversationStore.addMessage(conv.id, {
        id: 'msg-1',
        role: 'user',
        content: 'Hello',
        timestamp: Date.now(),
      });

      // 驗證消息
      const updated = await conversationStore.get(conv.id);
      expect(updated?.messages.length).toBe(1);
      expect(updated?.messages[0].content).toBe('Hello');
    });

    it('should delete conversations', async () => {
      const conv = await conversationStore.create('Delete Test');

      // 刪除對話
      await conversationStore.delete(conv.id);

      // 驗證已刪除
      const deleted = await conversationStore.get(conv.id);
      expect(deleted).toBeNull();
    });

    it('should export conversation as Markdown', async () => {
      const conv = await conversationStore.create('Export Test');
      await conversationStore.addMessage(conv.id, {
        id: 'msg-1',
        role: 'user',
        content: 'Test question?',
        timestamp: Date.now(),
      });

      const markdown = await conversationStore.export(conv.id);

      expect(markdown).toContain('Export Test');
      expect(markdown).toContain('Test question?');
      expect(markdown).toContain('👤');
    });
  });

  describe('SessionStore', () => {
    it('should save and load session state', async () => {
      const sessionState = {
        id: 'session-123',
        userId: 'test-user',
        status: 'active' as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastActivityAt: Date.now(),
      };

      // 保存會話
      await sessionStore.saveSession(sessionState);

      // 加載會話
      const loaded = await sessionStore.loadSession();

      expect(loaded).toBeDefined();
      expect(loaded?.id).toBe('session-123');
      expect(loaded?.userId).toBe('test-user');
    });

    it('should detect expired sessions', async () => {
      const sessionState = {
        id: 'expired-session',
        userId: 'test-user',
        status: 'active' as const,
        createdAt: Date.now() - 31 * 24 * 60 * 60 * 1000, // 31 天前
        updatedAt: Date.now(),
        lastActivityAt: Date.now(),
      };

      const isExpired = await sessionStore.isSessionExpired(sessionState);

      expect(isExpired).toBe(true);
    });

    it('should clear session', async () => {
      const sessionState = {
        id: 'clear-session',
        userId: 'test-user',
        status: 'active' as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastActivityAt: Date.now(),
      };

      // 保存會話
      await sessionStore.saveSession(sessionState);

      // 清除會話
      await sessionStore.clearSession();

      // 驗證已清除
      const loaded = await sessionStore.loadSession();
      expect(loaded).toBeNull();
    });
  });

  describe('StorageManager', () => {
    it('should initialize all storage systems', async () => {
      const manager = new StorageManager();

      await manager.initialize();

      expect(manager.isInitialized()).toBe(true);
      expect(manager.getFileStorage()).toBeDefined();
      expect(manager.getConversationStore()).toBeDefined();
      expect(manager.getSessionStore()).toBeDefined();
    });
  });
});
