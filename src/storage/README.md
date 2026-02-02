# 存儲層 (Storage Layer)

Phase 6 實現的文件系統持久化層，支持對話存儲和會話管理。

## 核心模組

### 1. FileStorage (file-storage.ts)

提供基礎的文件讀寫操作，支持文件鎖定防止並發訪問。

**主要功能**:
- `readJSON<T>()` - 讀取 JSON 文件
- `writeJSON<T>()` - 寫入 JSON 文件
- `fileExists()` - 檢查文件存在
- `deleteFile()` - 刪除文件
- `ensureDirectory()` - 確保目錄存在（遞迴創建）
- `listFiles()` - 列出目錄中的文件
- `deleteDirectory()` - 遞迴刪除目錄

**使用示例**:
```typescript
import { FileStorage } from '@/storage/file-storage.js';

const fileStorage = new FileStorage();

// 寫入 JSON 文件
await fileStorage.writeJSON('./data/test.json', { name: 'test' });

// 讀取 JSON 文件
const data = await fileStorage.readJSON('./data/test.json');

// 檢查文件是否存在
const exists = await fileStorage.fileExists('./data/test.json');
```

### 2. ConversationStore (conversation-store.ts)

管理對話的持久化存儲，包括 CRUD 操作、搜索、導出等功能。

**主要功能**:
- `create()` - 創建新對話
- `save()` - 保存對話
- `get()` - 獲取單個對話
- `list()` - 列出所有對話（支持分頁和排序）
- `delete()` - 刪除對話
- `search()` - 按關鍵詞搜索對話
- `export()` - 導出對話為 Markdown
- `updateTitle()` - 更新對話標題
- `addMessage()` - 添加消息到對話

**使用示例**:
```typescript
import { FileStorage } from '@/storage/file-storage.js';
import { ConversationStore } from '@/storage/conversation-store.js';

const fileStorage = new FileStorage();
const conversationStore = new ConversationStore(fileStorage, './data/conversations');

// 初始化
await conversationStore.initialize();

// 創建對話
const conversation = await conversationStore.create('Hello World', 'Test conversation');

// 列出對話
const result = await conversationStore.list({
  sortBy: 'updatedAt',
  order: 'desc',
  pagination: { page: 1, limit: 10 },
});

// 搜索對話
const results = await conversationStore.search('test');

// 導出為 Markdown
const markdown = await conversationStore.export(conversation.id);
```

### 3. SessionStore (session-store.ts)

管理 Google 登錄會話的持久化存儲，包括過期檢測和自動清理。

**主要功能**:
- `loadSession()` - 從文件加載會話
- `saveSession()` - 保存會話到文件
- `isSessionExpired()` - 檢查會話是否過期
- `clearSession()` - 清除已保存的會話
- `updateActivity()` - 更新會話活動時間戳

**使用示例**:
```typescript
import { FileStorage } from '@/storage/file-storage.js';
import { SessionStore } from '@/storage/session-store.js';

const fileStorage = new FileStorage();
const sessionStore = new SessionStore(fileStorage);

// 初始化
await sessionStore.initialize();

// 保存會話
const sessionState = {
  id: 'session-123',
  userId: 'user@example.com',
  status: 'active',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  lastActivityAt: Date.now(),
};

await sessionStore.saveSession(sessionState);

// 加載會話
const session = await sessionStore.loadSession();

// 檢查是否過期
if (session && !(await sessionStore.isSessionExpired(session))) {
  // 會話有效
}
```

### 4. StorageManager (storage-manager.ts)

統一管理所有存儲系統的初始化和訪問。

**主要功能**:
- `initialize()` - 初始化所有存儲系統
- `getFileStorage()` - 獲取文件存儲實例
- `getConversationStore()` - 獲取對話存儲實例
- `getSessionStore()` - 獲取會話存儲實例
- `isInitialized()` - 檢查是否已初始化

**使用示例**:
```typescript
import { storageManager } from '@/storage/storage-manager.js';

// 初始化所有存儲系統
await storageManager.initialize();

// 獲取各個存儲實例
const fileStorage = storageManager.getFileStorage();
const conversationStore = storageManager.getConversationStore();
const sessionStore = storageManager.getSessionStore();
```

## API 路由

### 對話管理 API (conversations.routes.ts)

提供 REST API 端點來管理對話。

**端點列表**:

1. **GET /v1/conversations** - 列出所有對話
   - 查詢參數: `search`, `sortBy`, `order`, `page`, `limit`
   - 返回: 對話列表及分頁信息

2. **GET /v1/conversations/:id** - 獲取對話詳情
   - 返回: 完整對話及所有消息

