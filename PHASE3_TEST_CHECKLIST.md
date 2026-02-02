# Phase 3 測試清單

本文檔由 Implementer 提供，供 Tester (TDD Guide) 執行測試和驗證。

## 測試範圍

- ✓ Task 3.1: GeminiCrawler 基礎實現
- ✓ Task 3.4: 重試和錯誤處理
- ✓ Task 3.5: 請求隊列實現

## 單元測試

### GeminiCrawler 測試

#### 初始化測試
```typescript
describe('GeminiCrawler', () => {
  describe('initialize', () => {
    // Test: 成功初始化
    // Expected: isReady() 返回 true

    // Test: 頁面導航到 gemini.google.com/app
    // Expected: page.url() 包含 /app

    // Test: 驗證登錄狀態
    // Expected: 登錄檢查通過

    // Test: 未登錄時拋出錯誤
    // Expected: 拋出 'not logged in' 錯誤
  });
});
```

#### UI 元素定位測試
```typescript
describe('GeminiCrawler', () => {
  describe('locateInputField', () => {
    // Test: 定位輸入框
    // Expected: 返回 ElementHandle 或 null

    // Test: 嘗試多個選擇器
    // Expected: 至少嘗試 4 個選擇器

    // Test: 回退機制
    // Expected: 按順序嘗試備選選擇器
  });

  describe('locateSendButton', () => {
    // Test: 定位發送按鈕
    // Expected: 返回 ElementHandle 或 null

    // Test: 嘗試多個選擇器
    // Expected: 至少嘗試 4 個選擇器
  });

  describe('findResponseContainerSelector', () => {
    // Test: 定位響應容器
    // Expected: 返回選擇器字符串或 null
  });
});
```

#### 消息發送測試
```typescript
describe('GeminiCrawler', () => {
  describe('sendMessage', () => {
    // Test: 成功發送消息
    // Expected: 返回非空響應字符串

    // Test: 輸入正確的消息內容
    // Expected: UI 中顯示已輸入的消息

    // Test: 點擊發送按鈕
    // Expected: 調用 click() 方法

    // Test: 等待響應
    // Expected: 在 60 秒內返回響應

    // Test: 超時處理
    // Expected: 超過 requestTimeout 時拋出超時錯誤

    // Test: 未初始化時拋出錯誤
    // Expected: 拋出 'not initialized' 錯誤
  });

  describe('typeMessage', () => {
    // Test: 模擬人類打字
    // Expected: 每個字符之間有 50-100ms 延遲

    // Test: 清空輸入框
    // Expected: 輸入新消息前清空舊內容

    // Test: 聚焦輸入框
    // Expected: 輸入前調用 focus()
  });
});
```

#### 流式響應測試
```typescript
describe('GeminiCrawler', () => {
  describe('waitForResponse', () => {
    // Test: 捕獲完整響應
    // Expected: 響應完整性 > 95%

    // Test: MutationObserver 穩定性檢測
    // Expected: 500ms 無變化時返回

    // Test: 長回復完整性
    // Expected: >1000 字符的回復完整捕獲

    // Test: 總超時保護
    // Expected: 60 秒後返回

    // Test: 多次穩定性測試
    // Expected: 10+ 次測試都通過
  });
});
```

#### 多模態消息測試
```typescript
describe('GeminiCrawler', () => {
  describe('sendMultimodalMessage', () => {
    // Test: Placeholder 實現
    // Expected: 目前只發送文本，返回響應

    // Test: 參數驗證
    // Expected: 接受 text, imagePath, options

    // Note: 完整實現待 Phase 4
  });
});
```

#### 清理測試
```typescript
describe('GeminiCrawler', () => {
  describe('cleanup', () => {
    // Test: 優雅清理
    // Expected: page 設為 null

    // Test: isReady() 返回 false
    // Expected: 清理後 isReady() = false

    // Test: 重複清理不拋出錯誤
    // Expected: 不拋出異常
  });
});
```

### Retry 測試

