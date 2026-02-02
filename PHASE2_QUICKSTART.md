# Phase 2 快速開始指南

## 文件概述

### 新增核心模塊

#### 1. BrowserManager (`src/core/browser-manager.ts`)
**職責**: 瀏覽器實例生命週期管理
**特性**: 單例模式、反檢測策略、資源管理

```typescript
import BrowserManager from '@/core/browser-manager.js';

// 獲取單例
const bm = BrowserManager.getInstance();

// 初始化（首次使用時）
await bm.initialize();

// 創建頁面（自動應用反檢測）
const page = await bm.createPage();

// 獲取原始 Browser 實例
const browser = bm.getBrowser();

// 資源清理
await bm.cleanup();
```

#### 2. SessionManager (`src/core/session-manager.ts`)
**職責**: Google 會話狀態管理
**特性**: 加載、保存、驗證、恢復

```typescript
import SessionManager from '@/core/session-manager.js';

const sm = new SessionManager(30); // 30 天有效期

// 加載已保存的會話
const session = await sm.loadSession();
if (session) {
  await sm.recoverCookies(page, session);
}

// 驗證是否已登錄
const isLoggedIn = await sm.validateSession(page);

// 保存新會話
const sessionData = await sm.extractSessionData(page, 'user@gmail.com');
await sm.saveSession(
  sessionData.cookies,
  sessionData.localStorage,
  sessionData.userAgent,
  'user@gmail.com'
);

// 清除會話
await sm.clearSession();
```

#### 3. 登錄腳本 (`src/scripts/login.ts`)
**職責**: 首次 headful 登錄
**運行**: `npm run start:login`

---

## 常見任務

### 任務 1: 初始化瀏覽器

```typescript
import BrowserManager from '@/core/browser-manager.js';
import { Logger } from '@/utils/logger.js';

const logger = Logger.createLogger('MyModule');

async function setupBrowser() {
  const bm = BrowserManager.getInstance();

  if (!bm.isInitialized()) {
    await bm.initialize();
    logger.info('Browser initialized');
  }

  return bm;
}
```

### 任務 2: 恢復已登錄的會話

```typescript
import SessionManager from '@/core/session-manager.js';

async function loadGemini(page) {
  const sm = new SessionManager();

  const session = await sm.loadSession();
  if (session) {
    await sm.recoverCookies(page, session);
    const isValid = await sm.validateSession(page);

    if (isValid) {
      return true; // 成功恢復
    }
  }

  return false; // 需要重新登錄
}
```

### 任務 3: 執行首次登錄

```bash
# 終端/命令行
npm run start:login

# 按照提示：
# 1. 瀏覽器會打開
# 2. 完成 Google 登錄
# 3. 腳本自動保存會話
```

### 任務 4: 清理資源

```typescript
async function cleanup() {
  const bm = BrowserManager.getInstance();

  if (bm.isInitialized()) {
    await bm.cleanup();
    logger.info('Browser closed');
  }
}
```

---

## 反檢測策略

BrowserManager 自動應用以下策略：

| 策略 | 目的 | 驗證 |
|------|------|------|
| `navigator.webdriver = false` | 隱藏自動化標誌 | ✅ `navigator.webdriver === false` |
| `window.chrome = {}` | 模擬正常環境 | ✅ `window.chrome !== undefined` |
| User-Agent 隨機化 | 輪換 5 種 UA | ✅ UA 變化 |
| 隨機延遲 (1-4s) | 行為正常化 | ✅ 延遲記錄 |
| 禁用 Blink features | 避免特徵檢測 | ✅ 啟動參數 |

---

## 目錄結構

```
project-root/
├── src/
│   ├── core/
│   │   ├── browser-manager.ts    ✅ 新增
│   │   ├── session-manager.ts    ✅ 新增
│   │   └── .gitkeep
│   ├── scripts/
│   │   ├── login.ts              ✅ 新增
│   │   └── .gitkeep
│   ├── config/
│   ├── utils/
│   └── ...
├── data/
│   ├── browser-profile/          ✅ 自動創建
│   ├── sessions/                 ✅ 自動創建
│   │   └── google-session.json   ✅ 登錄後生成
│   └── ...
├── logs/
│   ├── app.log
│   ├── error.log
│   └── exceptions.log
└── ...
```

---

## 環境變量

### 新增
```env
# 登錄時使用 headful 模式（禁用 headless）
HEADFUL=false  # 設為 true 使用 headful 模式
```

### 現有（Phase 1）
```env
PORT=3000
NODE_ENV=development
LOG_LEVEL=info
LOG_DIR=./logs
DATA_DIR=./data
HEADLESS=true
BROWSER_TIMEOUT=30000
```

