# 快速入門指南

## 5 分鐘快速開始

### 1. 準備環境

```bash
# 進入項目目錄
cd D:\Tool\GeminiAPITool

# 安裝依賴（如未安裝）
npm install
```

### 2. 啟動服務器

```bash
# 開發模式（帶自動重新加載，改程式會自動重啟）
npm run dev
```

**注意：** 若你需要在瀏覽器登入後「按 Enter 繼續」，請改用：

```bash
# 單次執行（不監聽檔案），按 Enter 不會被當成重啟
npm run dev:run
```

原因：`npm run dev` 使用 `tsx watch`，在 watch 模式下 **按 Enter 會被 tsx 視為「手動重新執行腳本」**，所以會關掉瀏覽器並重開。首次登入流程請用 `npm run dev:run`。

**預期輸出:**
```
[2026-02-02 10:00:00] [INFO] [main] API Server listening on port 3000
[2026-02-02 10:00:00] [INFO] [main] Health check: GET http://localhost:3000/health
```

### 3. 測試 API

在另一個終端窗口執行。**模型 ID** 以啟動時擷取的為準（如 `models/gemini-1`、`models/gemini-2`），可先執行「列出模型」查看。

**Bash（Git Bash / WSL）：**

```bash
# 健康檢查
curl http://localhost:3000/health

# 列出模型（查看可用的 model name）
curl http://localhost:3000/v1/models

# 發送消息（將 MODEL 換成上面列出的 name，例如 models/gemini-1）
MODEL="models/gemini-1"
curl -X POST "http://localhost:3000/v1/models/${MODEL}:generateContent" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"role":"user","parts":[{"text":"你好"}]}]}'
```

**PowerShell（單行貼上不會被拆行）：**

```powershell
# 健康檢查
curl.exe http://localhost:3000/health

# 列出模型
curl.exe http://localhost:3000/v1/models

# 發送消息（單行；可把 models/gemini-1 改成你看到的 model name）
curl.exe -X POST "http://localhost:3000/v1/models/models/gemini-1:generateContent" -H "Content-Type: application/json" -d "{\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":\"你好\"}]}]}"
```

> PowerShell 請用 `curl.exe`；單行指令貼上時不會被當成多個指令執行。

## 使用場景

以下範例的 **model** 請依 `GET /v1/models` 回傳的 `name` 替換（例如 `models/gemini-1`）。

### 場景 1: 簡單的聊天

```bash
# Bash（先設 MODEL，或直接寫 models/gemini-1）
MODEL="models/gemini-1"
curl -X POST "http://localhost:3000/v1/models/${MODEL}:generateContent" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"role":"user","parts":[{"text":"請用中文介紹一下 Python"}]}],"generationConfig":{"temperature":0.7,"maxOutputTokens":500}}'
```

```powershell
# PowerShell 單行
curl.exe -X POST "http://localhost:3000/v1/models/models/gemini-1:generateContent" -H "Content-Type: application/json" -d "{\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":\"請用中文介紹一下 Python\"}]}],\"generationConfig\":{\"temperature\":0.7,\"maxOutputTokens\":500}}"
```

### 場景 2: 對話管理

```bash
# 創建對話
CONV_ID=$(curl -s -X POST http://localhost:3000/v1/conversations \
  -H "Content-Type: application/json" \
  -d '{"title":"我的第一個對話"}' | jq -r '.data.id')
echo "對話 ID: $CONV_ID"

# 發送消息到對話（MODEL 換成你的 model name）
MODEL="models/gemini-1"
curl -X POST "http://localhost:3000/v1/models/${MODEL}:generateContent?conversationId=$CONV_ID" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"role":"user","parts":[{"text":"你好"}]}]}'

# 查看對話
curl "http://localhost:3000/v1/conversations/$CONV_ID"

# 導出對話
curl "http://localhost:3000/v1/conversations/$CONV_ID/export" -o conversation.md
```

```powershell
# PowerShell：創建對話並取得 ID（需有 jq 或手動從輸出複製 id）
$r = curl.exe -s -X POST "http://localhost:3000/v1/conversations" -H "Content-Type: application/json" -d "{\"title\":\"我的第一個對話\"}"
$CONV_ID = ($r | ConvertFrom-Json).data.id
curl.exe -X POST "http://localhost:3000/v1/models/models/gemini-1:generateContent?conversationId=$CONV_ID" -H "Content-Type: application/json" -d "{\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":\"你好\"}]}]}"
```

### 場景 3: Token 計數

```bash
MODEL="models/gemini-1"
curl -X POST "http://localhost:3000/v1/models/${MODEL}:countTokens" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"role":"user","parts":[{"text":"這是一個測試文本"}]}]}'
```

```powershell
curl.exe -X POST "http://localhost:3000/v1/models/models/gemini-1:countTokens" -H "Content-Type: application/json" -d "{\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":\"這是一個測試文本\"}]}]}"
```

### 場景 4: 流式響應

```bash
# 使用 Node.js 客戶端（MODEL 請改為 GET /v1/models 回傳的 name）
cat > test-stream.js << 'EOF'
const MODEL = 'models/gemini-1';
const url = `http://localhost:3000/v1/models/${MODEL}:streamGenerateContent`;

const payload = {
  contents: [{
    role: 'user',
    parts: [{text: '請用 5 句話介紹你自己'}]
  }]
};

fetch(url, {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify(payload)
})
  .then(response => response.body)
  .then(body => {
    const reader = body.getReader();

    function read() {
      reader.read().then(({done, value}) => {
        if (done) return;
        console.log(new TextDecoder().decode(value));
        read();
      });
    }

    read();
  });
EOF

