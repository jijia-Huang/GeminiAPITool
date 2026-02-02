# 開發指南

## 項目結構

```
D:\Tool\GeminiAPITool/
├── src/
│   ├── api/                          # API 層 (Phase 5)
│   │   ├── routes/
│   │   │   ├── chat.routes.ts       # 聊天 API 端點
│   │   │   ├── models.routes.ts     # 模型管理 API
│   │   │   ├── health.routes.ts     # 健康檢查 API
│   │   │   └── conversations.routes.ts # 對話管理 API
│   │   ├── middlewares/
│   │   │   ├── error-handler.ts     # 錯誤處理中間件
│   │   │   ├── rate-limiter.ts      # 速率限制中間件
│   │   │   └── validator.ts         # 請求驗證中間件
│   │   └── schemas/
│   │       └── chat-schemas.ts      # Zod 驗證模式
│   ├── core/                         # 核心模塊 (Phase 1-2)
│   │   ├── browser-manager.ts       # 瀏覽器管理
│   │   ├── session-manager.ts       # 會話管理
│   │   ├── gemini-crawler.ts        # 爬蟲實現
│   │   └── request-queue.ts         # 請求隊列
│   ├── services/                     # 業務服務 (Phase 3)
│   │   └── multimodal-service.ts    # 多模態服務
│   ├── storage/                      # 存儲層 (Phase 4)
│   │   ├── file-storage.ts
│   │   ├── conversation-store.ts
│   │   ├── session-store.ts
│   │   └── storage-manager.ts
│   ├── config/                       # 配置管理
│   │   ├── env.ts                  # 環境變量解析
│   │   └── constants.ts            # 常量定義
│   ├── types/                        # TypeScript 類型定義
│   │   ├── gemini.types.ts
│   │   └── storage.types.ts
│   ├── utils/                        # 工具函數
│   │   ├── logger.ts               # 日誌系統
│   │   └── retry.ts                # 重試機制
│   ├── scripts/                      # 獨立腳本
│   │   └── login.ts                # 登錄腳本
│   └── index.ts                      # 主入口 (Phase 5)
├── dist/                             # 編譯輸出目錄
├── logs/                             # 日誌目錄
├── data/                             # 數據存儲目錄
├── .env.local                        # 環境配置
├── package.json                      # 項目配置
├── tsconfig.json                     # TypeScript 配置
├── API.md                            # API 文檔
├── PHASE_5_SUMMARY.md               # Phase 5 總結
├── DEVELOPMENT.md                    # 本文件
└── README.md                         # 項目說明
```

## 開發工作流

### 1. 環境設置

```bash
# 克隆或進入項目
cd D:\Tool\GeminiAPITool

# 安裝依賴
npm install

# 設置環境變量 (已預配置)
# 編輯 .env.local 根據需要調整設置
```

### 2. 開發模式

```bash
# 啟動開發服務器（自動重新加載）
npm run dev

# 或者使用 tsx 直接運行
npx tsx src/index.ts
```

**輸出示例：**
```
[2026-02-02 10:00:00] [INFO] [main] Initializing Gemini Web Crawler API Server
[2026-02-02 10:00:00] [INFO] [main] Node environment: development
[2026-02-02 10:00:00] [INFO] [main] API port: 3000
[2026-02-02 10:00:01] [INFO] [StorageManager] Initializing StorageManager
[2026-02-02 10:00:02] [INFO] [BrowserManager] Initializing browser with Puppeteer
[2026-02-02 10:00:05] [INFO] [BrowserManager] Browser launched successfully
[2026-02-02 10:00:06] [INFO] [GeminiCrawler] Initializing GeminiCrawler
[2026-02-02 10:00:15] [INFO] [GeminiCrawler] GeminiCrawler initialized successfully
[2026-02-02 10:00:15] [INFO] [main] API Server listening on port 3000
```

### 3. 代碼編譯

```bash
# 編譯 TypeScript
npm run build

# 編譯輸出在 ./dist 目錄
```

### 4. 生產模式

```bash
# 先編譯
npm run build

# 然後運行編譯後的代碼
npm start
```

### 5. 類型檢查

```bash
# 檢查 TypeScript 類型錯誤
npm run lint
```

## 測試和驗證

### 健康檢查
```bash
curl http://localhost:3000/health
```

預期輸出：
```json
{
  "status": "ok",
  "timestamp": "2026-02-02T10:00:00.000Z",
  "components": {
    "browser": { "ready": true, "uptime_ms": 5000 },
    "session": { "valid": true, "last_verified": "2026-02-02T10:00:00.000Z" },
    "selectors": { "valid": true, "issues": [] },
    "queue": { "pending": 0, "max_size": 100 }
  }
}
```

### 列出模型
```bash
curl http://localhost:3000/v1/models
```

