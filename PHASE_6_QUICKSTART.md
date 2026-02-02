# Phase 6: 數據存儲 - 快速開始指南

## 概述

Phase 6 提供了完整的文件系統持久化層，支持對話存儲、會話管理和 REST API。

## 立即開始

### 1. 初始化存儲系統

```typescript
import { storageManager } from '@/storage/storage-manager.js';

// 應用啟動時初始化
await storageManager.initialize();
```

### 2. 使用對話存儲

```typescript
import { storageManager } from '@/storage/storage-manager.js';
import { v4 as uuidv4 } from 'uuid';

const conversationStore = storageManager.getConversationStore();

// 創建對話
const conversation = await conversationStore.create('我的對話');

// 添加消息
await conversationStore.addMessage(conversation.id, {
  id: uuidv4(),
  role: 'user',
  content: '你好',
  timestamp: Date.now()
});

// 列出所有對話
const result = await conversationStore.list();
console.log(`總共 ${result.total} 個對話`);

// 搜索對話
const results = await conversationStore.search('你好');

// 導出為 Markdown
const markdown = await conversationStore.export(conversation.id);
```

### 3. 使用會話存儲

```typescript
import { storageManager } from '@/storage/storage-manager.js';
import { SessionState } from '@/types/storage.types.js';

const sessionStore = storageManager.getSessionStore();

// 保存會話
const sessionState: SessionState = {
  id: 'session-1',
  userId: 'user@example.com',
  status: 'active',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  lastActivityAt: Date.now()
};

await sessionStore.saveSession(sessionState);

// 加載會話
const session = await sessionStore.loadSession();

// 檢查是否過期
if (session && !await sessionStore.isSessionExpired(session)) {
  console.log('會話有效');
}
```

### 4. 設置 Express API

```typescript
import express from 'express';
import { storageManager } from '@/storage/storage-manager.js';
import { createConversationRoutes } from '@/api/routes/conversations.routes.js';

const app = express();
app.use(express.json());

// 初始化存儲
await storageManager.initialize();

// 創建並掛載路由
const conversationRoutes = createConversationRoutes(
  storageManager.getConversationStore()
);
app.use(conversationRoutes);

// 啟動服務器
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

## API 快速參考

### 對話端點

```bash
# 列出對話
GET /v1/conversations?sortBy=updatedAt&order=desc&page=1&limit=10

# 獲取對話詳情
GET /v1/conversations/{id}

# 創建對話
POST /v1/conversations
Content-Type: application/json
{
  "title": "對話標題",
  "description": "可選描述"
}

# 更新標題
PATCH /v1/conversations/{id}
Content-Type: application/json
{
  "title": "新標題"
}

# 刪除對話
DELETE /v1/conversations/{id}

# 添加消息
POST /v1/conversations/{id}/messages
Content-Type: application/json
{
  "role": "user",
  "content": "消息內容",
  "metadata": { /* 可選 */ }
}

# 導出為 Markdown
GET /v1/conversations/{id}/export?format=markdown

# 搜索對話
GET /v1/conversations/search?q=關鍵詞
```

## 常見用例

### 用例 1：創建並保存對話

```typescript
const store = storageManager.getConversationStore();

// 1. 創建對話
const conv = await store.create('與 AI 的對話');

// 2. 添加用戶消息
await store.addMessage(conv.id, {
  id: uuid(),
  role: 'user',
  content: '你好，你是誰？',
  timestamp: Date.now()
});

// 3. 添加 AI 回應
await store.addMessage(conv.id, {
  id: uuid(),
  role: 'model',
  content: '我是 Gemini AI。',
  timestamp: Date.now()
});

// 4. 導出為 Markdown
const markdown = await store.export(conv.id);
console.log(markdown);
```

### 用例 2：搜索和篩選對話

```typescript
const store = storageManager.getConversationStore();

// 搜索特定關鍵詞
const results = await store.search('Python');

// 帶分頁和排序的列表
const pagedResult = await store.list({
  sortBy: 'createdAt',
  order: 'desc',
  pagination: {
    page: 1,
    limit: 20
  }
});

console.log(`找到 ${pagedResult.total} 個對話，返回 ${pagedResult.items.length} 個`);
```

### 用例 3：會話管理

```typescript
const sessionStore = storageManager.getSessionStore();