node test-stream.js
```

## Python 客戶端示例

```python
import requests
import json

BASE_URL = 'http://localhost:3000'
# 可先 GET /v1/models 取得可用 model name，例如 models/gemini-1
MODEL = 'models/gemini-1'

# 1. 發送簡單消息
def generate_content(text):
    url = f'{BASE_URL}/v1/models/{MODEL}:generateContent'

    payload = {
        'contents': [{
            'role': 'user',
            'parts': [{'text': text}]
        }],
        'generationConfig': {
            'temperature': 0.7,
            'maxOutputTokens': 500
        }
    }

    response = requests.post(url, json=payload)
    return response.json()['candidates'][0]['content']['parts'][0]['text']

# 2. 創建對話並發送消息
def create_conversation(title):
    url = f'{BASE_URL}/v1/conversations'
    response = requests.post(url, json={'title': title})
    return response.json()['data']['id']

def add_message_to_conversation(conv_id, text):
    url = f'{BASE_URL}/v1/models/{MODEL}:generateContent?conversationId={conv_id}'
    payload = {
        'contents': [{
            'role': 'user',
            'parts': [{'text': text}]
        }]
    }
    response = requests.post(url, json=payload)
    return response.json()

# 3. 列出對話
def list_conversations():
    url = f'{BASE_URL}/v1/conversations'
    response = requests.get(url)
    return response.json()['data']['items']

# 使用示例
if __name__ == '__main__':
    # 簡單對話
    result = generate_content('你好，請介紹一下自己')
    print('AI 回覆:', result)
    print()

    # 對話管理
    conv_id = create_conversation('我的 Python 學習記錄')
    print(f'創建對話: {conv_id}')

    response = add_message_to_conversation(conv_id, '請教我 Python 列表的基本操作')
    print('回覆:', response['candidates'][0]['content']['parts'][0]['text'])
    print()

    # 列出所有對話
    conversations = list_conversations()
    print(f'總共有 {len(conversations)} 個對話')
    for conv in conversations[:3]:
        print(f"  - {conv['title']} ({conv['id']})")
```

## JavaScript 客戶端示例

```javascript
const BASE_URL = 'http://localhost:3000';
const MODEL = 'models/gemini-1';  // 可改為 GET /v1/models 回傳的 name

// 1. 發送消息
async function generateContent(text) {
  const url = `${BASE_URL}/v1/models/${MODEL}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      contents: [{
        role: 'user',
        parts: [{text}]
      }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 500
      }
    })
  });

  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}

// 2. 流式響應
async function streamContent(text) {
  const url = `${BASE_URL}/v1/models/${MODEL}:streamGenerateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      contents: [{
        role: 'user',
        parts: [{text}]
      }]
    })
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const {done, value} = await reader.read();
    if (done) break;

    const text = decoder.decode(value);
    const lines = text.split('\n').filter(line => line.startsWith('data: '));

    for (const line of lines) {
      const data = JSON.parse(line.slice(6));
      const chunk = data.candidates[0].content.parts[0].text;
      process.stdout.write(chunk);
    }
  }
  console.log();
}

// 3. 健康檢查
async function healthCheck() {
  const response = await fetch(`${BASE_URL}/health`);
  const data = await response.json();
  return data;
}

// 使用示例
async function main() {
  try {
    // 健康檢查
    const health = await healthCheck();
    console.log('系統狀態:', health.status);
    console.log();

    // 生成內容
    console.log('生成內容...');
    const result = await generateContent('請用 3 句話介紹 JavaScript');
    console.log('AI 回覆:', result);
    console.log();

    // 流式響應
    console.log('流式響應:');
    await streamContent('用 Markdown 格式列出 5 個 JavaScript 最佳實踐');
  } catch (error) {
    console.error('錯誤:', error);
  }
}

main();
```

## 常見命令

| 命令 | 說明 |
|------|------|
| `npm run dev` | 啟動開發服務器（watch 模式，改檔會重啟；按 Enter 會觸發重啟） |
| `npm run dev:run` | 單次啟動（適合首次登入流程，按 Enter 不會重啟） |
| `npm run build` | 編譯 TypeScript |
| `npm run lint` | 類型檢查 |
| `npm start` | 運行編譯後的代碼 |

## 環境配置

修改 `.env.local` 調整設置：

```env
# API 端口
PORT=3000

# 日誌級別 (error, warn, info, debug)
LOG_LEVEL=info

# 瀏覽器設置
HEADLESS=true
BROWSER_TIMEOUT=30000

# 速率限制
RATE_LIMIT_WINDOW_MS=900000      # 15 分鐘
RATE_LIMIT_MAX_REQUESTS=100      # 最多 100 個請求

# 調試
DEBUG=false
```

## 常見問題

### Q: 啟動時出錯
**A:** 檢查日誌文件：
```bash
tail logs/error.log
```

### Q: 無法連接到服務器
**A:** 確保服務器正在運行：
```bash
curl http://localhost:3000/health
```

### Q: 對話未保存
**A:** 確保在請求時提供 `conversationId` 查詢參數

### Q: 類型錯誤
**A:** 運行類型檢查：
```bash
npm run lint
```

## 下一步

1. 閱讀 [API.md](API.md) 了解完整的 API 文檔
2. 查看 [DEVELOPMENT.md](DEVELOPMENT.md) 進行進階開發
3. 參考 [PHASE_5_SUMMARY.md](PHASE_5_SUMMARY.md) 了解架構細節

## 獲取幫助

- 檢查日誌: `logs/app.log` 和 `logs/error.log`
- 查看源代碼註釋
- 參考相關文檔

---

**祝你使用愉快！**

如有問題，請檢查日誌文件或參考完整文檔。
