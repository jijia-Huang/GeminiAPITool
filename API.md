# Gemini Web Crawler - REST API 文檔

## 概述

Gemini Web Crawler 通過 Express.js 提供一個完整的 REST API，與 Google Generative AI API 兼容。通過此 API，您可以與 Gemini AI 模型進行交互。

## 服務器啟動

```bash
# 開發模式
npm run dev

# 生產模式（先編譯）
npm run build
npm start
```

服務器默認監聽 `http://localhost:3000`

## 健康檢查

### GET /health

檢查服務器和所有組件的健康狀態。

**響應示例：**
```json
{
  "status": "ok",
  "timestamp": "2026-02-02T10:00:00.000Z",
  "components": {
    "browser": {
      "ready": true,
      "uptime_ms": 3600000
    },
    "session": {
      "valid": true,
      "last_verified": "2026-02-02T10:00:00.000Z"
    },
    "selectors": {
      "valid": true,
      "issues": []
    },
    "queue": {
      "pending": 0,
      "max_size": 100
    }
  }
}
```

**狀態碼：**
- `200 OK` - 系統正常
- `503 Service Unavailable` - 系統異常

## 模型 API

### GET /v1/models

列出所有可用的 Gemini 模型。

**查詢參數：**
- `page` (可選): 分頁頁碼（默認 1）
- `pageSize` (可選): 每頁結果數（默認 10）

**響應示例：**
```json
{
  "models": [
    {
      "name": "models/gemini-2.0-flash-exp",
      "displayName": "Gemini 2.0 Flash (Experimental)",
      "description": "Latest experimental Gemini model",
      "inputTokenLimit": 1000000,
      "outputTokenLimit": 4096,
      "supportedGenerationMethods": ["generateContent", "streamGenerateContent"]
    }
  ],
  "total": 4,
  "page": 1,
  "pageSize": 10
}
```

### GET /v1/models/{model}

獲取特定模型的詳細信息。

**路徑參數：**
- `model` - 模型名稱（例如：`models/gemini-2.0-flash-exp`）

## 聊天 API

### POST /v1/models/{model}:generateContent

同步生成內容（完整回覆）。

**請求頭：**
```
Content-Type: application/json
```

**請求體：**
```json
{
  "contents": [
    {
      "role": "user",
      "parts": [
        {
          "text": "你好，請介紹一下自己"
        }
      ]
    }
  ],
  "generationConfig": {
    "temperature": 0.9,
    "topK": 40,
    "topP": 0.95,
    "maxOutputTokens": 2048
  }
}
```

**查詢參數：**
- `conversationId` (可選): 對話 ID，用於保存消息到對話存儲

**響應示例：**
```json
{
  "candidates": [
    {
      "content": {
        "role": "model",
        "parts": [
          {
            "text": "你好！我是 Gemini，Google 開發的 AI 助手..."
          }
        ]
      },
      "finishReason": "STOP",
      "index": 0
    }
  ],
  "usageMetadata": {
    "promptTokenCount": 10,
    "candidatesTokenCount": 50,
    "totalTokenCount": 60
  }
}
```

### POST /v1/models/{model}:streamGenerateContent

流式生成內容（實時響應）。

**請求頭：**
```
Content-Type: application/json
```

**請求體：** 同 generateContent

**查詢參數：** 同 generateContent

**響應格式：** Server-Sent Events (SSE)

**響應示例：**
```
data: {"candidates":[{"content":{"role":"model","parts":[{"text":"你"}]},"index":0}]}

data: {"candidates":[{"content":{"role":"model","parts":[{"text":"好"}]},"index":0}]}

data: {"candidates":[{"content":{"role":"model","parts":[{"text":"！"}]},"finishReason":"STOP","index":0}]}
```

### POST /v1/models/{model}:countTokens

估計請求中的 Token 數量。

**請求體：**
```json
{
  "contents": [
    {
      "role": "user",
      "parts": [
        {
          "text": "計算這個文本的 Token 數"
        }
      ]
    }
  ]
}
```

**響應示例：**
```json
{
  "totalTokens": 15
}
```

## 對話管理 API

### GET /v1/conversations

列出所有對話。

**查詢參數：**
- `search` (可選): 搜索關鍵詞
- `sortBy` (可選): 排序字段 (`createdAt`, `updatedAt`, `title`)
- `order` (可選): 排序順序 (`asc`, `desc`)
- `page` (可選): 分頁頁碼
- `limit` (可選): 每頁結果數

### POST /v1/conversations

創建新對話。

**請求體：**
```json
{
  "title": "對話標題",
  "description": "對話描述（可選）"
}
```

### GET /v1/conversations/{id}

獲取對話詳情。

### DELETE /v1/conversations/{id}