// 1. 用戶登錄後保存會話
const sessionState = {
  id: generateSessionId(),
  userId: 'user@example.com',
  status: 'active',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  lastActivityAt: Date.now(),
  currentConversationId: 'conv-123'
};

await sessionStore.saveSession(sessionState);

// 2. 用戶訪問時加載會話
const session = await sessionStore.loadSession();

if (session && !await sessionStore.isSessionExpired(session)) {
  // 恢復用戶會話
  console.log(`歡迎回來，${session.userId}！`);
  const lastConv = session.currentConversationId;
} else {
  // 開始新會話
}

// 3. 更新活動時間
if (session) {
  await sessionStore.updateActivity(session);
}
```

### 用例 4：文件操作

```typescript
const fileStorage = storageManager.getFileStorage();

// 讀寫 JSON 文件
const data = { name: '配置' };
await fileStorage.writeJSON('./config.json', data);

const loaded = await fileStorage.readJSON('./config.json');

// 目錄操作
await fileStorage.ensureDirectory('./data/backups');
const files = await fileStorage.listFiles('./data/backups', '*.json');
await fileStorage.deleteDirectory('./data/temp');
```

## 環境配置

在 `.env.local` 中設置：

```env
# 服務器
PORT=3000
NODE_ENV=development

# 日誌
LOG_LEVEL=info
LOG_DIR=./logs

# 存儲
DATA_DIR=./data
```

## 目錄結構

```
data/
├── conversations/
│   ├── conv_xxxxx-xxxxx-xxxxx.json
│   └── conv_yyyyy-yyyyy-yyyyy.json
└── sessions/
    └── google-session.json

logs/
├── app.log
└── error.log
```

## 數據結構

### Conversation 對象

```typescript
{
  id: "uuid",
  title: "對話標題",
  description: "描述",
  createdAt: 1707000000000,
  updatedAt: 1707000000000,
  messages: [
    {
      id: "msg-uuid",
      role: "user" | "model",
      content: "消息內容",
      timestamp: 1707000000000,
      metadata: { /* 可選 */ }
    }
  ],
  metadata: {
    language: "zh-TW",
    tags: ["標籤1"],
    topic: "主題"
  }
}
```

### SessionState 對象

```typescript
{
  id: "session-id",
  userId: "user@example.com",
  status: "active" | "paused" | "closed" | "error",
  createdAt: 1707000000000,
  updatedAt: 1707000000000,
  lastActivityAt: 1707000000000,
  currentConversationId: "conv-uuid",
  browserState: {
    headless: true,
    viewport: { width: 1920, height: 1080 },
    userAgent: "Mozilla/5.0..."
  },
  metadata: { /* 可選 */ }
}
```

## 錯誤處理

所有操作都返回 Promise，使用 try-catch 處理錯誤：

```typescript
try {
  const conversation = await conversationStore.get('invalid-id');
  if (!conversation) {
    console.log('對話不存在');
  }
} catch (error) {
  console.error('操作失敗:', error);
}
```

## 運行測試

```bash
# 運行所有測試
npm run test

# 監視模式
npm test -- --watch

# 帶 UI 的測試
npm run test:ui
```

## 常見問題

**Q: 會話默認有效期是多久？**
A: 30 天。可在 SessionStore 構造函數中修改。

**Q: 對話存儲在哪里？**
A: 默認存儲在 `./data/conversations/` 目錄中。

**Q: 支持哪些查詢篩選？**
A: 支持搜索、日期範圍、標籤、排序和分頁。

**Q: 文件操作是否線程安全？**
A: 是的，使用 Promise 鎖定機制保證並發安全。

**Q: 如何備份對話？**
A: 導出為 Markdown 或直接複製 `data/conversations/` 目錄。

## 下一步

1. 查看 [完整文檔](./src/storage/README.md)
2. 運行 [集成測試](./src/storage/storage.test.ts)
3. 閱讀 [實施報告](./PHASE_6_IMPLEMENTATION.md)

## 獲取幫助

查看相關文檔：
- 文件存儲 API：`src/storage/file-storage.ts`
- 對話存儲 API：`src/storage/conversation-store.ts`
- 會話存儲 API：`src/storage/session-store.ts`
- REST API：`src/api/routes/conversations.routes.ts`

## 支持的操作系統

- ✅ Windows
- ✅ macOS
- ✅ Linux

所有文件操作都使用跨平台的 Node.js API。

---

**祝使用愉快！** 🚀