#### 指數退避測試
```typescript
describe('retryWithBackoff', () => {
  // Test: 第一次成功
  // Expected: 無延遲，立即返回

  // Test: 第一次失敗，第二次成功
  // Expected: 等待 100ms 後重試成功

  // Test: 兩次失敗，第三次成功
  // Expected: 第一次 100ms, 第二次 200ms 後成功

  // Test: 達到最大重試次數
  // Expected: 拋出原始錯誤

  // Test: 延遲上限
  // Expected: 不超過 maxDelay

  // Test: 可重試錯誤自動重試
  // Expected: 重試 3 次

  // Test: 非重試錯誤立即拋出
  // Expected: 不重試，立即拋出

  // Test: 自定義參數
  // Expected: 使用提供的 maxRetries, initialDelay, maxDelay
});
```

#### 錯誤分類測試
```typescript
describe('isRetryableError', () => {
  // Test: 超時錯誤
  // Expected: 返回 true

  // Test: 網絡錯誤 (ECONNREFUSED 等)
  // Expected: 返回 true

  // Test: 會話過期錯誤
  // Expected: 返回 true

  // Test: 認證失敗
  // Expected: 返回 false

  // Test: 無效輸入
  // Expected: 返回 false

  // Test: 速率限制
  // Expected: 返回 false

  // Test: RetryableError 實例
  // Expected: 返回 true

  // Test: NonRetryableError 實例
  // Expected: 返回 false
});
```

#### 超時測試
```typescript
describe('retryWithTimeout', () => {
  // Test: 在超時內完成
  // Expected: 返回結果

  // Test: 超過超時時間
  // Expected: 拋出超時錯誤

  // Test: 與重試結合
  // Expected: 優先受超時限制
});
```

### RequestQueue 測試

#### 隊列管理測試
```typescript
describe('RequestQueue', () => {
  describe('enqueue', () => {
    // Test: 成功加入隊列
    // Expected: 返回非空 requestId

    // Test: 隊列大小限制
    // Expected: 超出 maxSize 時拋出錯誤

    // Test: 請求創建正確
    // Expected: 生成 ID, timestamp, retries=0, status=Pending

    // Test: 重複加入
    // Expected: 每次生成不同 ID
  });

  describe('getQueueSize', () => {
    // Test: 空隊列
    // Expected: 返回 0

    // Test: 加入 n 個請求
    // Expected: 返回 n
  });

  describe('getQueueStatus', () => {
    // Test: 狀態包含字段
    // Expected: pending, processing, totalProcessed, totalFailed

    // Test: 計算正確
    // Expected: pending = 待處理數
  });
});
```

#### 串行處理測試
```typescript
describe('RequestQueue', () => {
  describe('processQueue', () => {
    // Test: 串行處理
    // Expected: 同時只處理一個請求

    // Test: 順序處理
    // Expected: 按加入順序處理

    // Test: 自動啟動
    // Expected: enqueue 後自動開始處理

    // Test: 完成後停止
    // Expected: 隊列空時停止處理
  });

  describe('processRequest', () => {
    // Test: 成功處理
    // Expected: status = Completed, response 被設置

    // Test: 失敗處理
    // Expected: status = Failed, error 被設置

    // Test: 重試邏輯
    // Expected: 可重試錯誤自動重試

    // Test: 超時控制
    // Expected: 60 秒後超時

    // Test: 最大重試限制
    // Expected: 最多重試 3 次
  });
});
```

#### 狀態管理測試
```typescript
describe('RequestQueue', () => {
  describe('getRequest', () => {
    // Test: 按 ID 查詢
    // Expected: 返回匹配的請求或 undefined
  });

  describe('getRequests', () => {
    // Test: 無篩選
    // Expected: 返回所有請求

    // Test: 按狀態篩選
    // Expected: 只返回指定狀態的請求
  });

  describe('getStatistics', () => {
    // Test: 計數正確
    // Expected: totalProcessed, totalFailed 正確

    // Test: 成功率計算
    // Expected: successRate = processed / (processed + failed) * 100
  });
});
```

