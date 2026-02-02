# Phase 3 組件使用指南

## 快速開始

### 1. 基礎使用 - GeminiCrawler

```typescript
import { GeminiCrawler } from '@/core/gemini-crawler.js';
import BrowserManager from '@/core/browser-manager.js';

// 初始化瀏覽器
const browserManager = BrowserManager.getInstance();
await browserManager.initialize();

// 創建頁面
const page = await browserManager.createPage();

// 初始化爬蟲
const crawler = new GeminiCrawler();
await crawler.initialize(page);

// 發送消息
const response = await crawler.sendMessage('Hello, Gemini!');
console.log('Response:', response);

// 清理
await crawler.cleanup();
await browserManager.cleanup();
```

### 2. 隊列使用 - RequestQueue

```typescript
import { RequestQueue, RequestStatus } from '@/core/request-queue.js';
import { GeminiCrawler } from '@/core/gemini-crawler.js';

// 創建隊列
const queue = new RequestQueue({
  maxSize: 100,
  maxRetries: 3,
  requestTimeout: 60000,
});

// 設置處理器
const crawler = new GeminiCrawler();
queue.setProcessor(async (request) => {
  return await crawler.sendMessage(request.message, {
    conversationId: request.conversationId,
    timeout: 60000,
  });
});

// 加入請求
const requestId = await queue.enqueue({
  message: 'What is 2+2?',
  conversationId: 'conv-1',
});

// 等待完成
await queue.waitForCompletion();

// 查詢結果
const request = queue.getRequest(requestId);
console.log('Status:', request?.status);
console.log('Response:', request?.response);
```

### 3. 重試機制 - retryWithBackoff

```typescript
import { retryWithBackoff, isRetryableError } from '@/utils/retry.js';

// 帶重試的操作
try {
  const result = await retryWithBackoff(
    async () => {
      // 可能失敗的操作
      return await someAsyncOperation();
    },
    3,              // maxRetries
    100,            // initialDelay (ms)
    10000          // maxDelay (ms)
  );
} catch (error) {
  if (isRetryableError(error)) {
    console.log('Retryable error after max retries');
  } else {
    console.log('Non-retryable error');
  }
}
```

## 高級用法

### 批量消息處理

```typescript
import { RequestQueue } from '@/core/request-queue.js';
import { GeminiCrawler } from '@/core/gemini-crawler.js';

const queue = new RequestQueue({ maxSize: 100 });
const crawler = new GeminiCrawler();
queue.setProcessor((req) => crawler.sendMessage(req.message));

// 批量加入請求
const messages = [
  'What is AI?',
  'Explain machine learning',
  'What are neural networks?'
];

const requestIds = [];
for (const msg of messages) {
  const id = await queue.enqueue({ message: msg });
  requestIds.push(id);
}

// 等待所有完成
await queue.waitForCompletion();

// 獲取統計信息
const stats = queue.getStatistics();
console.log(`成功: ${stats.totalProcessed}, 失敗: ${stats.totalFailed}`);

// 檢查失敗的請求
const failed = queue.getFailedRequests();
failed.forEach(req => {
  console.log(`Failed: ${req.message} - ${req.error}`);
});
```

### 錯誤恢復

```typescript
import { RequestQueue, RequestStatus } from '@/core/request-queue.js';

const queue = new RequestQueue();

// 獲取失敗的請求
const failedRequests = queue.getFailedRequests();

// 重新加入隊列
for (const req of failedRequests) {
  await queue.enqueue({
    message: req.message,
    conversationId: req.conversationId,
  });
}

// 清除舊的失敗記錄
queue.clearFailed();

// 重新處理
await queue.waitForCompletion();
```

### 多模態消息

```typescript
import { GeminiCrawler } from '@/core/gemini-crawler.js';

const crawler = new GeminiCrawler();
await crawler.initialize(page);

// 發送文本 + 圖像
const response = await crawler.sendMultimodalMessage(
  'Describe this image:',
  '/path/to/image.png',
  {
    conversationId: 'conv-1',
    imageFormat: 'png'
  }
);
```

## 配置選項

### GeminiCrawler 消息選項