3. **POST /v1/conversations** - 創建新對話
   - 請求體: `{ title: string, description?: string }`
   - 返回: 新對話對象

4. **DELETE /v1/conversations/:id** - 刪除對話
   - 返回: 成功或錯誤消息

5. **PATCH /v1/conversations/:id** - 更新對話標題
   - 請求體: `{ title: string }`
   - 返回: 更新後的對話對象

6. **POST /v1/conversations/:id/messages** - 添加消息
   - 請求體: `{ role: 'user' | 'model', content: string, metadata?: object }`
   - 返回: 新消息對象

7. **GET /v1/conversations/:id/export** - 導出對話
   - 查詢參數: `format` ('markdown')
   - 返回: Markdown 格式的對話文本

8. **GET /v1/conversations/search** - 搜索對話
   - 查詢參數: `q` (搜索查詢)
   - 返回: 匹配的對話列表

**使用示例**:
```typescript
import express from 'express';
import { storageManager } from '@/storage/storage-manager.js';
import { createConversationRoutes } from '@/api/routes/conversations.routes.js';

const app = express();

// 初始化存儲系統
await storageManager.initialize();

// 獲取對話存儲
const conversationStore = storageManager.getConversationStore();

// 創建並註冊路由
const conversationRoutes = createConversationRoutes(conversationStore);
app.use(conversationRoutes);

// 啟動服務器
app.listen(3000, () => {
  console.log('API Server running on port 3000');
});
```

## 數據結構

### Conversation
```typescript
interface Conversation {
  id: string;              // UUID
  title: string;           // 對話標題
  description?: string;    // 對話描述
  createdAt: number;       // 建立時間戳
  updatedAt: number;       // 最後更新時間戳
  messages: ConversationMessage[];
  metadata?: {
    language?: string;
    tags?: string[];
    topic?: string;
    [key: string]: unknown;
  };
}
```

### ConversationMessage
```typescript
interface ConversationMessage {
  id: string;              // 消息 UUID
  role: 'user' | 'model';  // 消息角色
  content: string;         // 消息內容
  timestamp: number;       // 時間戳
  metadata?: {
    modelVersion?: string;
    tokenCount?: number;
    citations?: string[];
    [key: string]: unknown;
  };
}
```

### SessionState
```typescript
interface SessionState {
  id: string;              // 會話 ID
  userId?: string;         // 用戶 ID
  status: 'active' | 'paused' | 'closed' | 'error';
  createdAt: number;       // 建立時間戳
  updatedAt: number;       // 最後更新時間戳
  lastActivityAt: number;  // 最後活動時間戳
  currentConversationId?: string;
  browserState?: {
    headless: boolean;
    viewport?: { width: number; height: number };
    userAgent?: string;
  };
  metadata?: {
    browserVersion?: string;
    osVersion?: string;
    ipAddress?: string;
    [key: string]: unknown;
  };
}
```

## 目錄結構

存儲文件預設保存位置：

```
data/
├── conversations/       # 對話存儲目錄
│   ├── conv_uuid1.json
│   ├── conv_uuid2.json
│   └── ...
└── sessions/            # 會話存儲目錄
    └── google-session.json
```

## 文件鎖定機制

FileStorage 使用簡單的 Promise 鎖定機制防止並發訪問同一文件，確保數據一致性：

```typescript
// 自動鎖定避免並發寫入
await fileStorage.writeJSON(filePath, data);  // 線程安全
```

## 錯誤處理

所有存儲操作都包含完整的錯誤處理和日誌記錄：

```typescript
try {
  await conversationStore.save(conversation);
} catch (error) {
  // 錯誤已記錄
  // 返回適當的 HTTP 狀態碼
}
```

## 環境配置

相關環境變量（在 .env.local 中配置）：

```env
# 數據存儲目錄
DATA_DIR=./data

# 日誌目錄
LOG_DIR=./logs

# 日誌級別
LOG_LEVEL=info
```

## 驗收標準

✅ 文件存儲
- 讀寫 JSON 文件成功
- 目錄創建和刪除工作
- 文件鎖定防止並發問題

✅ 對話存儲
- 保存和加載對話成功
- 搜索功能工作
- Markdown 導出格式正確

✅ Session 存儲
- Session 保存和恢復成功
- 過期檢測有效
- 自動清理過期會話

✅ API 路由
- 所有端點返回 200/201 狀態碼
- 響應格式正確
- 錯誤處理完善

✅ 代碼質量
- npm run lint 通過
- 零 TypeScript 錯誤
- 所有導入正確
- 完整的 JSDoc 文檔