刪除對話。

### PATCH /v1/conversations/{id}

更新對話標題。

**請求體：**
```json
{
  "title": "新標題"
}
```

### POST /v1/conversations/{id}/messages

添加消息到對話。

**請求體：**
```json
{
  "role": "user",
  "content": "消息內容",
  "metadata": {}
}
```

### GET /v1/conversations/{id}/export

導出對話為 Markdown 格式。

**查詢參數：**
- `format` (可選): 格式類型，目前僅支持 `markdown`

## 錯誤處理

### 統一錯誤響應格式

```json
{
  "code": 400,
  "message": "錯誤描述",
  "status": "error",
  "details": {
    "field": ["錯誤信息"]
  }
}
```

### 常見錯誤碼

| 狀態碼 | 說明 |
|-------|------|
| 400 | 請求格式錯誤或驗證失敗 |
| 404 | 資源不存在 |
| 429 | 請求過於頻繁（速率限制） |
| 503 | 服務不可用（爬蟲未初始化） |
| 500 | 服務器內部錯誤 |

## 速率限制

API 實施速率限制保護：
- **時間窗口**: 15 分鐘 (900,000 ms)
- **請求限制**: 100 個請求/窗口

健康檢查 (`/health`) 端點不受速率限制。

當超過限制時，返回 429 狀態碼：
```json
{
  "code": 429,
  "message": "Too many requests, please try again later.",
  "status": "error",
  "retryAfter": "2026-02-02T10:15:00.000Z"
}
```

## 完整示例

### JavaScript/Node.js

```javascript
const fetch = require('node-fetch');

const url = 'http://localhost:3000/v1/models/models/gemini-2.0-flash-exp:generateContent';

const payload = {
  contents: [
    {
      role: 'user',
      parts: [
        {
          text: '你好，請用中文介紹一下 JavaScript 的 async/await'
        }
      ]
    }
  ],
  generationConfig: {
    temperature: 0.7,
    maxOutputTokens: 500
  }
};

fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(payload)
})
  .then(res => res.json())
  .then(data => {
    const response = data.candidates[0].content.parts[0].text;
    console.log('AI 回覆:', response);
  })
  .catch(err => console.error('Error:', err));
```

### cURL

```bash
curl -X POST http://localhost:3000/v1/models/models/gemini-2.0-flash-exp:generateContent \
  -H "Content-Type: application/json" \
  -d '{
    "contents": [
      {
        "role": "user",
        "parts": [{"text": "你好"}]
      }
    ]
  }'
```

### Python

```python
import requests

url = 'http://localhost:3000/v1/models/models/gemini-2.0-flash-exp:generateContent'

payload = {
    'contents': [
        {
            'role': 'user',
            'parts': [
                {'text': '你好，請用中文介紹一下 Python'}
            ]
        }
    ],
    'generationConfig': {
        'temperature': 0.7,
        'maxOutputTokens': 500
    }
}

response = requests.post(url, json=payload)
data = response.json()
print(data['candidates'][0]['content']['parts'][0]['text'])
```

## 配置

通過 `.env.local` 文件配置：

```env
# 服務器
PORT=3000
NODE_ENV=development

# 日誌
LOG_LEVEL=info
LOG_DIR=./logs

# 數據存儲
DATA_DIR=./data

# 速率限制
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# 瀏覽器
HEADLESS=true
BROWSER_TIMEOUT=30000

# 隊列
MAX_QUEUE_SIZE=100
REQUEST_TIMEOUT=60000
```

## 日誌

日誌存儲在 `./logs` 目錄中：
- `app.log` - 應用日誌
- `error.log` - 錯誤日誌
- `exceptions.log` - 未捕獲異常

日誌級別可通過 `LOG_LEVEL` 環境變量配置：
- `error` - 僅錯誤
- `warn` - 警告和錯誤
- `info` - 信息、警告和錯誤（默認）
- `debug` - 所有日誌

## 常見問題

### Q: 如何在對話中保存消息？

A: 在發送消息時，將對話 ID 作為查詢參數傳遞：
```
POST /v1/models/models/gemini-2.0-flash-exp:generateContent?conversationId=conv-123
```

### Q: 如何獲取流式響應？

A: 使用 `:streamGenerateContent` 端點而不是 `:generateContent`。使用 Server-Sent Events (SSE) 客戶端接收流式數據。

### Q: Token 計算如何工作？

A: 此實現使用簡化的 Token 計算：1 Token = 4 個字符。實際計算可能因 tokenizer 而異。

## 相關文檔

- [Gemini API 官方文檔](https://ai.google.dev/tutorials/python_quickstart)
- [Google Generative AI API 文檔](https://ai.google.dev/)