```typescript
interface SendMessageOptions {
  conversationId?: string;  // 對話 ID，用於追蹤
  timeout?: number;         // 超時時間（毫秒），默認 60000
}

interface SendMultimodalMessageOptions extends SendMessageOptions {
  imageFormat?: 'png' | 'jpeg';  // 圖像格式
}
```

### RequestQueue 配置

```typescript
interface QueueOptions {
  maxSize?: number;              // 最大隊列大小，默認 100
  maxRetries?: number;           // 最大重試次數，默認 3
  requestTimeout?: number;       // 單個請求超時，默認 60000
  initialRetryDelay?: number;    // 初始重試延遲，默認 100
  maxRetryDelay?: number;        // 最大重試延遲，默認 10000
}
```

## 監控和調試

### 隊列狀態監控

```typescript
// 定期檢查隊列狀態
setInterval(() => {
  const status = queue.getQueueStatus();
  console.log(`Pending: ${status.pending}, Processing: ${status.processing}`);

  const stats = queue.getStatistics();
  console.log(`Success rate: ${stats.successRate}%`);
}, 5000);
```

### 日誌級別

所有組件都使用 Winston 日誌系統，支持以下級別:

```
DEBUG    - 詳細的調試信息
INFO     - 一般信息
WARN     - 警告
ERROR    - 錯誤
```

通過環境變量 `LOG_LEVEL` 控制:

```bash
LOG_LEVEL=debug npm run dev
```

## 常見場景

### 場景 1: 簡單的單條消息

```typescript
const crawler = new GeminiCrawler();
await crawler.initialize(page);
const response = await crawler.sendMessage('Hello!');
```

### 場景 2: 帶重試的消息

```typescript
import { retryWithBackoff } from '@/utils/retry.js';

const response = await retryWithBackoff(() =>
  crawler.sendMessage('Hello!')
);
```

### 場景 3: 連續對話

```typescript
const conversationId = 'conv-' + Date.now();

const msg1 = await crawler.sendMessage('What is AI?', { conversationId });
const msg2 = await crawler.sendMessage('Tell me more', { conversationId });
```

### 場景 4: 隊列批處理

```typescript
const queue = new RequestQueue();
queue.setProcessor((req) => crawler.sendMessage(req.message));

// 添加多個請求
for (let i = 0; i < 10; i++) {
  await queue.enqueue({ message: `Question ${i}` });
}

// 等待完成
await queue.waitForCompletion();
```

## 錯誤處理

### 自動重試的錯誤

以下錯誤會自動重試:
- 超時錯誤 (timeout, timed out)
- 網絡錯誤 (ECONNREFUSED, ECONNRESET, etc.)
- 會話過期錯誤

### 不會重試的錯誤

以下錯誤會立即拋出:
- 認證失敗 (authentication, auth failed)
- 無效輸入 (invalid input)
- 速率限制 (rate limit, too many requests)

## 性能考慮

1. **隊列大小**: 默認 100，可根據內存調整
2. **重試策略**: 指數退避，最多 3 次（可配置）
3. **超時設置**: 60 秒總超時，可根據網絡調整
4. **並發**: RequestQueue 支持串行處理，若需並發需另行實現

## 調試技巧

### 啟用詳細日誌

```bash
DEBUG=true LOG_LEVEL=debug npm run dev
```

### 檢查 MutationObserver 穩定性

在 Chrome DevTools Console:
```javascript
// 觀察 DOM 變化
const container = document.querySelector('[role="main"]');
const observer = new MutationObserver((mutations) => {
  console.log(`${mutations.length} mutations`);
});
observer.observe(container, {
  childList: true,
  subtree: true,
  characterData: true
});
```

### 檢查選擇器

```javascript
// 驗證選擇器是否有效
document.querySelector('div[contenteditable="true"]');  // 應該返回元素
document.querySelector('button[aria-label*="Send"]');    // 應該返回按鈕
```

## 下一步 (Phase 4-5)

1. **完善多模態**: 實現完整的 `sendMultimodalMessage()` 邏輯
2. **API 集成**: 使用 Express 包裝 Queue 和 Crawler
3. **對話管理**: 實現對話歷史存儲和檢索
4. **性能優化**: 連接池、請求合併等

---

**最後更新**: 2026-02-02
**版本**: 1.0.0