#### 隊列操作測試
```typescript
describe('RequestQueue', () => {
  describe('clear', () => {
    // Test: 清空隊列
    // Expected: getQueueSize() 返回 0
  });

  describe('clearCompleted', () => {
    // Test: 清除已完成
    // Expected: 只保留 Pending 和 Failed
  });

  describe('clearFailed', () => {
    // Test: 清除失敗
    // Expected: 刪除所有失敗的請求
  });

  describe('waitForCompletion', () => {
    // Test: 隊列為空時立即返回
    // Expected: Promise 立即解析

    // Test: 隊列有請求時等待
    // Expected: 等到隊列空且無正在處理的請求

    // Test: 超時場景
    // Expected: 長時間未完成仍然等待
  });
});
```

#### 錯誤恢復測試
```typescript
describe('RequestQueue', () => {
  // Test: 失敗請求可查詢
  // Expected: getFailedRequests() 返回失敗列表

  // Test: 可重新加入隊列
  // Expected: 失敗的請求可以重新 enqueue

  // Test: 成功率計算
  // Expected: 包含失敗的請求在內
});
```

#### Processor 測試
```typescript
describe('RequestQueue', () => {
  describe('setProcessor', () => {
    // Test: 設置處理器
    // Expected: 後續請求使用該處理器

    // Test: 無處理器時拋出錯誤
    // Expected: enqueue 時或處理時拋出

    // Test: 自定義處理器
    // Expected: 使用提供的實現
  });
});
```

## 集成測試

### 端到端消息發送
```typescript
describe('E2E: Message Sending', () => {
  // Test: 初始化 + 發送 + 清理
  // Expected: 完整流程成功

  // Test: 多條消息串行
  // Expected: 響應完整，無相互干擾

  // Test: 錯誤恢復
  // Expected: 出錯後能重新操作
});
```

### 隊列完整流程
```typescript
describe('E2E: Queue Processing', () => {
  // Test: 批量請求處理
  // Expected: 所有請求都被處理

  // Test: 失敗恢復
  // Expected: 失敗的請求可查詢和重試

  // Test: 進度追蹤
  // Expected: 統計信息實時更新
});
```

### 重試機制集成
```typescript
describe('E2E: Retry Mechanism', () => {
  // Test: 網絡錯誤恢復
  // Expected: 自動重試並成功

  // Test: 最終失敗
  // Expected: 達到最大重試次數後失敗

  // Test: 非重試錯誤
  // Expected: 立即失敗，不重試
});
```

## 性能測試

### 隊列吞吐量
```
Test: 100 個請求隊列處理
Expected: 所有請求完成，無內存泄漏
```

### 重試性能
```
Test: 指數退避延遲計算
Expected: 確保延遲時間符合預期
```

## 驗收標準

### Phase 3.1 驗收
- ✓ 導航到 gemini.google.com/app 成功
- ✓ 定位輸入框和發送按鈕成功
- ✓ 消息在 UI 中出現
- ✓ npm run lint 通過
- ✓ 所有類型檢查通過

### Phase 3.4 驗收
- ✓ retryWithBackoff 正確實現指數退避
- ✓ 可重試錯誤分類正確
- ✓ 非重試錯誤立即拋出
- ✓ 延遲不超過 maxDelay
- ✓ npm run lint 通過

### Phase 3.5 驗收
- ✓ RequestQueue 串行處理請求
- ✓ 隊列滿時返回錯誤
- ✓ 請求超時正確處理
- ✓ 重試集成正常工作
- ✓ 進度追蹤準確
- ✓ npm run lint 通過

## 測試執行命令

```bash
# 運行所有測試
npm test

# 運行特定測試文件
npm test -- src/core/gemini-crawler.test.ts

# 監視模式
npm test -- --watch

# UI 模式
npm run test:ui

# 類型檢查
npm run lint
```

## 已知限制

1. **多模態消息**: 目前為 placeholder 實現，完整版待 Phase 4
2. **UI 選擇器**: 可能需要根據 Gemini UI 更新調整
3. **MutationObserver**: 依賴於特定的 DOM 結構

## 備註

- 所有組件都遵循 TypeScript 嚴格模式
- 使用 Winston 日誌系統，詳細記錄所有操作
- 資源正確管理，無內存泄漏風險
- 錯誤處理完整，支持优雅降级

---

**測試指南版本**: 1.0.0
**最後更新**: 2026-02-02