---

## 日誌查看

### 實時日誌
```bash
# 控制台輸出（彩色）
npm run start:login
```

### 日誌文件
```bash
# 應用日誌
tail -f logs/app.log

# 錯誤日誌
tail -f logs/error.log

# 異常
cat logs/exceptions.log
```

### 日誌格式
```
[2026-02-02 10:15:30] [INFO] [ModuleName] Message metadata
[2026-02-02 10:15:31] [WARN] [ModuleName] Warning message
[2026-02-02 10:15:32] [ERROR] [ModuleName] Error message
[2026-02-02 10:15:33] [DEBUG] [ModuleName] Debug details
```

---

## 故障排查

### 症狀 1: `Browser not initialized`
```
Error: Browser not initialized. Call initialize() first.
```
**原因**: 忘記調用 `await bm.initialize()`
**解決**:
```typescript
const bm = BrowserManager.getInstance();
await bm.initialize(); // 必須
```

### 症狀 2: `Session file not found`
```
DEBUG: Session file not found
INFO: Found existing session: null
```
**原因**: 尚未登錄
**解決**:
```bash
npm run start:login
# 完成登錄後重試
```

### 症狀 3: `Failed to apply anti-detection`
```
WARN: Failed to apply anti-detection strategy
```
**原因**: 頁面評估失敗（通常無害）
**解決**: 檢查日誌中的具體錯誤

### 症狀 4: `Login timeout after 30 minutes`
```
ERROR: Login timeout after 30 minutes
```
**原因**: 30 分鐘內未完成登錄
**解決**: 重試
```bash
npm run start:login
```

---

## 類型定義

### SessionState
```typescript
interface SessionState {
  cookies: Cookie[];                    // Puppeteer Cookie[]
  localStorage: Record<string, string>; // 鍵值對
  timestamp: string;                    // ISO 格式時戳
  userAgent?: string;                   // User-Agent 字符串
  email?: string;                       // 用戶郵箱
}
```

---

## 代碼示例

### 完整流程示例

```typescript
import BrowserManager from '@/core/browser-manager.js';
import SessionManager from '@/core/session-manager.js';
import { Logger } from '@/utils/logger.js';

const logger = Logger.createLogger('Example');

async function example() {
  const bm = BrowserManager.getInstance();
  const sm = new SessionManager(30);

  try {
    // 步驟 1: 初始化瀏覽器
    logger.info('Initializing browser');
    await bm.initialize();

    // 步驟 2: 創建頁面
    const page = await bm.createPage();

    // 步驟 3: 嘗試恢復會話
    logger.info('Attempting to load session');
    const session = await sm.loadSession();

    if (session) {
      await sm.recoverCookies(page, session);
      const isValid = await sm.validateSession(page);

      if (isValid) {
        logger.info('Session restored successfully');
        // 開始使用頁面
        return;
      }
    }

    // 步驟 4: 登錄
    logger.info('Session not available, please login manually');
    logger.info('Navigate to gemini.google.com/app in the browser');

    // ... 用戶登錄 ...

    // 步驟 5: 保存會話
    const sessionData = await sm.extractSessionData(
      page,
      'user@gmail.com'
    );
    await sm.saveSession(
      sessionData.cookies,
      sessionData.localStorage,
      sessionData.userAgent,
      'user@gmail.com'
    );

    logger.info('Session saved');

  } catch (error) {
    logger.error('Error in example', {
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    // 清理資源
    await bm.cleanup();
  }
}

example();
```

---

## npm 腳本

### 已有腳本
```bash
npm run lint        # TypeScript 檢查
npm run build       # 編譯
npm run dev         # 開發模式
npm run test        # 運行測試
```

### Phase 2 新增
```bash
npm run start:login # 首次登錄
```

---

## TypeScript 檢查

所有代碼都通過 TypeScript 嚴格模式：

```bash
npm run lint
# 無輸出 = 成功
```

不使用 `any` 類型，所有類型明確。

---

## 下一步

✅ Phase 2 完成：
- ✅ BrowserManager 實現
- ✅ SessionManager 實現
- ✅ 登錄腳本實現
- ✅ 反檢測驗證

📋 Phase 3 計畫：
- Conversation Storage (對話持久化)
- Gemini API Server (API 路由)
- Crawler Service (爬蟲邏輯)

---

## 參考文檔

- 詳細文檔: `PHASE2_IMPLEMENTATION.md`
- 項目架構: `ARCHITECTURE.md`
- 環境配置: `.env.example`

---

最後更新: 2026-02-02
