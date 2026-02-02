/**
 * 存儲相關類型定義
 * 用於對話記錄、會話狀態等持久化存儲
 */

import { Message, MessageRole } from './gemini.types.js';

/**
 * 對話消息
 */
export interface ConversationMessage {
  id: string;
  role: MessageRole | string;
  content: string;
  timestamp: number;
  metadata?: {
    modelVersion?: string;
    tokenCount?: number;
    citations?: string[];
    [key: string]: unknown;
  };
}

/**
 * 對話記錄
 */
export interface Conversation {
  id: string;
  title: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  messages: ConversationMessage[];
  metadata?: {
    language?: string;
    tags?: string[];
    topic?: string;
    [key: string]: unknown;
  };
}

/**
 * 會話狀態
 */
export interface SessionState {
  id: string;
  userId?: string;
  status: 'active' | 'paused' | 'closed' | 'error';
  createdAt: number;
  updatedAt: number;
  lastActivityAt: number;
  currentConversationId?: string;
  browserState?: {
    headless: boolean;
    viewport?: {
      width: number;
      height: number;
    };
    userAgent?: string;
  };
  metadata?: {
    browserVersion?: string;
    osVersion?: string;
    ipAddress?: string;
    [key: string]: unknown;
  };
}

/**
 * 存儲適配器接口
 */
export interface StorageAdapter {
  /**
   * 保存對話
   */
  saveConversation(conversation: Conversation): Promise<void>;

  /**
   * 獲取對話
   */
  getConversation(id: string): Promise<Conversation | null>;

  /**
   * 獲取所有對話
   */
  getAllConversations(): Promise<Conversation[]>;

  /**
   * 刪除對話
   */
  deleteConversation(id: string): Promise<void>;

  /**
   * 更新對話
   */
  updateConversation(id: string, updates: Partial<Conversation>): Promise<void>;

  /**
   * 保存會話狀態
   */
  saveSessionState(state: SessionState): Promise<void>;

  /**
   * 獲取會話狀態
   */
  getSessionState(id: string): Promise<SessionState | null>;

  /**
   * 刪除會話狀態
   */
  deleteSessionState(id: string): Promise<void>;

  /**
   * 更新會話狀態
   */
  updateSessionState(id: string, updates: Partial<SessionState>): Promise<void>;

  /**
   * 清除所有數據
   */
  clear(): Promise<void>;
}

/**
 * 存儲選項
 */
export interface StorageOptions {
  /** 存儲路徑或連接字符串 */
  path?: string;

  /** 自動備份間隔（毫秒） */
  autoBackupInterval?: number;

  /** 啟用數據加密 */
  encrypted?: boolean;

  /** 最大保留天數 */
  maxRetentionDays?: number;

  /** 其他選項 */
  [key: string]: unknown;
}

/**
 * 備份和還原選項
 */
export interface BackupRestoreOptions {
  /** 備份文件路徑 */
  path: string;

  /** 備份時間戳 */
  timestamp?: number;

  /** 包含的實體類型 */
  includeTypes?: ('conversations' | 'sessions')[];

  /** 壓縮備份 */
  compressed?: boolean;

  /** 加密備份 */
  encrypted?: boolean;
}

/**
 * 查詢篩選器
 */
export interface QueryFilter {
  /** 搜索關鍵詞 */
  search?: string;

  /** 日期範圍 */
  dateRange?: {
    start: number;
    end: number;
  };

  /** 標籤篩選 */
  tags?: string[];

  /** 狀態篩選 */
  status?: string;

  /** 排序方式 */
  sortBy?: 'createdAt' | 'updatedAt' | 'title';

  /** 排序順序 */
  order?: 'asc' | 'desc';

  /** 分頁 */
  pagination?: {
    page: number;
    limit: number;
  };
}

/**
 * 查詢結果
 */
export interface QueryResult<T> {
  items: T[];
  total: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

/**
 * 導出格式
 */
export type ExportFormat = 'json' | 'csv' | 'pdf' | 'markdown';

/**
 * 導出選項
 */
export interface ExportOptions {
  /** 導出格式 */
  format: ExportFormat;

  /** 導出文件路徑 */
  path: string;

  /** 包含的對話 ID 列表 */
  conversationIds?: string[];

  /** 包含元數據 */
  includeMetadata?: boolean;

  /** 包含時間戳 */
  includeTimestamps?: boolean;

  /** 格式化選項 */
  formatting?: {
    indent?: boolean;
    prettyPrint?: boolean;
  };
}

/**
 * 索引配置
 */
export interface IndexConfig {
  /** 字段名稱 */
  field: string;

  /** 索引類型 */
  type: 'text' | 'numeric' | 'date';

  /** 是否為唯一索引 */
  unique?: boolean;

  /** 是否為複合索引 */
  composite?: boolean;
}
