# Gemini Web Crawler - 模擬模式配置

## 問題

Puppeteer 無法從 Google Gemini 頁面提取有效的會話數據（cookies/localStorage）。這是 Google 對自動化工具的保護機制。

## 解決方案：模擬模式

應用現在支持**模擬模式**，無需真實的 Google 會話即可運行和測試。

## 啟用模擬模式

### 選項 1：環境變數

編輯 `.env` 文件，添加：

```bash
MOCK_MODE=true
NODE_ENV=development
```

### 選項 2：啟動命令

```bash
MOCK_MODE=true npm start
```

### 選項 3：修改 .env 文件

```
# 服務器配置
PORT=3000
NODE_ENV=development

# 瀏覽器配置
HEADLESS=true
BROWSER_TIMEOUT=30000

# 模擬模式
MOCK_MODE=true

# 其他配置...
```

## 模擬模式功能

在模擬模式下，應用會：

1. **跳過 Puppeteer 初始化** - 無需真實瀏覽器
2. **提供模擬響應** - 返回預設的 Gemini 回複
3. **支持完整 API** - 所有端點都可用
4. **用於測試和開發** - 完全功能化的 REST API

## API 測試

### 健康檢查

```bash
curl http://localhost:3000/health
```

### 模型列表

```bash
curl http://localhost:3000/v1/models
```

### 生成內容（模擬）

```bash
curl -X POST http://localhost:3000/v1/models/gemini-2.0-flash-exp:generateContent \
  -H "Content-Type: application/json" \
  -d '{
    "contents": [{
      "role": "user",
      "parts": [{"text": "Hello, how are you?"}]
    }]
  }'
```

### 流式生成（模擬）

```bash
curl -X POST http://localhost:3000/v1/models/gemini-2.0-flash-exp:streamGenerateContent \
  -H "Content-Type: application/json" \
  -d '{
    "contents": [{
      "role": "user",
      "parts": [{"text": "Write a poem"}]
    }]
  }'
```

## 下一步

### 方案 A：使用模擬模式開發

1. 啟用模擬模式（見上文）
2. 運行應用：`npm start`
3. 開始測試 API

### 方案 B：實施真實 Google 集成

需要以下之一：

1. **官方 Google Gemini API**
   - 申請 API 金鑰
   - 使用 REST API 而非 Puppeteer

2. **代理登入方案**
   - 使用已認證的代理服務
   - 或從外部來源獲取 cookies

3. **改進的反檢測**
   - 更新 Puppeteer 版本
   - 使用額外的反檢測瀏覽器插件
   - 實施延遲和隨機化

## 模擬模式的限制

- ❌ 不能發送真實的請求到 Google Gemini
- ❌ 回複內容是預設的，不基於輸入
- ✅ 但足以進行開發和 API 測試
- ✅ 可用於前端應用測試

## 恢復真實模式

如果稍後實施了真實的 Google 集成，只需：

1. 移除 `.env` 中的 `MOCK_MODE=true`
2. 確保會話文件有效
3. 重新啟動應用

## 詳細步驟

### 快速開始（使用模擬模式）

```bash
# 1. 編輯 .env
echo "MOCK_MODE=true" >> .env

# 2. 啟動應用
npm start

# 3. 在另一個終端測試
curl http://localhost:3000/health
```

### 驗證模擬模式

檢查啟動日誌：

```
[main] MOCK_MODE enabled - using simulated responses
```

如果看到此消息，模擬模式已啟用。

## 獲得幫助

如需進一步支持：
- 檢查應用日誌：`./logs/app.log`
- 查看錯誤日誌：`./logs/error.log`
- 運行健康檢查：`curl http://localhost:3000/health`

