/**
 * 對話存儲層
 * 負責對話的 CRUD 操作、搜索、導出等功能
 */

import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from '@/utils/logger.js';
import { FileStorage } from './file-storage.js';
import {
  Conversation,
  ConversationMessage,
  QueryFilter,
  QueryResult,
} from '@/types/storage.types.js';
import { STORAGE_CONFIG } from '@/config/constants.js';

const logger = Logger.createLogger('ConversationStore');

/**
 * 對話存儲類
 * 提供對話的持久化存儲和查詢功能
 */
export class ConversationStore {
  private fileStorage: FileStorage;
  private conversationDir: string;

  constructor(
    fileStorage: FileStorage,
    conversationDir: string = STORAGE_CONFIG.CONVERSATIONS_DIR
  ) {
    this.fileStorage = fileStorage;
    this.conversationDir = conversationDir;
  }

  /**
   * 初始化存儲目錄
   */
  async initialize(): Promise<void> {
    try {
      await this.fileStorage.ensureDirectory(this.conversationDir);
      logger.info('ConversationStore initialized', {
        dir: this.conversationDir,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to initialize ConversationStore', {
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 保存對話
   * @param conversation 對話對象
   */
  async save(conversation: Conversation): Promise<void> {
    try {
      // 驗證對話 ID
      if (!conversation.id) {
        throw new Error('Conversation ID is required');
      }

      const filePath = this.getConversationFilePath(conversation.id);
      logger.debug('Saving conversation', {
        id: conversation.id,
        title: conversation.title,
        messageCount: conversation.messages.length,
      });

      await this.fileStorage.writeJSON(filePath, conversation);

      logger.info('Conversation saved successfully', {
        id: conversation.id,
        path: filePath,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to save conversation', {
        id: conversation.id,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 獲取單個對話
   * @param conversationId 對話 ID
   * @returns 對話對象或 null
   */
  async get(conversationId: string): Promise<Conversation | null> {
    try {
      const filePath = this.getConversationFilePath(conversationId);

      const exists = await this.fileStorage.fileExists(filePath);
      if (!exists) {
        logger.warn('Conversation not found', { id: conversationId });
        return null;
      }

      const conversation = await this.fileStorage.readJSON<Conversation>(
        filePath
      );
      logger.debug('Conversation retrieved', { id: conversationId });

      return conversation;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to get conversation', {
        id: conversationId,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 列出所有對話（支持分頁和排序）
   * @param filter 查詢篩選器
   * @returns 對話列表
   */
  async list(filter?: QueryFilter): Promise<QueryResult<Conversation>> {
    try {
      logger.debug('Listing conversations', { filter });

      // 列出所有對話文件
      const files = await this.fileStorage.listFiles(
        this.conversationDir,
        'conv_*.json'
      );

      // 讀取所有對話
      const conversations: Conversation[] = [];
      for (const file of files) {
        try {
          const filePath = path.join(this.conversationDir, file);
          const conversation = await this.fileStorage.readJSON<Conversation>(
            filePath
          );
          conversations.push(conversation);
        } catch (error) {
          logger.warn('Failed to load conversation file', {
            file,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      // 應用篩選器
      let filtered = conversations;

      // 搜索關鍵詞
      if (filter?.search) {
        const query = filter.search.toLowerCase();
        filtered = filtered.filter(
          (conv) =>
            conv.title.toLowerCase().includes(query) ||
            conv.messages.some((msg) =>
              msg.content?.toLowerCase().includes(query)
            )
        );
      }

      // 日期範圍
      if (filter?.dateRange) {
        filtered = filtered.filter((conv) => {
          const createdAt = typeof conv.createdAt === 'number'
            ? conv.createdAt
            : new Date(conv.createdAt).getTime();
          return (
            createdAt >= filter.dateRange!.start &&
            createdAt <= filter.dateRange!.end
          );
        });
      }

      // 標籤篩選
      if (filter?.tags && filter.tags.length > 0) {
        filtered = filtered.filter((conv) =>
          filter.tags!.some((tag) => conv.metadata?.tags?.includes(tag))
        );
      }

      // 排序
      const sortBy = filter?.sortBy || 'updatedAt';
      const order = filter?.order || 'desc';

      filtered.sort((a, b) => {
        let aVal: number;
        let bVal: number;

        if (sortBy === 'createdAt') {
          aVal = typeof a.createdAt === 'number'
            ? a.createdAt
            : new Date(a.createdAt).getTime();
          bVal = typeof b.createdAt === 'number'
            ? b.createdAt
            : new Date(b.createdAt).getTime();
        } else if (sortBy === 'updatedAt') {
          aVal = typeof a.updatedAt === 'number'
            ? a.updatedAt
            : new Date(a.updatedAt).getTime();
          bVal = typeof b.updatedAt === 'number'
            ? b.updatedAt
            : new Date(b.updatedAt).getTime();
        } else {
          aVal = a.title.localeCompare(b.title);
          bVal = 0;
        }

        return order === 'asc' ? aVal - bVal : bVal - aVal;
      });

      // 分頁
      let items = filtered;
      let page = 1;
      let limit = filtered.length;
      let hasMore = false;

      if (filter?.pagination) {
        page = filter.pagination.page;
        limit = filter.pagination.limit;
        const start = (page - 1) * limit;
        const end = start + limit;
        items = filtered.slice(start, end);
        hasMore = end < filtered.length;
      }

      logger.info('Conversations listed', {
        total: filtered.length,
        returned: items.length,
        page,
        limit,
      });

      return {
        items,
        total: filtered.length,
        page: filter?.pagination ? page : undefined,
        limit: filter?.pagination ? limit : undefined,
        hasMore,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to list conversations', { error: errorMsg });
      throw error;
    }
  }

  /**
   * 刪除對話
   * @param conversationId 對話 ID
   */
  async delete(conversationId: string): Promise<void> {
    try {
      const filePath = this.getConversationFilePath(conversationId);
      logger.debug('Deleting conversation', { id: conversationId });

      await this.fileStorage.deleteFile(filePath);

      logger.info('Conversation deleted successfully', { id: conversationId });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to delete conversation', {
        id: conversationId,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 搜索對話
   * @param query 搜索關鍵詞
   * @returns 匹配的對話列表
   */
  async search(query: string): Promise<Conversation[]> {
    try {
      logger.debug('Searching conversations', { query });

      const result = await this.list({
        search: query,
      });

      return result.items;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to search conversations', {
        query,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 導出對話為 Markdown 格式
   * @param conversationId 對話 ID
   * @returns Markdown 字符串
   */
  async export(conversationId: string): Promise<string> {
    try {
      const conversation = await this.get(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      logger.debug('Exporting conversation as Markdown', { id: conversationId });

      // 構建 Markdown 內容
      const lines: string[] = [];

      // 標題
      lines.push(`# ${conversation.title}`);
      lines.push('');

      // 元數據
      lines.push('## 元數據');
      lines.push('');
      lines.push(
        `- **建立時間**: ${new Date(conversation.createdAt).toLocaleString()}`
      );
      lines.push(
        `- **最後更新**: ${new Date(conversation.updatedAt).toLocaleString()}`
      );
      if (conversation.description) {
        lines.push(`- **描述**: ${conversation.description}`);
      }
      lines.push('');

      // 對話內容
      lines.push('## 對話');
      lines.push('');

      for (const message of conversation.messages) {
        const role = message.role === 'model' ? '🤖 助手' : '👤 用戶';
        lines.push(`### ${role}`);
        lines.push('');
        lines.push(message.content);
        lines.push('');
      }

      const markdown = lines.join('\n');

      logger.debug('Conversation exported as Markdown', { id: conversationId });

      return markdown;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to export conversation', {
        id: conversationId,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 更新對話標題
   * @param conversationId 對話 ID
   * @param title 新標題
   */
  async updateTitle(conversationId: string, title: string): Promise<void> {
    try {
      logger.debug('Updating conversation title', {
        id: conversationId,
        newTitle: title,
      });

      const conversation = await this.get(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      conversation.title = title;
      conversation.updatedAt = Date.now();

      await this.save(conversation);

      logger.info('Conversation title updated', {
        id: conversationId,
        title,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to update conversation title', {
        id: conversationId,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 以完整訊息列表覆寫對話內容（若對話不存在則建立）
   * 用於每次從頁面擷取完整對話後寫入，之後可透過 GET /v1/conversations/:id 取得全部對話。
   * @param conversationId 對話 ID（例如 API 的 conversationId 或 'default'）
   * @param messages 訊息列表（role + content）
   * @param title 可選標題（新建時使用，預設「API 對話」）
   */
  async setConversationMessages(
    conversationId: string,
    messages: Array<{ role: string; content: string }>,
    title?: string
  ): Promise<void> {
    try {
      let conversation = await this.get(conversationId);
      const now = Date.now();
      if (!conversation) {
        conversation = {
          id: conversationId,
          title: title ?? 'API 對話',
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
      }
      conversation.messages = messages.map((m) => ({
        id: uuidv4(),
        role: m.role,
        content: m.content,
        timestamp: now,
      }));
      conversation.updatedAt = now;
      await this.save(conversation);
      logger.debug('Conversation messages replaced', {
        id: conversationId,
        messageCount: conversation.messages.length,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to set conversation messages', {
        id: conversationId,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 添加消息到對話
   * @param conversationId 對話 ID
   * @param message 消息對象
   */
  async addMessage(
    conversationId: string,
    message: ConversationMessage
  ): Promise<void> {
    try {
      logger.debug('Adding message to conversation', {
        id: conversationId,
        messageId: message.id,
      });

      const conversation = await this.get(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      conversation.messages.push(message);
      conversation.updatedAt = Date.now();

      await this.save(conversation);

      logger.info('Message added to conversation', {
        id: conversationId,
        messageId: message.id,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to add message to conversation', {
        id: conversationId,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 創建新對話
   * @param title 對話標題
   * @param description 對話描述
   * @returns 新對話對象
   */
  async create(title: string, description?: string): Promise<Conversation> {
    try {
      const now = Date.now();
      const conversation: Conversation = {
        id: uuidv4(),
        title,
        description,
        createdAt: now,
        updatedAt: now,
        messages: [],
      };

      await this.save(conversation);

      logger.info('Conversation created', {
        id: conversation.id,
        title,
      });

      return conversation;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to create conversation', {
        title,
        error: errorMsg,
      });
      throw error;
    }
  }

  /**
   * 獲取對話文件路徑
   * @param conversationId 對話 ID
   * @returns 文件路徑
   */
  private getConversationFilePath(conversationId: string): string {
    return path.join(this.conversationDir, `conv_${conversationId}.json`);
  }
}

export default ConversationStore;