### 生成內容
```bash
curl -X POST http://localhost:3000/v1/models/models/gemini-2.0-flash-exp:generateContent \
  -H "Content-Type: application/json" \
  -d '{
    "contents": [
      {
        "role": "user",
        "parts": [{"text": "你好，請介紹一下自己"}]
      }
    ],
    "generationConfig": {
      "temperature": 0.7
    }
  }'
```

### 流式內容（使用 curl 或其他 SSE 客戶端）
```bash
curl -X POST http://localhost:3000/v1/models/models/gemini-2.0-flash-exp:streamGenerateContent \
  -H "Content-Type: application/json" \
  -d '{
    "contents": [
      {
        "role": "user",
        "parts": [{"text": "你好"}]
      }
    ]
  }' --no-buffer
```

## 日誌和調試

### 日誌配置
編輯 `.env.local`：
```env
LOG_LEVEL=debug    # 顯示更詳細的日誌
DEBUG=true         # 啟用調試模式
```

### 查看日誌
```bash
# 查看應用日誌
tail -f logs/app.log

# 查看錯誤日誌
tail -f logs/error.log

# 查看實時日誌（開發模式）
npm run dev      # 日誌直接輸出到控制台
```

### 日誌級別
- `error` - 僅錯誤信息
- `warn` - 警告和錯誤
- `info` - 一般信息（默認）
- `debug` - 詳細調試信息

## 代碼風格

### TypeScript 配置
- 嚴格模式啟用
- 類型檢查必須
- 導入必須使用 `.js` 擴展名（ESM）

### 命名約定
- 文件名: kebab-case (例如：`chat-routes.ts`)
- 類名: PascalCase (例如：`GeminiCrawler`)
- 方法/函數名: camelCase (例如：`sendMessage`)
- 常量: UPPER_SNAKE_CASE (例如：`API_PORT`)

### 代碼格式
```typescript
// 導入順序
import ... from 'external-packages';  // 外部依賴
import { ... } from '@/config/...';  // 項目內導入

// 文件結構
/**
 * 文件描述（JSDoc 註釋）
 */

// 導入部分
import ...

// 日誌記錄器
const logger = Logger.createLogger('ModuleName');

// 類型定義（如需要）
interface/type/enum ...

// 主要實現
export class/function ...

// 導出
export default ...
```

## 模塊開發指南

### 添加新的 API 路由

1. 在 `src/api/routes/` 中創建新文件
2. 導出 `createXxxxRoutes()` 工廠函數
3. 在 `src/index.ts` 中導入和註冊
4. 使用 Zod 驗證請求格式

### 添加新的中間件

1. 在 `src/api/middlewares/` 中創建新文件
2. 導出中間件函數
3. 在 `src/index.ts` 中在適當位置註冊

### 添加新的驗證模式

1. 在 `src/api/schemas/` 中添加 Zod 模式
2. 導出類型推斷 (z.infer)
3. 在路由中使用 `.parse()` 或 `.safeParse()`

## 性能優化

### 瀏覽器配置
```typescript
// src/config/constants.ts
BROWSER_CONFIG = {
  headless: true,                    // 無頭模式提高性能
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',      // 減少內存使用
  ]
}
```

### 隊列配置
```typescript
// .env.local
MAX_QUEUE_SIZE=100                   # 增加隊列大小
REQUEST_TIMEOUT=60000                # 調整超時時間
```

### 日誌性能
```typescript
// 生產環境使用 'info' 或 'warn' 級別
LOG_LEVEL=warn                       # 減少日誌輸出
```

## 常見問題

### Q: 啟動時瀏覽器連接超時
A: 檢查 Puppeteer 是否正確安裝：
```bash
npm install puppeteer --save
```

### Q: 對話未保存
A: 確保在請求時提供 `conversationId` 查詢參數

### Q: 流式響應不工作
A: 使用支持 SSE 的客戶端，確保沒有中間件中斷流

### Q: 速率限制太嚴格
A: 調整 `.env.local` 中的限制：
```env
RATE_LIMIT_WINDOW_MS=1800000        # 30 分鐘
RATE_LIMIT_MAX_REQUESTS=1000        # 1000 個請求
```

## 提交代碼

### 提交前檢查

```bash
# 檢查類型
npm run lint

# 運行測試（如有）
npm test

# 編譯
npm run build

# 確保沒有編譯錯誤
```

### 提交信息格式
```
[Phase/Component] Description

例如：
[Phase 5] Add rate limiter middleware
[API] Fix token counting calculation
```

## 相關資源

- [Express.js 文檔](https://expressjs.com/)
- [Zod 文檔](https://zod.dev/)
- [Puppeteer 文檔](https://pptr.dev/)
- [Winston 日誌](https://github.com/winstonjs/winston)
- [TypeScript 手冊](https://www.typescriptlang.org/docs/)

## 聯繫支持

如有問題或建議，請檢查：
1. 日誌文件是否有錯誤信息
2. `.env.local` 配置是否正確
3. 依賴是否安裝完整
4. 瀏覽器進程是否正在運行

---

最後更新: 2026-02-02
