# Phase 3 快速參考卡

## 核心類

### GeminiCrawler - 爬蟲核心

```typescript
import { GeminiCrawler } from '@/core/gemini-crawler.js';

const crawler = new GeminiCrawler();
await crawler.initialize(page);           // 初始化
const response = await crawler.sendMessage('Hello');  // 發送消息
await crawler.cleanup();                  // 清理
```

**方法列表**:
- `initialize(page)` - 初始化爬蟲
- `sendMessage(message, options?)` - 發送文本消息
- `sendMultimodalMessage(text, imagePath, options?)` - 發送多模態
- `cleanup()` - 清理資源
- `isReady()` - 檢查初始化狀態
- `getPage()` - 獲取頁面

### RequestQueue - 隊列管理

```typescript
import { RequestQueue } from '@/core/request-queue.js';

const queue = new RequestQueue({ maxSize: 100 });
queue.setProcessor((req) => crawler.sendMessage(req.message));
const id = await queue.enqueue({ message: 'Hello' });
await queue.waitForCompletion();
```

**方法列表**:
- `enqueue(request)` - 加入隊列
- `setProcessor(processor)` - 設置處理器
- `getQueueSize()` - 隊列大小
- `getQueueStatus()` - 隊列狀態
- `getStatistics()` - 統計信息
- `waitForCompletion()` - 等待完成
- `clear()` - 清空隊列
- `getFailedRequests()` - 獲取失敗請求

## 重試機制

```typescript
import { retryWithBackoff, isRetryableError } from '@/utils/retry.js';

// 帶重試的操作
try {
  const result = await retryWithBackoff(
    () => someAsyncOperation(),
    3,      // maxRetries
    100,    // initialDelay (ms)
    10000   // maxDelay (ms)
  );
} catch (error) {
  if (isRetryableError(error)) {
    console.log('Retryable error');
  }
}
```

## 配置選項

### GeminiCrawler 消息選項

```typescript
interface SendMessageOptions {
  conversationId?: string;  // 對話 ID
  timeout?: number;         // 超時時間 (默認 60000)
}
```

### RequestQueue 配置

```typescript
interface QueueOptions {
  maxSize?: number;             // 最大隊列大小 (默認 100)
  maxRetries?: number;          // 最大重試次數 (默認 3)
  requestTimeout?: number;      // 單個請求超時 (默認 60000)
  initialRetryDelay?: number;   // 初始重試延遲 (默認 100)
  maxRetryDelay?: number;       // 最大重試延遲 (默認 10000)
}
```

## 常用場景

### 單條消息

```typescript
const crawler = new GeminiCrawler();
await crawler.initialize(page);
const response = await crawler.sendMessage('What is 2+2?');
```

### 批量消息處理

```typescript
const queue = new RequestQueue();
queue.setProcessor((req) => crawler.sendMessage(req.message));

for (const msg of messages) {
  await queue.enqueue({ message: msg });
}

await queue.waitForCompletion();
const stats = queue.getStatistics();
```

### 連續對話

```typescript
const convId = 'conv-' + Date.now();
const msg1 = await crawler.sendMessage('What is AI?', { conversationId: convId });
const msg2 = await crawler.sendMessage('Tell me more', { conversationId: convId });
```

### 故障恢復

```typescript
const failed = queue.getFailedRequests();
for (const req of failed) {
  await queue.enqueue({ message: req.message });
}
queue.clearFailed();
await queue.waitForCompletion();
```

## 錯誤類型

### 可重試 (自動重試)

- 超時錯誤
- 網絡錯誤 (ECONNREFUSED 等)
- 會話過期

### 不可重試 (立即拋出)

- 認證失敗
- 無效輸入
- 速率限制

## 日誌級別

```bash
# 詳細調試
DEBUG=true LOG_LEVEL=debug npm run dev

# 正常信息
npm run dev

# 只看警告和錯誤
LOG_LEVEL=warn npm run dev
```

## 環境變量

```bash
# 瀏覽器配置
HEADLESS=true              # 無頭模式 (默認)
BROWSER_TIMEOUT=30000      # 瀏覽器超時

# 隊列配置
MAX_QUEUE_SIZE=100         # 隊列大小
REQUEST_TIMEOUT=60000      # 請求超時

# 日誌配置
LOG_LEVEL=info             # 日誌級別
LOG_DIR=./logs             # 日誌目錄

# 調試
DEBUG=false                # 調試模式
```

## 文件位置

| 組件 | 位置 |
|------|------|
| GeminiCrawler | `src/core/gemini-crawler.ts` |
| RequestQueue | `src/core/request-queue.ts` |
| retry 工具 | `src/utils/retry.ts` |
| 導出 | `src/index.ts` |

## 類型定義

```typescript
// 隊列請求
interface QueueRequest {
  id: string;                  // 請求 ID
  message: string;             // 消息內容
  conversationId?: string;     // 對話 ID
  status: RequestStatus;       // 狀態
  response?: string;           // 響應
  error?: string;              // 錯誤信息
}

// 隊列狀態
interface QueueStatus {
  pending: number;             // 待處理數
  processing: boolean;         // 是否處理中
  totalProcessed: number;      // 總成功數
  totalFailed: number;         // 總失敗數
}
```

## 導入示例

```typescript
// 導入爬蟲
import { GeminiCrawler } from '@/core/gemini-crawler.js';
import type { SendMessageOptions } from '@/core/gemini-crawler.js';

// 導入隊列
import { RequestQueue, RequestStatus } from '@/core/request-queue.js';
import type { QueueRequest, QueueStatus } from '@/core/request-queue.js';

// 導入重試
import { retryWithBackoff, isRetryableError } from '@/utils/retry.js';
import { RetryableError, NonRetryableError } from '@/utils/retry.js';

// 或者統一導入
import {
  GeminiCrawler,
  RequestQueue,
  retryWithBackoff,
} from '@/index.js';
```

## 訪問文檔

| 文檔 | 命令 |
|------|------|
| 實現詳情 | `open PHASE3_IMPLEMENTATION.md` |
| 使用指南 | `open PHASE3_USAGE_GUIDE.md` |
| 測試清單 | `open PHASE3_TEST_CHECKLIST.md` |
| 完成總結 | `open PHASE3_SUMMARY.md` |

## 命令速查

```bash
# 開發
npm run dev

# 編譯
npm run build

# 檢查類型
npm run lint

# 測試
npm test

# 監視模式
npm test -- --watch

# UI 模式
npm run test:ui
```

## 常見問題

**Q: 如何知道隊列是否處理完成？**

A: 使用 `await queue.waitForCompletion()`

**Q: 如何重試失敗的請求？**

A: 獲取失敗列表後重新 enqueue:
```typescript
const failed = queue.getFailedRequests();
for (const req of failed) {
  await queue.enqueue({ message: req.message });
}
```

**Q: 如何監控隊列進度？**

A: 定期檢查狀態:
```typescript
setInterval(() => {
  const stats = queue.getStatistics();
  console.log(`成功: ${stats.totalProcessed}, 失敗: ${stats.totalFailed}`);
}, 5000);
```

**Q: 消息超時時間多長？**

A: 默認 60 秒，可通過 options 自定義:
```typescript
await crawler.sendMessage(msg, { timeout: 120000 }); // 2 分鐘
```

## 關鍵概念

- **隊列**: FIFO 容器，串行處理
- **重試**: 指數退避，可配置
- **爬蟲**: Puppeteer 頁面交互層
- **狀態**: Pending → Processing → Completed/Failed

---

**版本**: 1.0.0
**最後更新**: 2026-02-02
